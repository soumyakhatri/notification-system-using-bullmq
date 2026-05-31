/**
 * Express API (Producer + job status reads)
 * Phase 2 Step 2: GET /notifications/:jobId — track job state in Redis.
 */
require('dotenv').config();
const express = require('express');
const { verifyRedisConnection } = require('../config/redis');
const {
  notificationQueue,
  QUEUE_NAME,
} = require('../queues/notification.queue');
const { formatJobForApi } = require('../jobs/format-job-response');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'notification-api' });
});

/**
 * Producer endpoint: adds a job to Redis via BullMQ.
 * Does NOT send the notification — that is the Worker's job (Step 4).
 */
app.post('/notifications', async (req, res) => {
  const { userId, channel, message } = req.body;

  if (!userId || !channel || !message) {
    return res.status(400).json({
      error: 'userId, channel, and message are required',
    });
  }

  const job = await notificationQueue.add('send-notification', {
    userId,
    channel,
    message,
  });

  console.log(`[api] Enqueued job ${job.id} on queue "${QUEUE_NAME}"`);

  res.status(202).json({
    jobId: job.id,
    queue: QUEUE_NAME,
    status: 'queued',
    trackUrl: `/notifications/${job.id}`,
  });
});

/**
 * Read job state from Redis via BullMQ (same Queue connection as producer).
 */
app.get('/notifications/:jobId', async (req, res) => {
  const { jobId } = req.params;

  const job = await notificationQueue.getJob(jobId);

  if (!job) {
    return res.status(404).json({
      error: 'Job not found',
      jobId,
      hint: 'Job may have been removed from Redis or the id is invalid',
    });
  }

  const payload = await formatJobForApi(job);
  res.json(payload);
});

async function start() {
  //verifyRedisConnection functionis only a startup health check.
  await verifyRedisConnection('api');
  app.listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[api] Failed to start:', err.message);
  process.exit(1);
});
