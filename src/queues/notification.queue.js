const { Queue } = require('bullmq');
const { redisConnection } = require('../config/redis');
const { QUEUE_NAME } = require('./queue-names');

const notificationQueue = new Queue(QUEUE_NAME, {
  connection: redisConnection,
});

module.exports = {
  notificationQueue,
  QUEUE_NAME,
};
