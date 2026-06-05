/**
 * Job retention in Redis (Phase 7 Step 2).
 * Prevents completed/failed job metadata from growing without bound.
 *
 * @see https://docs.bullmq.io/guide/queues/auto-removal-of-jobs
 */

const KEEP_COMPLETED_JOBS = Number(process.env.KEEP_COMPLETED_JOBS ?? 100);
const KEEP_FAILED_JOBS = Number(process.env.KEEP_FAILED_JOBS ?? 50);

/**
 * Applied as Queue defaultJobOptions — inherited by every queue.add().
 */
const DEFAULT_JOB_RETENTION = {
  removeOnComplete:
    KEEP_COMPLETED_JOBS > 0 ? { count: KEEP_COMPLETED_JOBS } : false,
  removeOnFail: KEEP_FAILED_JOBS > 0 ? { count: KEEP_FAILED_JOBS } : false,
};

function describeRetention() {
  const completed =
    KEEP_COMPLETED_JOBS > 0
      ? `keep last ${KEEP_COMPLETED_JOBS} completed`
      : 'keep all completed';
  const failed =
    KEEP_FAILED_JOBS > 0
      ? `keep last ${KEEP_FAILED_JOBS} failed`
      : 'keep all failed';
  return { completed, failed };
}

module.exports = {
  KEEP_COMPLETED_JOBS,
  KEEP_FAILED_JOBS,
  DEFAULT_JOB_RETENTION,
  describeRetention,
};
