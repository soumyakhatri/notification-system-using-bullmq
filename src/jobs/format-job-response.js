const { describeJobState } = require('./job-states');

/**
 * Shape a BullMQ Job for HTTP clients (Phase 2 — job tracking).
 */
async function formatJobForApi(job) {
  const state = await job.getState();
  const maxAttempts = job.opts?.attempts ?? 1;

  const response = {
    jobId: job.id,
    name: job.name,
    queue: job.queueName,
    state,
    stateDescription: describeJobState(state),
    data: job.data,
    attemptsMade: job.attemptsMade,
    maxAttempts,
    retriesLeft: Math.max(0, maxAttempts - job.attemptsMade),
    createdAt: job.timestamp ? new Date(job.timestamp).toISOString() : null,
    processedAt: job.processedOn
      ? new Date(job.processedOn).toISOString()
      : null,
    finishedAt: job.finishedOn
      ? new Date(job.finishedOn).toISOString()
      : null,
  };

  if (job.opts?.backoff) {
    response.backoff = job.opts.backoff;
  }

  if (job.data?.sendAt) {
    response.sendAt = job.data.sendAt;
    response.scheduleType = job.data.scheduleType ?? null;
  }

  if (state === 'delayed') {
    const delayMs =
      typeof job.delay === 'number' ? job.delay : job.opts?.backoff?.delay;
    response.retryInMs = delayMs;
    response.scheduled =
      Boolean(job.data?.scheduled) || Boolean(job.opts?.delay);
    if (!response.sendAt && delayMs) {
      response.sendAt = new Date(Date.now() + delayMs).toISOString();
    }
  }

  if (state === 'failed' && job.failedReason) {
    response.failedReason = job.failedReason;
  }

  return response;
}

module.exports = { formatJobForApi };
