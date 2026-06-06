/**
 * Express API (Producer + job status reads + SSE stream)
 * Phase 2 Step 2: GET /notifications/:jobId — track job state in Redis.
 * Phase 2 Step 3: GET /notifications/:jobId/stream — live updates via SSE.
 */
require('dotenv').config();
const path = require('path');
const express = require('express');
const { verifyRedisConnection } = require('../config/redis');
const {
  notificationQueue,
  QUEUE_NAME,
} = require('../queues/notification.queue');
const { getQueueMetrics } = require('../queues/queue-metrics');
const { formatJobForApi } = require('../jobs/format-job-response');
const {
  getJobRetryOptions,
  isValidBackoffType,
} = require('../jobs/retry-options');
const { resolveJobSchedule } = require('../jobs/delay-options');
const {
  initSseResponse,
  sendSse,
  subscribe,
  getJobPayload,
  queueEvents,
} = require('../events/notification.queue-events');

const app = express();
const PORT = process.env.PORT || 3000;

/** Allow local dev UIs (Live Server, file:// via null origin, etc.) */
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

app.use(express.json());
app.use(express.static(path.join(__dirname, '../../public')));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'notification-api' });
});

/**
 * Ops endpoint: queue depth by job state (Phase 7 Step 3).
 */
app.get('/queues/notifications/metrics', async (req, res) => {
  const metrics = await getQueueMetrics();
  res.json(metrics);
});

/**
 * Producer endpoint: adds a job to Redis via BullMQ.
 * Does NOT send the notification — that is the Worker's job (Step 4).
 */
app.post('/notifications', async (req, res) => {
  const {
    userId,
    channel,
    message,
    simulateFailure,
    backoffType,
    delayInSeconds,
    sendAt,
  } = req.body;

  if (!userId || !channel || !message) {
    return res.status(400).json({
      error: 'userId, channel, and message are required',
    });
  }

  if (!isValidBackoffType(backoffType)) {
    return res.status(400).json({
      error: 'backoffType must be "fixed" or "exponential"',
    });
  }

  const schedule = resolveJobSchedule({ delayInSeconds, sendAt });
  if (schedule.error) {
    return res.status(400).json({ error: schedule.error });
  }

  const retryOptions = getJobRetryOptions(backoffType);
  const jobOptions = { ...retryOptions };

  if (schedule.delayMs > 0) {
    jobOptions.delay = schedule.delayMs;
  }

  const job = await notificationQueue.add(
    'send-notification',
    {
      userId,
      channel,
      message,
      simulateFailure: Boolean(simulateFailure),
      scheduled: schedule.delayMs > 0,
      sendAt: schedule.runAt,
      scheduleType: schedule.scheduleType,
    },
    jobOptions
  );

  console.log(
    `[api] Enqueued job ${job.id} (attempts: ${retryOptions.attempts}, backoff: ${retryOptions.backoff.type}${schedule.runAt ? `, runs at ${schedule.runAt} (${schedule.scheduleType})` : ''})`
  );

  res.status(202).json({
    jobId: job.id,
    queue: QUEUE_NAME,
    status: schedule.delayMs > 0 ? 'scheduled' : 'queued',
    maxAttempts: retryOptions.attempts,
    backoff: retryOptions.backoff,
    scheduleType: schedule.scheduleType || undefined,
    delayMs: schedule.delayMs || undefined,
    sendAt: schedule.runAt || undefined,
    trackUrl: `/notifications/${job.id}`,
    streamUrl: `/notifications/${job.id}/stream`,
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
      hint:
        'Job may have been auto-removed after completion/failure (see KEEP_COMPLETED_JOBS / KEEP_FAILED_JOBS), or the id is invalid',
    });
  }

  const payload = await formatJobForApi(job);
  res.json(payload);
});

/**
 * SSE stream: push job state updates until completed or failed.
 */
app.get('/notifications/:jobId/stream', async (req, res) => {
  const { jobId } = req.params;

  const job = await notificationQueue.getJob(jobId);
  if (!job) {
    return res.status(404).json({
      error: 'Job not found',
      jobId,
    });
  }

  initSseResponse(res);
  subscribe(jobId, res);

  const initial = await getJobPayload(jobId);
  sendSse(res, 'job-update', initial);

  if (
    initial.state === 'completed' ||
    initial.state === 'failed'
  ) {
    sendSse(res, 'done', initial);
    return res.end();
  }

  const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
  }, 15000);

  req.on('close', () => clearInterval(heartbeat));
});

async function start() {
  await verifyRedisConnection('api');
  await queueEvents.waitUntilReady();

  app.listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
    console.log(`UI available at http://localhost:${PORT}/`);
    console.log(`Queue metrics at http://localhost:${PORT}/queues/notifications/metrics`);
  });
}

async function shutdown(signal) {
  console.log(`[api] ${signal} received — closing BullMQ connections...`);
  await queueEvents.close();
  await notificationQueue.close();
  console.log('[api] Shutdown complete');
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch((err) => {
  console.error('[api] Failed to start:', err.message);
  process.exit(1);
});
