/** Max schedule horizon for local lab safety (1 hour) */
const MAX_DELAY_SECONDS = 3600;
const MAX_DELAY_MS = MAX_DELAY_SECONDS * 1000;

/**
 * Parse optional delayInSeconds from POST body into BullMQ delay (ms).
 * @returns {{ delayMs: number | null } | { error: string }}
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

/**
 * Resolve relative (delayInSeconds) or absolute (sendAt) scheduling.
 * BullMQ only accepts `delay` in ms — absolute times are converted to ms-from-now.
 *
 * @returns {{
 *   delayMs: number | null,
 *   runAt: string | null,
 *   scheduleType: 'relative' | 'absolute' | null
 * } | { error: string }}
 */
function resolveJobSchedule({ delayInSeconds, sendAt }) {
  const hasRelative =
    delayInSeconds !== undefined &&
    delayInSeconds !== null &&
    delayInSeconds !== '';
  const hasAbsolute =
    sendAt !== undefined && sendAt !== null && sendAt !== '';

  if (hasRelative && hasAbsolute) {
    return { error: 'Use either delayInSeconds or sendAt, not both' };
  }

  if (hasAbsolute) {
    const target = new Date(sendAt);

    if (Number.isNaN(target.getTime())) {
      return { error: 'sendAt must be a valid ISO 8601 date string' };
    }

    const delayMs = target.getTime() - Date.now();

    if (delayMs <= 0) {
      return { error: 'sendAt must be in the future' };
    }

    if (delayMs > MAX_DELAY_MS) {
      return {
        error: `sendAt cannot be more than ${MAX_DELAY_SECONDS}s in the future (lab cap)`,
      };
    }

    return {
      delayMs,
      runAt: target.toISOString(),
      scheduleType: 'absolute',
    };
  }

  const parsedRelative = parseScheduleDelay(delayInSeconds);
  if (parsedRelative.error) {
    return parsedRelative;
  }

  if (!parsedRelative.delayMs || parsedRelative.delayMs <= 0) {
    return { delayMs: null, runAt: null, scheduleType: null };
  }

  return {
    delayMs: parsedRelative.delayMs,
    runAt: new Date(Date.now() + parsedRelative.delayMs).toISOString(),
    scheduleType: 'relative',
  };
}

module.exports = {
  MAX_DELAY_SECONDS,
  parseScheduleDelay,
  resolveJobSchedule,
};
