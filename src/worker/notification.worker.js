/**
 * Notification Worker (Consumer) — Phase 1, Step 4
 * Pulls jobs from the "notifications" queue and processes them.
 */
require('dotenv').config();
const { Worker } = require('bullmq');
const { verifyRedisConnection, workerConnection } = require('../config/redis');
const { QUEUE_NAME } = require('../queues/queue-names');

/**
 * BullMQ calls this once per job. Return = success; throw = failure (Phase 2+).
 */
async function processNotification(job) {
  const { userId, channel, message } = job.data;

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

  worker.on('completed', (job) => {
    console.log(`[worker] Job ${job.id} marked completed in Redis`);
  });

  worker.on('failed', (job, err) => {
    console.error(
      `[worker] Job ${job?.id ?? 'unknown'} failed:`,
      err.message
    );
  });

  console.log(`[worker] Listening on queue "${QUEUE_NAME}"`);
}

start().catch((err) => {
  console.error('[worker] Failed to start:', err.message);
  process.exit(1);
});
