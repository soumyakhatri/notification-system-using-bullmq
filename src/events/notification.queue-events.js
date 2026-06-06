const { QueueEvents } = require('bullmq');
const { redisConnection } = require('../config/redis');
const { QUEUE_NAME } = require('../queues/queue-names');
const { notificationQueue } = require('../queues/notification.queue');
const { formatJobForApi } = require('../jobs/format-job-response');
const subscribersByJobId = new Map();

function initSseResponse(res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

function sendSse(res, eventName, payload) {
  res.write(`event: ${eventName}\n`);
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function subscribe(jobId, res) {
  if (!subscribersByJobId.has(jobId)) {
    // Create a new set of open SSE response objects for the job
    subscribersByJobId.set(jobId, new Set());
  }  
  // Add the response object to the set of open SSE response objects
  subscribersByJobId.get(jobId).add(res);

  // When the client closes the connection, remove the response object from the set of open SSE response objects
  // If the set of open SSE response objects is empty, delete the job from the map
  res.on('close', () => {
    const clients = subscribersByJobId.get(jobId);
    clients?.delete(res);
    if (clients?.size === 0) {
      subscribersByJobId.delete(jobId);
    }
  });
}

function broadcast(jobId, eventName, payload) {
  const clients = subscribersByJobId.get(jobId);
  if (!clients) return;

  for (const res of clients) {
    sendSse(res, eventName, payload);
  }
}

function closeClients(jobId) {
  const clients = subscribersByJobId.get(jobId);
  if (!clients) return;

  for (const res of clients) {
    res.end();
  }
  subscribersByJobId.delete(jobId);
}

async function getJobPayload(jobId) {
  const job = await notificationQueue.getJob(jobId);
  if (!job) return null;
  return formatJobForApi(job);
}

async function pushJobUpdate(jobId) {
  const payload = await getJobPayload(jobId);
  if (payload) {
    broadcast(jobId, 'job-update', payload);
  }
  return payload;
}

const queueEvents = new QueueEvents(QUEUE_NAME, {
  connection: redisConnection,
});

queueEvents.on('waiting', async ({ jobId }) => {
  await pushJobUpdate(jobId);
});

/** Job is waiting out a retry delay (backoff) before the next attempt */
queueEvents.on('delayed', async ({ jobId }) => {
  await pushJobUpdate(jobId);
});

queueEvents.on('active', async ({ jobId }) => {
  await pushJobUpdate(jobId);
});

queueEvents.on('completed', async ({ jobId }) => {
  const payload = await getJobPayload(jobId);
  if (!payload) return;
  broadcast(jobId, 'done', payload);
  closeClients(jobId);
});

/**
 * Fires on each failed attempt. Job only reaches terminal "failed" when
 * attempts are exhausted — keep SSE open until then (Phase 3 retries).
 */
queueEvents.on('failed', async ({ jobId }) => {
  const payload = await pushJobUpdate(jobId);
  if (!payload) return;
  if (payload.state === 'failed') {
    broadcast(jobId, 'done', payload);
    closeClients(jobId);
  }
});

/**
 * Job was active but lock expired — worker crashed, froze, or lost Redis connection.
 * BullMQ will typically retry / re-assign the job.
 */
queueEvents.on('stalled', ({ jobId }) => {
  console.warn(
    `[queue-events] Job ${jobId} stalled on "${QUEUE_NAME}" — investigate worker health`
  );
});

module.exports = {
  initSseResponse,
  sendSse,
  subscribe,
  getJobPayload,
  pushJobUpdate,
  queueEvents,
};
