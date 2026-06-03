/**
 * Retry + backoff policies for notification jobs (Phase 3).
 */

const BACKOFF_TYPES = {
  FIXED: 'fixed',
  EXPONENTIAL: 'exponential',
};

const RETRY_ATTEMPTS = 3;

/**
 * Fixed: same wait before every retry (e.g. 3s, 3s, 3s).
 */
const FIXED_BACKOFF_RETRY = {
  attempts: RETRY_ATTEMPTS,
  backoff: {
    type: 'fixed',
    delay: 3000,
  },
};

/**
 * Exponential: wait doubles each retry (2s → 4s → 8s with delay: 2000).
 */
const EXPONENTIAL_BACKOFF_RETRY = {
  attempts: RETRY_ATTEMPTS,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
};

/** Default production-style policy */
const DEFAULT_JOB_RETRY = EXPONENTIAL_BACKOFF_RETRY;

function getJobRetryOptions(backoffType) {
  if (backoffType === BACKOFF_TYPES.FIXED) {
    return FIXED_BACKOFF_RETRY;
  }
  return EXPONENTIAL_BACKOFF_RETRY;
}

function isValidBackoffType(value) {
  return (
    value === undefined ||
    value === BACKOFF_TYPES.FIXED ||
    value === BACKOFF_TYPES.EXPONENTIAL
  );
}

module.exports = {
  BACKOFF_TYPES,
  FIXED_BACKOFF_RETRY,
  EXPONENTIAL_BACKOFF_RETRY,
  DEFAULT_JOB_RETRY,
  getJobRetryOptions,
  isValidBackoffType,
};
