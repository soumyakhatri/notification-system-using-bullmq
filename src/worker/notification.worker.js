/**
 * Notification Worker (Consumer)
 * Phase 2 Step 1: log job state transitions via Worker events.
 */
require('dotenv').config();
const { Worker } = require('bullmq');
const { verifyRedisConnection, workerConnection } = require('../config/redis');
const { QUEUE_NAME } = require('../queues/queue-names');
const { describeJobState } = require('../jobs/job-states');

/**
 * BullMQ calls this once per job.
 * Return normally → completed. throw → failed (Phase 2 Step 3).
 */
async function processNotification(job) {
  const { userId, channel, message, simulateFailure } = job.data;

  // While this function runs, BullMQ considers the job "active"
  const state = await job.getState();
  console.log(
    `[worker] Job ${job.id} state=${state} — ${describeJobState(state)}`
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

  console.log(
    `[worker] Processing job ${job.id} (${job.name}) for user ${userId} — attempt ${attempt}/${job.opts.attempts}${scheduleNote}${retryNote}`
  );

  // Simulate slow delivery (SMTP, push provider, etc.)
  await new Promise((resolve) => setTimeout(resolve, 500));

  if (simulateFailure) {
    throw new Error(
      `Simulated ${channel} delivery failure for user ${userId} (provider timeout)`
    );
  }

  console.log(
    `[worker] ✓ ${channel} notification delivered to ${userId}: "${message}"`
  );
}

async function start() {
  //verifyRedisConnection functionis only a startup health check.
  await verifyRedisConnection('worker');

  const worker = new Worker(QUEUE_NAME, processNotification, {
    connection: workerConnection,
  });

  // Fires when a job moves from waiting → active (claimed by this worker)
  worker.on('active', (job) => {
    console.log(
      `[worker] Job ${job.id} → active — ${describeJobState('active')}`
    );
  });

  worker.on('completed', (job) => {
    console.log(
      `[worker] Job ${job.id} → completed — ${describeJobState('completed')}`
    );
  });

  worker.on('failed', (job, err) => {
    if (!job) {
      console.error('[worker] Unknown job failed:', err.message);
      return;
    }

    const maxAttempts = job.opts.attempts;
    const isFinalFailure = job.attemptsMade >= maxAttempts;

    if (isFinalFailure) {
      console.error(
        `[worker] Job ${job.id} → failed — all ${maxAttempts} attempts exhausted`
      );
      console.error(`[worker]   reason: ${err.message}`);
      return;
    }

    console.warn(
      `[worker] Job ${job.id} attempt ${job.attemptsMade}/${maxAttempts} failed — BullMQ will retry`
    );
    console.warn(`[worker]   reason: ${err.message}`);
  });

  console.log(`[worker] Listening on queue "${QUEUE_NAME}"`);
}

start().catch((err) => {
  console.error('[worker] Failed to start:', err.message);
  process.exit(1);
});
