/**
 * Default retry policy for notification jobs (Phase 3 Step 1).
 * Backoff is added in Step 2.
 */
const DEFAULT_JOB_RETRY = {
  /** Total tries before the job moves to terminal "failed" */
  attempts: 3,
};

module.exports = { DEFAULT_JOB_RETRY };
