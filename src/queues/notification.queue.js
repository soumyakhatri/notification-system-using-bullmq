const { Queue } = require('bullmq');
const { redisConnection } = require('../config/redis');

/**
 * Queue name becomes part of Redis keys BullMQ manages.
 * API (producer) and Worker (consumer) must use this exact name.
 */
const QUEUE_NAME = 'notifications';

const notificationQueue = new Queue(QUEUE_NAME, {
  connection: redisConnection,
});

module.exports = {
  notificationQueue,
  QUEUE_NAME,
};
