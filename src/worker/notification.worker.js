/**
 * Notification Worker (Consumer) — Phase 1
 * Step 2: verify Redis (BullMQ Worker comes in a later step).
 */
require('dotenv').config();
const { verifyRedisConnection } = require('../config/redis');

async function start() {
  await verifyRedisConnection('worker');
  console.log('Worker process ready (BullMQ handler not wired yet).');
}

start().catch((err) => {
  console.error('[worker] Failed to start:', err.message);
  process.exit(1);
});
