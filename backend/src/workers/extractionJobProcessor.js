/**
 * extractionJobProcessor.js
 *
 * FR-09 Phase 3.3.1: Extraction Job Processor & Lifecycle Coordinator.
 *
 * Coordinates execution of a single claimed extraction job:
 * 1. Initializes attempt-specific staging environment.
 * 2. Starts periodic lease heartbeat timer with fencing.
 * 3. Spawns isolated Worker Thread for CPU-heavy PDF parsing and rendering.
 * 4. Relays progress notifications.
 * 5. On completion: atomically promotes assets, inserts DB records, marks job complete.
 * 6. On failure: unlinks staging, terminates worker, evaluates retry eligibility.
 */

import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { Worker } from "node:worker_threads";
import pool from "../config/database.js";
import { storageService } from "../services/storage.service.js";
import { LeaseHeartbeat } from "./leaseHeartbeat.js";
import { commitExtractionJobTransaction } from "./atomicPersistence.js";
import { releaseJobForRetry, failJob } from "../repositories/extractionJob.repository.js";
import { cleanStagingDirectory } from "../utils/assetStagingManager.js";
import { DEFAULT_RENDER_SCALE } from "../utils/regionCropper.js";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { UPLOADS_DIR } from "../config/storage.js";
import { withRetry, isTransientError } from "../utils/retry.js";
import { executeExtraction } from "./extractionWorkerThread.js";
import { isValidPdf } from "../utils/pdfValidator.js";

// Resolve __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Repository root: three levels up from backend/src/workers -> backend -> repo root
const REPO_ROOT = path.resolve(__dirname, "../../..");

// Directory defaults (uses os.tmpdir() in serverless environments via UPLOADS_DIR)
export const DEFAULT_STAGING_BASE_DIR = path.resolve(UPLOADS_DIR, "assets/.staging");
export const DEFAULT_CANONICAL_BASE_DIR = path.resolve(UPLOADS_DIR, "assets");

// Default worker script resolved relative to this file's directory
const DEFAULT_WORKER_SCRIPT = path.resolve(__dirname, "extractionWorkerThread.js");

/**
 * Resolves the absolute path for a paper PDF file from stored path.
 *
 * The stored `file_path` is relative to the **repository root** (three levels up
 * from this file). Previously we used `process.cwd()`, which broke when the
 * backend was started from the `backend/` directory. We now resolve relative
 * paths against the repository root, regardless of the current working
 * directory.
 */
export function resolvePaperPdfPath(rawPath) {
  if (!rawPath) return "";
  if (path.isAbsolute(rawPath)) return rawPath;
  return path.resolve(REPO_ROOT, rawPath);
}

/**
 * Executes extraction for a single claimed job record.
 *
 * @param {object} params
 * @param {object} params.job - Job row claimed via claimNextJob
 * @param {object} [params.client] - PostgreSQL client for transactions
 * @param {string} [params.workerScriptPath] - Custom worker thread script
 * @param {number} [params.leaseDurationSeconds=45]
 * @param {number} [params.heartbeatIntervalMs=15000]
 * @param {number} [params.renderScale=DEFAULT_RENDER_SCALE]
 * @param {string} [params.stagingBaseDir=DEFAULT_STAGING_BASE_DIR]
 * @param {string} [params.canonicalBaseDir=DEFAULT_CANONICAL_BASE_DIR]
 * @param {function} [params.onProgress]
 * @returns {Promise<{ success: boolean, jobId: string, paperId: string, assetsCount: number, assets?: object[], statistics?: object }>} 
 */
