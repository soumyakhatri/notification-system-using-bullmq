const { Queue } = require('bullmq');
const { redisConnection } = require('../config/redis');
const { QUEUE_NAME } = require('./queue-names');
const {
  DEFAULT_JOB_RETENTION,
  describeRetention,
} = require('../jobs/retention-options');

const notificationQueue = new Queue(QUEUE_NAME, {
  connection: redisConnection,
  /**
   * Auto-prune old completed/failed jobs in Redis (Phase 7).
   * Per-job options in queue.add() can override these defaults.
   */
  defaultJobOptions: DEFAULT_JOB_RETENTION,
});

const retentionPolicy = describeRetention();
console.log(
  `[queue] "${QUEUE_NAME}" retention: ${retentionPolicy.completed}; ${retentionPolicy.failed}`
);

module.exports = {
  notificationQueue,
  QUEUE_NAME,
  retentionPolicy,
};
