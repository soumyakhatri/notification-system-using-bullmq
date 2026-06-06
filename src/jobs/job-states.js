/**
 * BullMQ job states — reference for Phase 2.
 * @see https://docs.bullmq.io/guide/jobs/job-statuses
 */

/** States you will see most often in this course */
const JOB_STATES = {
  WAITING: 'waiting',
  ACTIVE: 'active',
  COMPLETED: 'completed',
  FAILED: 'failed',
  DELAYED: 'delayed',
};

/**
 * Human-readable hint for logs / API responses (Step 2.2).
 */
function describeJobState(state) {
  const descriptions = {
    waiting:
      'In Redis, waiting for a worker to pick it up',
    active: 'A worker claimed this job and is running the processor',
    completed: 'Processor finished successfully; result stored in Redis',
    failed: 'Processor threw an error; may retry in Phase 3',
    delayed: 'Scheduled for later (Phase 4)',
    paused: 'Queue paused; job will not run until resumed',
    prioritized: 'Jumped ahead in line due to priority option',
    'waiting-children': 'Parent job waiting on child jobs (advanced flows)',
  };

  return descriptions[state] ?? `Unknown state: ${state}`;
}

module.exports = {
  JOB_STATES,
  describeJobState,
};
