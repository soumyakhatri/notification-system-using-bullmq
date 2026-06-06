/**
 * Shared Redis settings for BullMQ (Queue + Worker).
 * Both processes must use the same host/port (and password, if any).
 */
require('dotenv').config();

const Redis = require('ioredis');

const redisConnection = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: Number(process.env.REDIS_PORT) || 6379,
};

/**
 * Workers use a blocking Redis connection; ioredis must not retry every command.
 * BullMQ sets this when you pass connection to Worker.
 */
const workerConnection = {
  ...redisConnection,
  maxRetriesPerRequest: null,
};

/**
 * One-off connection check at startup (Step 2).
 * BullMQ will open its own connections when we add Queue/Worker later.
 */
async function verifyRedisConnection(processLabel) {
  const client = new Redis(redisConnection);
  
  try {
    const reply = await client.ping();
    console.log(`[${processLabel}] Redis PING → ${reply}`);
  } finally {
    await client.quit();
  }
}

module.exports = {
  redisConnection,
  workerConnection,
  verifyRedisConnection,
};
