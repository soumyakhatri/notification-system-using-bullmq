const { describeJobState } = require('./job-states');

/**
 * Shape a BullMQ Job for HTTP clients (Phase 2 — job tracking).
 */
async function formatJobForApi(job) {
  const state = await job.getState();

  const response = {
    jobId: job.id,
    name: job.name,
    queue: job.queueName,
    state,
    stateDescription: describeJobState(state),
    data: job.data,
    attemptsMade: job.attemptsMade,
    createdAt: job.timestamp ? new Date(job.timestamp).toISOString() : null,
    processedAt: job.processedOn
      ? new Date(job.processedOn).toISOString()
      : null,
    finishedAt: job.finishedOn
      ? new Date(job.finishedOn).toISOString()
      : null,
  };

  if (state === 'failed' && job.failedReason) {
    response.failedReason = job.failedReason;
  }

  return response;
}

module.exports = { formatJobForApi };
