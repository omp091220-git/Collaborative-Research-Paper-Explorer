/**
 * retry.js
 *
 * Small, dependency-free retry helper used for transient failures
 * (network blips, 429/5xx from external services, ImageKit hiccups).
 *
 * - Exponential backoff with a cap and random jitter.
 * - Honours `Retry-After` (seconds or HTTP date) when the error exposes one.
 * - Only retries errors for which `isRetryable(err)` is true.
 * - Records every failed attempt and attaches the history to the final error.
 */

const TRANSIENT_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ECONNABORTED",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "UND_ERR_SOCKET",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
]);

/**
 * Extracts an HTTP status from the many shapes SDK / fetch errors take.
 */
export function getErrorStatus(err) {
  const raw = err?.status ?? err?.statusCode ?? err?.response?.status ?? err?.$metadata?.httpStatusCode;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * True for failures that are worth retrying: network errors, timeouts,
 * 408/425/429 and 5xx. Everything else (4xx, validation, not-found) is permanent.
 */
export function isTransientError(err) {
  if (!err) return false;
  if (err.retryable === true) return true;
  if (err.retryable === false) return false;
  if (err.name === "TimeoutError" || err.name === "AbortError") return true;
  if (err.code && TRANSIENT_NETWORK_CODES.has(err.code)) return true;
  if (err.cause?.code && TRANSIENT_NETWORK_CODES.has(err.cause.code)) return true;
  const status = getErrorStatus(err);
  if (status === null) {
    // fetch() network failures surface as TypeError("fetch failed")
    return err instanceof TypeError && /fetch failed|network/i.test(err.message || "");
  }
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

/**
 * Parses a Retry-After value (delta-seconds or HTTP-date) into milliseconds.
 */
export function parseRetryAfterMs(value, now = Date.now()) {
  if (value === undefined || value === null || value === "") return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(String(value));
  if (Number.isFinite(date)) return Math.max(0, date - now);
  return null;
}

function retryAfterFromError(err) {
  const headers = err?.headers ?? err?.response?.headers;
  if (!headers) return null;
  const value =
    typeof headers.get === "function"
      ? headers.get("retry-after")
      : headers["retry-after"] ?? headers["Retry-After"];
  return parseRetryAfterMs(value);
}

/**
 * Computes the delay before the next attempt (1-based `attempt` = the attempt that just failed).
 */
export function computeBackoffMs(attempt, { baseDelayMs = 500, maxDelayMs = 8000, jitterRatio = 0.25, random = Math.random } = {}) {
  const exp = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
  const jitter = exp * jitterRatio * random();
  return Math.round(exp + jitter);
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs `fn(attemptNumber)` up to `attempts` times.
 *
 * @param {(attempt:number)=>Promise<any>} fn
 * @param {object} [opts]
 * @param {number} [opts.attempts=3]
 * @param {number} [opts.baseDelayMs=500]
 * @param {number} [opts.maxDelayMs=8000]
 * @param {(err:Error)=>boolean} [opts.isRetryable=isTransientError]
 * @param {(info:{attempt:number,attempts:number,error:Error,delayMs:number|null,willRetry:boolean})=>void} [opts.onAttemptFailed]
 * @param {(ms:number)=>Promise<void>} [opts.sleep]
 */
export async function withRetry(fn, opts = {}) {
  const {
    attempts = 3,
    baseDelayMs = 500,
    maxDelayMs = 8000,
    isRetryable = isTransientError,
    onAttemptFailed = () => {},
    sleep = defaultSleep,
    random = Math.random,
  } = opts;

  const history = [];

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      history.push({ attempt, message: error?.message || String(error), code: error?.code });
      const willRetry = attempt < attempts && isRetryable(error);
      let delayMs = null;
      if (willRetry) {
        const backoff = computeBackoffMs(attempt, { baseDelayMs, maxDelayMs, random });
        const retryAfter = retryAfterFromError(error);
        // Respect Retry-After, but never wait longer than 4x the cap.
        delayMs = retryAfter === null ? backoff : Math.min(Math.max(backoff, retryAfter), maxDelayMs * 4);
      }
      onAttemptFailed({ attempt, attempts, error, delayMs, willRetry });

      if (!willRetry) {
        error.attemptHistory = history;
        error.attemptsMade = attempt;
        throw error;
      }
      await sleep(delayMs);
    }
  }
  /* c8 ignore next */
  throw new Error("withRetry: unreachable");
}
