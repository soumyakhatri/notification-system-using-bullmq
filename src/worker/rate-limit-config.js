/**
 * Worker rate limiter (Phase 6).
 * Caps how many jobs this worker instance may start per time window.
 *
 * Set RATE_LIMIT_MAX=0 or omit to disable.
 */

const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX) || 0;
const RATE_LIMIT_DURATION_MS =
  Number(process.env.RATE_LIMIT_DURATION_MS) || 1000;

/**
 * @returns {{ max: number, duration: number } | null}
 */
function getWorkerLimiter() {
  if (!RATE_LIMIT_MAX || RATE_LIMIT_MAX <= 0) {
    return null;
  }

  return {
    max: RATE_LIMIT_MAX,
    duration: RATE_LIMIT_DURATION_MS,
  };
}

function describeRateLimit(limiter) {
  if (!limiter) {
    return 'disabled (no limiter)';
  }
  return `${limiter.max} jobs per ${limiter.duration}ms`;
}

module.exports = {
  RATE_LIMIT_MAX,
  RATE_LIMIT_DURATION_MS,
  getWorkerLimiter,
  describeRateLimit,
};
