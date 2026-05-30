/**
 * Express API (Producer) — Phase 1
 * Step 2: verify Redis before listening (Queue comes in a later step).
 */
require('dotenv').config();
const express = require('express');
const { verifyRedisConnection } = require('../config/redis');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'notification-api' });
});

async function start() {
  await verifyRedisConnection('api');
  app.listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[api] Failed to start:', err.message);
  process.exit(1);
});
