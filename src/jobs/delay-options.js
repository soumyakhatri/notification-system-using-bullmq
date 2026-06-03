/** Max delay for local lab safety (1 hour) */
const MAX_DELAY_SECONDS = 3600;

/**
 * Parse optional delayInSeconds from POST body into BullMQ delay (ms).
 * @returns {{ delayMs: number } | { error: string }}
 */
function parseScheduleDelay(delayInSeconds) {
  if (delayInSeconds === undefined || delayInSeconds === null || delayInSeconds === '') {
    return { delayMs: null };
  }

  const seconds = Number(delayInSeconds);

  if (!Number.isFinite(seconds) || seconds < 0) {
    return { error: 'delayInSeconds must be a non-negative number' };
  }

  if (seconds > MAX_DELAY_SECONDS) {
    return {
      error: `delayInSeconds cannot exceed ${MAX_DELAY_SECONDS} (1 hour lab cap)`,
    };
  }

  return { delayMs: Math.round(seconds * 1000) };
}

module.exports = { MAX_DELAY_SECONDS, parseScheduleDelay };