export async function processExtractionJob({
  job,
  client: providedClient,
  dbPool = pool,
  workerScriptPath = DEFAULT_WORKER_SCRIPT,
  leaseDurationSeconds = 45,
  heartbeatIntervalMs = 15000,
  maxJobDurationMs = 600000,
  renderScale = DEFAULT_RENDER_SCALE,
  stagingBaseDir = DEFAULT_STAGING_BASE_DIR,
  canonicalBaseDir = DEFAULT_CANONICAL_BASE_DIR,
  onProgress = () => {},
  registerCancelHandler = () => {},
}) {
  if (!job || !job.id || !job.paper_id || !job.lease_token) {
    throw new Error("processExtractionJob: Invalid or un-leased job record provided.");
  }

  const attemptId = `att-${job.attempts || 1}`;
  let client = providedClient;
  let ownClient = false;

  if (!client) {
    if (dbPool && typeof dbPool.connect === "function") {
      client = await dbPool.connect();
      ownClient = true;
    } else {
      client = dbPool;
    }
  }

  let worker = null;
  let heartbeat = null;
  let isCancelled = false;
  let isLeaseLost = false;
  let isTimedOut = false;
  let timeoutTimer = null;
  let workerTerminationTimer = null;
  let stopHeartbeatPromise = null;
  // Declared in function scope (NOT inside `try`) so the `finally` block can see it.
  // Previously this was a block-scoped `let` inside `try`, so `finally` threw a
  // ReferenceError on every job: the DB client was never released, the worker was
  // never terminated, and the real error was replaced by the ReferenceError.
  let tempCloudPdfPath = null;

  const stopHeartbeat = async () => {
    if (!heartbeat) return;
    if (!stopHeartbeatPromise) {
      stopHeartbeatPromise = heartbeat.stop().catch(() => {});
    }
    return stopHeartbeatPromise;
  };

  const scheduleWorkerTermination = (delayMs = 500) => {
    if (!workerTerminationTimer) {
      workerTerminationTimer = setTimeout(() => {
        if (worker) worker.terminate().catch(() => {});
      }, delayMs);
      if (workerTerminationTimer.unref) workerTerminationTimer.unref();
    }
  };

  const clearWorkerTermination = () => {
    if (workerTerminationTimer) {
      clearTimeout(workerTerminationTimer);
      workerTerminationTimer = null;
    }
  };

  try {
    // Register cancel handler for supervisor graceful shutdown
    registerCancelHandler(async () => {
      isCancelled = true;
      if (worker) {
        try { worker.postMessage({ type: "CANCEL" }); } catch {}
        scheduleWorkerTermination(500);
      }
      await stopHeartbeat();
    });

    // 1. Initialize lease heartbeat
    heartbeat = new LeaseHeartbeat({
      client,
      jobId: job.id,
      leaseToken: job.lease_token,
      leaseDurationSeconds,
      heartbeatIntervalMs,
      onLeaseLost: (err) => {
        isLeaseLost = true;
        isCancelled = true;
        if (worker) {
          try { worker.postMessage({ type: "CANCEL" }); } catch {}
          scheduleWorkerTermination(500);
        }
      },
    });
    heartbeat.start();

    // 2. Resolve PDF path (download from ImageKit / cloud storage if not present locally)
    let pdfPath = resolvePaperPdfPath(job.paper_file_path);
    if (!fs.existsSync(pdfPath) && (job.paper_imagekit_url || storageService.getProvider() !== "local")) {
      tempCloudPdfPath = path.join(os.tmpdir(), `crpe-extract-${job.paper_id}-${Date.now()}.pdf`);
      let found = false;
      try {
        // Transient network / 5xx / 429 errors are retried with backoff here; they
        // must NOT be reported as "PDF not found" (a permanent, non-retryable error).
        found = await withRetry(
          async () => {
            const streamRes = await storageService.getFileStream(job.paper_file_path, {
              url: job.paper_imagekit_url || null,
              fileId: job.paper_imagekit_file_id || null,
            });
            if (streamRes?.stream) {
              // Stream to disk instead of buffering the whole PDF in memory.
              await pipeline(streamRes.stream, fs.createWriteStream(tempCloudPdfPath));
              return true;
            }
            if (job.paper_imagekit_url && /^https?:\/\//i.test(job.paper_imagekit_url)) {
              const directRes = await fetch(job.paper_imagekit_url, {
                signal: AbortSignal.timeout(30_000),
              });
              if (directRes.status === 404) return false;
              if (!directRes.ok) {
                throw new Error(`Direct PDF URL fetch failed with status ${directRes.status}.`);
              }
              const buf = Buffer.from(await directRes.arrayBuffer());
              await fs.promises.writeFile(tempCloudPdfPath, buf);
              return true;
            }
            return false; // definitively missing
          },
          {
            attempts: 3,
            baseDelayMs: 750,
            maxDelayMs: 6000,
            onAttemptFailed: ({ attempt, attempts, error, delayMs, willRetry }) =>
              console.warn(
                `[ExtractionProcessor] job=${job.id} paper=${job.paper_id} PDF fetch attempt ${attempt}/${attempts} failed: ${error.message}` +
                  (willRetry ? ` (retrying in ${delayMs}ms)` : " (giving up)")
              ),
          }
        );
      } catch (cloudFetchErr) {
        const err = new Error(`Could not download the PDF from storage: ${cloudFetchErr.message}`);
        err.code = "PDF_FETCH_FAILED";
        // Retry at the job level only if the underlying failure was transient.
        err.retryable = isTransientError(cloudFetchErr);
        err.cause = cloudFetchErr;
        throw err;
      }
      if (found) {
        const validPdf = await isValidPdf(tempCloudPdfPath);
        if (!validPdf) {
          const err = new Error("Retrieved file from storage is not a valid PDF.");
          err.code = "INVALID_PDF_CONTENT";
          err.retryable = false;
          throw err;
        }
        pdfPath = tempCloudPdfPath;
      }
    }
    if (!fs.existsSync(pdfPath)) {
      const err = new Error("The source PDF could not be found in storage. It may have been deleted.");
      err.code = "PDF_NOT_FOUND";
      throw err;
    }

    // 3. Start execution duration watchdog timer
    timeoutTimer = setTimeout(async () => {
      isTimedOut = true;
      isCancelled = true;
      if (worker) {
        try { worker.postMessage({ type: "CANCEL" }); } catch {}
        scheduleWorkerTermination(500);
      }
      await stopHeartbeat();
    }, maxJobDurationMs);
    if (timeoutTimer.unref) timeoutTimer.unref();

    const isServerlessInline =
      Boolean(process.env.VERCEL || process.env.VERCEL_ENV) &&
      workerScriptPath === DEFAULT_WORKER_SCRIPT;

    let extractionResult;
    if (isServerlessInline) {
      // Run extraction inline in serverless environments so @vercel/nft bundles
      // extractionWorkerThread.js, pdfjs-dist, and @napi-rs/canvas via static import.
      const cancellationRef = { isCancelled: false };
      registerCancelHandler(() => {
        isCancelled = true;
        cancellationRef.isCancelled = true;
      });
      extractionResult = await executeExtraction({
        jobId: job.id,
        attemptId,
        paperId: job.paper_id,
        pdfPath,
        stagingBaseDir,
        renderScale,
        onProgress,
        cancellationRef,
      });
    } else {
    // 4. Spawn Worker Thread with clean execArgv
    worker = new Worker(workerScriptPath, { execArgv: [] });

    // Handle the case where cancellation occurred before worker assignment
    if (isCancelled) {
      try { worker.postMessage({ type: "CANCEL" }); } catch {}
      scheduleWorkerTermination(500);
    }

    // 5. Await extraction completion from Worker Thread
    extractionResult = await new Promise((resolve, reject) => {
      let settled = false;

      const safeResolve = (val) => {
        if (settled) return;
        settled = true;
        clearWorkerTermination();
        resolve(val);
      };

      const safeReject = (err) => {
        if (settled) return;
        settled = true;
        clearWorkerTermination();
        reject(err);
      };

      worker.on("message", (msg) => {
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "PROGRESS") {
          onProgress(msg.payload);
        } else if (msg.type === "COMPLETE") {
          safeResolve(msg.payload);
        } else if (msg.type === "ERROR") {
          const err = new Error(msg.error?.message || "Worker extraction failed");
          if (msg.error?.code) err.code = msg.error.code;
          safeReject(err);
        }
      });

      worker.on("error", (err) => {
        safeReject(err);
      });

      worker.on("exit", (code) => {
        if (settled) return;
        if (isTimedOut) {
          const err = new Error(`Job execution exceeded maximum allowed duration of ${maxJobDurationMs}ms.`);
          err.code = "JOB_EXECUTION_TIMEOUT";
          return safeReject(err);
        }
        if (isLeaseLost) {
          const err = new Error("Lease lost before persistence could be established.");
          err.code = "LEASE_LOST_BEFORE_PERSISTENCE";
          return safeReject(err);
        }
        if (isCancelled) {
          const err = new Error("Extraction cancelled due to lease expiration or supervisor shutdown.");
          err.code = "EXTRACTION_CANCELLED";
          return safeReject(err);
        }
        if (code !== 0) {
          return safeReject(new Error(`Worker thread exited abnormally with code ${code}`));
        }
        const err = new Error("Worker thread exited with code 0 without completing extraction.");
        err.code = "WORKER_EXIT_WITHOUT_RESULT";
        return safeReject(err);
      });

      worker.postMessage({
        type: "START",
        payload: {
          jobId: job.id,
          attemptId,
          paperId: job.paper_id,
          pdfPath,
          stagingBaseDir,
          canonicalBaseDir,
          renderScale,
        },
      });
    });
    }

    if (timeoutTimer) {
      clearTimeout(timeoutTimer);
      timeoutTimer = null;
    }
    clearWorkerTermination();

    if (isTimedOut) {
      const err = new Error(`Job execution exceeded maximum allowed duration of ${maxJobDurationMs}ms.`);
      err.code = "JOB_EXECUTION_TIMEOUT";
      throw err;
    }

    if (isLeaseLost) {
      const err = new Error("Lease lost before persistence could be established.");
      err.code = "LEASE_LOST_BEFORE_PERSISTENCE";
      throw err;
    }

    if (isCancelled) {
      const err = new Error("Extraction cancelled due to lease expiration or supervisor shutdown.");
      err.code = "EXTRACTION_CANCELLED";
      throw err;
    }

    // 6. Extraction succeeded: pulse heartbeat to ensure fresh lease window before transaction
    if (heartbeat.isRenewing) {
      await heartbeat.waitForPendingPulse();
    }
    if (heartbeat.isActive) {
      await heartbeat.pulse();
    }

    if (isLeaseLost) {
      const err = new Error("Lease lost before persistence could be established.");
      err.code = "LEASE_LOST_BEFORE_PERSISTENCE";
      throw err;
    }

    // Stop heartbeat timer cleanly and await any in-flight pulse query
    await stopHeartbeat();

    if (isCancelled) {
      const err = new Error("Extraction cancelled due to lease expiration or supervisor shutdown.");
      err.code = "EXTRACTION_CANCELLED";
      throw err;
    }

    // 7. Atomically persist assets and complete job under FOR UPDATE row-level lock
    const persistenceResult = await commitExtractionJobTransaction({
      client,
      paperId: job.paper_id,
      jobId: job.id,
      leaseToken: job.lease_token,
      assets: extractionResult.assets,
      attemptId,
      stagingBaseDir,
      canonicalBaseDir,
    });

    return {
      success: true,
      jobId: job.id,
      paperId: job.paper_id,
      assetsCount: persistenceResult.assetsCount,
      assets: persistenceResult.assets,
      statistics: extractionResult.statistics,
    };
  } catch (err) {
    await stopHeartbeat();

    // Clean up temporary attempt staging
    await cleanStagingDirectory(job.id, attemptId, stagingBaseDir).catch(() => {});

    // Evaluate retry policy.
    // Permanent failures are never retried: another attempt cannot succeed.
    const NON_RETRYABLE_CODES = new Set([
      "PDF_NOT_FOUND",
      "LEASE_FENCING_FAILED",
      "LEASE_LOST_ON_COMPLETION",
      "LEASE_LOST_BEFORE_PERSISTENCE",
      // The same PDF will hit the same wall-clock limit again.
      "JOB_EXECUTION_TIMEOUT",
    ]);
    const attemptsMade = Number(job.attempts) || 1;
    const maxAttempts = Number(job.max_attempts) || 3;
    const canRetry =
      attemptsMade < maxAttempts &&
      err.retryable !== false &&
      !NON_RETRYABLE_CODES.has(err.code);

    // Keep a compact per-attempt error history (previous attempts + this one).
    const previous = typeof job.error_message === "string" ? job.error_message.trim() : "";
    const thisAttempt = `[attempt ${attemptsMade}/${maxAttempts}${err.code ? ` ${err.code}` : ""}] ${err.message}`;
    const errorMessage = [previous, thisAttempt].filter(Boolean).join("\n").slice(-1800);

    console.error(
      `[ExtractionProcessor] job=${job.id} paper=${job.paper_id} attempt=${attemptsMade}/${maxAttempts} ` +
        `code=${err.code || "UNKNOWN"} retryable=${canRetry}: ${err.message}`
    );

    let transitioned = false;
    try {
      transitioned = canRetry
        ? await releaseJobForRetry(client, { jobId: job.id, leaseToken: job.lease_token, errorMessage })
        : await failJob(client, { jobId: job.id, leaseToken: job.lease_token, errorMessage });
    } catch (stateErr) {
      console.error(`[ExtractionProcessor] job=${job.id} could not record failure state: ${stateErr.message}`);
    }
    if (!transitioned) {
      // The lease had already expired, so the fenced update did not apply. The job
      // stays 'processing' with an expired lease and will be re-claimed (or failed by
      // recoverExhaustedJobs) rather than being lost.
      console.warn(`[ExtractionProcessor] job=${job.id} state transition skipped (lease expired or lost).`);
    }

    throw err;
  } finally {
    if (tempCloudPdfPath) {
      try {
        if (fs.existsSync(tempCloudPdfPath)) fs.unlinkSync(tempCloudPdfPath);
      } catch {
        // ignore temp cleanup errors
      }
    }
    if (timeoutTimer) {
      clearTimeout(timeoutTimer);
      timeoutTimer = null;
    }
    clearWorkerTermination();
    if (worker) {
      await worker.terminate().catch(() => {});
    }
    if (ownClient && client) {
      try {
        client.release();
      } catch {
        // already released
      }
    }
  }
}
