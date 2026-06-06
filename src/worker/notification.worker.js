/**
 * Notification Worker (Consumer)
 * Phase 2 Step 1: log job state transitions via Worker events.
 */
require('dotenv').config();
const { Worker } = require('bullmq');
const { verifyRedisConnection, workerConnection } = require('../config/redis');
const { QUEUE_NAME } = require('../queues/queue-names');
const { describeJobState } = require('../jobs/job-states');
const {
  WORKER_CONCURRENCY,
  WORKER_INSTANCE_ID,
  JOB_PROCESSING_MS,
} = require('./worker-config');
const {
  getWorkerLimiter,
  describeRateLimit,
} = require('./rate-limit-config');

/**
 * BullMQ calls this once per job.
 * Return normally → completed. throw → failed (Phase 2 Step 3).
 */
async function processNotification(job) {
  const { userId, channel, message, simulateFailure } = job.data;

  // While this function runs, BullMQ considers the job "active"
  const state = await job.getState();
  console.log(
    `[${WORKER_INSTANCE_ID}] Job ${job.id} state=${state} — ${describeJobState(state)}`
  );

  const attempt = job.attemptsMade + 1;
  const retryNote =
    job.attemptsMade > 0
      ? ` (retry after ${job.opts.backoff?.type ?? 'default'} backoff)`
      : '';
  const scheduleNote =
    job.data?.scheduled && job.attemptsMade === 0
      ? job.data.sendAt
        ? ` (scheduled for ${job.data.sendAt})`
        : ` (was scheduled ${job.opts.delay}ms delay)`
      : '';

  const startedAt = new Date().toISOString();
  console.log(
    `[${WORKER_INSTANCE_ID}] START job ${job.id} at ${startedAt} — attempt ${attempt}/${job.opts.attempts}${scheduleNote}${retryNote}`
  );

  // Simulate slow delivery (SMTP, push provider, etc.)
  await new Promise((resolve) => setTimeout(resolve, JOB_PROCESSING_MS));

  if (simulateFailure) {
    throw new Error(
      `Simulated ${channel} delivery failure for user ${userId} (provider timeout)`
    );
  }

  console.log(
    `[${WORKER_INSTANCE_ID}] DONE job ${job.id} — ${channel} to ${userId}: "${message}"`
  );
}

async function start() {
  await verifyRedisConnection('worker');

  const limiter = getWorkerLimiter();
  const workerOptions = {
    connection: workerConnection,
    concurrency: WORKER_CONCURRENCY,
  };

  if (limiter) {
    workerOptions.limiter = limiter;
  }

  const worker = new Worker(QUEUE_NAME, processNotification, workerOptions);

  worker.on('active', (job) => {
    console.log(`[${WORKER_INSTANCE_ID}] Job ${job.id} → active`);
  });

  worker.on('completed', (job) => {
    console.log(`[${WORKER_INSTANCE_ID}] Job ${job.id} → completed`);
  });

  worker.on('failed', (job, err) => {
    if (!job) {
      console.error(`[${WORKER_INSTANCE_ID}] Unknown job failed:`, err.message);
      return;
    }

    const maxAttempts = job.opts.attempts;
    const isFinalFailure = job.attemptsMade >= maxAttempts;

    if (isFinalFailure) {
      console.error(
        `[${WORKER_INSTANCE_ID}] Job ${job.id} → failed — all ${maxAttempts} attempts exhausted`
      );
      console.error(`[${WORKER_INSTANCE_ID}]   reason: ${err.message}`);
      return;
    }

    console.warn(
      `[${WORKER_INSTANCE_ID}] Job ${job.id} attempt ${job.attemptsMade}/${maxAttempts} failed — will retry`
    );
    console.warn(`[${WORKER_INSTANCE_ID}]   reason: ${err.message}`);
  });

  /**
   * Active job lost its lock (crash, kill -9, long GC pause).
   * Another worker may pick it up; check metrics if this happens often.
   */
  worker.on('stalled', (jobId) => {
    console.warn(
      `[${WORKER_INSTANCE_ID}] Job ${jobId} stalled — was active but lock expired`
    );
  });

  console.log(
    `[${WORKER_INSTANCE_ID}] Listening on "${QUEUE_NAME}" with concurrency ${WORKER_CONCURRENCY} (job delay ${JOB_PROCESSING_MS}ms)`
  );
  console.log(
    `[${WORKER_INSTANCE_ID}] Rate limit: ${describeRateLimit(limiter)}`
  );
  console.log(
    `[${WORKER_INSTANCE_ID}] Competing for jobs with any other worker on this queue (pid ${process.pid})`
  );

  /**
   * Phase 7 — graceful shutdown: finish in-flight jobs before exit.
   * BullMQ worker.close() stops accepting new jobs and waits for active ones.
   */
  async function shutdown(signal) {
    console.log(
      `[${WORKER_INSTANCE_ID}] ${signal} received — closing worker (waiting for active jobs)...`
    );
    await worker.close();
    console.log(`[${WORKER_INSTANCE_ID}] Worker closed cleanly`);
    process.exit(0);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('[worker] Failed to start:', err.message);
  process.exit(1);
});
