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
 * BullMQ calls this once per job. Return = success; throw = failure (Phase 2+).
 */
async function processNotification(job) {
  const { userId, channel, message } = job.data;

  // While this function runs, BullMQ considers the job "active"
  const state = await job.getState();
  console.log(
    `[worker] Job ${job.id} state=${state} — ${describeJobState(state)}`
  );

  console.log(
    `[worker] Processing job ${job.id} (${job.name}) for user ${userId}`
  );

  // Simulate slow delivery (SMTP, push provider, etc.)
  await new Promise((resolve) => setTimeout(resolve, 500));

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
    console.error(
      `[worker] Job ${job?.id ?? 'unknown'} → failed — ${describeJobState('failed')}`
    );
    console.error(`[worker]   reason: ${err.message}`);
  });

  console.log(`[worker] Listening on queue "${QUEUE_NAME}"`);
}

start().catch((err) => {
  console.error('[worker] Failed to start:', err.message);
  process.exit(1);
});
