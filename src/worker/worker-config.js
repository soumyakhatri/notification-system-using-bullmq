/**
 * Worker runtime settings (Phase 5 — concurrency).
 * Override via .env for local experiments.
 */

const WORKER_CONCURRENCY = Number(process.env.WORKER_CONCURRENCY) || 5;

/**
 * Label logs when running multiple worker processes (Phase 5 Step 2).
 * CLI: node notification.worker.js worker-a
 * Or env: WORKER_INSTANCE_ID=worker-a
 */
const WORKER_INSTANCE_ID =
  process.env.WORKER_INSTANCE_ID ||
  process.argv[2] ||
  `worker-${process.pid}`;

/** Simulated send latency — raise to 2000+ to see overlap in logs */
const JOB_PROCESSING_MS = Number(process.env.JOB_PROCESSING_MS) || 500;

module.exports = {
  WORKER_CONCURRENCY,
  WORKER_INSTANCE_ID,
  JOB_PROCESSING_MS,
};
