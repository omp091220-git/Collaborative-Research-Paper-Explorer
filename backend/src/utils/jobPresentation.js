/**
 * jobPresentation.js
 *
 * Pure helpers that turn internal extraction-job state into what clients are shown.
 * Kept free of heavy imports so they can be unit tested anywhere.
 */

/**
 * Removes filesystem paths, URLs and tokens from an error string so it is safe to
 * show to end users while staying meaningful.
 */
export function sanitizeErrorMessage(message) {
  if (!message || typeof message !== "string") return null;
  return message
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(/[A-Za-z]:\\[^\s"']+/g, "[path]")
    .replace(/(?:\/[\w.\-@]+){2,}/g, "[path]")
    .replace(/\s+at\s+.*$/gm, "")
    .trim()
    .slice(0, 1500);
}

/**
 * Maps an internal job row to the status shown to clients.
 *  pending (never tried)      -> queued
 *  pending (already failed 1+) -> retrying
 *  completed with a note       -> partial
 */
export function toPublicStatus(job) {
  if (!job) return "not_extracted";
  if (job.status === "pending") return Number(job.attempts) > 0 ? "retrying" : "queued";
  if (job.status === "completed" && job.error_message) return "partial";
  return job.status;
}
