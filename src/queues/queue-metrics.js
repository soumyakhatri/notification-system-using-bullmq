const {
  notificationQueue,
  QUEUE_NAME,
  retentionPolicy,
} = require('./notification.queue');

/**
 * Snapshot of queue depth by BullMQ job state (Phase 7 Step 3).
 */
async function getQueueMetrics() {
  const counts = await notificationQueue.getJobCounts();

  return {
    queue: QUEUE_NAME,
    counts,
    retention: retentionPolicy,
    checkedAt: new Date().toISOString(),
  };
}

module.exports = { getQueueMetrics };
