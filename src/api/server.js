/**
 * Express API (Producer) — Phase 1, Step 1
 * BullMQ queue code will be added in a later step.
 */
require('dotenv').config();
const express = require('express');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'notification-api' });
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
