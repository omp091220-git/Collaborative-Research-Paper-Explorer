/**
 * paperAsset.service.js
 *
 * Business logic layer for paper asset management and extraction job orchestration.
 * Updated to fix API contract and streaming security issues (Phase 3.4.1.2).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as paperAssetRepo from "../repositories/paperAsset.repository.js";
import * as extractionJobRepo from "../repositories/extractionJob.repository.js";

// Internal references that can be overridden for testing
let paperAssetRepoInternal = paperAssetRepo;
let extractionJobRepoInternal = extractionJobRepo;

/**
 * Allows test code to replace repository implementations.
 * @param {object} repos - Object with optional extractionJobRepo and paperAssetRepo.
 */
export function __setRepositories({ extractionJobRepo: ejRepo, paperAssetRepo: paRepo } = {}) {
  if (ejRepo) extractionJobRepoInternal = ejRepo;
  if (paRepo) paperAssetRepoInternal = paRepo;
}

import { isValidUUID } from "../middleware/paperAccess.js";
import { UPLOADS_DIR } from "../config/storage.js";
import { processExtractionJob } from "../workers/extractionJobProcessor.js";
import { storageService } from "./storage.service.js";
import { sanitizeErrorMessage, toPublicStatus } from "../utils/jobPresentation.js";

export { sanitizeErrorMessage, toPublicStatus };

const isServerlessRuntime = () => Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

async function runServerlessExtractionIfPending(paperId) {
  if (!isServerlessRuntime()) return null;

  const claimedJob = await extractionJobRepo.claimJobForPaper(null, {
    paperId,
    workerId: `vercel-${process.pid}`,
    leaseDurationSeconds: 55,
  });
  if (!claimedJob) return null;

  try {
    await processExtractionJob({
      job: claimedJob,
      leaseDurationSeconds: 55,
      // Must finish inside the function's maxDuration, otherwise the platform kills
      // the invocation mid-job and every attempt dies the same way.
      maxJobDurationMs: Number(process.env.EXTRACTION_MAX_DURATION_MS) || 50_000,
    });
  } catch (err) {
    // processExtractionJob already recorded the failure on the job row.
    console.error(
      `[PaperAssetService] Serverless extraction failed paper=${paperId} job=${claimedJob.id} code=${err.code || "UNKNOWN"}: ${err.message}`
    );
  }

  return extractionJobRepo.findLatestJobByPaperId(paperId);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Project root and base directory for assets storage
const PROJECT_ROOT = path.resolve(__dirname, "../../..");
const ASSETS_BASE_DIR = path.resolve(UPLOADS_DIR, "assets");

/**
 * Custom error class with HTTP status code support.
 */
export class PaperAssetError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "PaperAssetError";
    this.statusCode = statusCode;
  }
}

/**
 * Validates asset type filter if provided.
 */
function validateAssetType(assetType) {
  if (assetType && !["figure", "chart", "table"].includes(assetType)) {
    throw new PaperAssetError(
      "Invalid asset_type filter. Must be 'figure', 'chart', or 'table'.",
      400
    );
  }
}

/**
 * Helper to strip internal/secure fields from a job row before returning it to the client.
 * Lease/worker identifiers never leave the server. The error text is exposed only
 * after sanitization so users can see *why* processing failed.
 */
function sanitizeJob(job, publicStatus = toPublicStatus(job)) {
  if (!job) return null;
  const {
    lease_token,
    locked_by,
    lease_expires_at,
    error_message,
    started_at,
    ...publicFields
  } = job;
  const safeError = sanitizeErrorMessage(error_message);
  return {
    ...publicFields,
    status: publicStatus,
    partial: publicStatus === "partial",
    retryable: publicStatus === "failed",
    error: safeError,
  };
}

/**
 * Retrieves all active visual assets for a paper.
 */
export async function getActiveAssets(paperId, { assetType } = {}) {
  if (!isValidUUID(paperId)) {
    throw new PaperAssetError("Invalid paper ID format. Must be a valid UUID.", 400);
  }

  validateAssetType(assetType);

  const assets = await paperAssetRepoInternal.findActiveAssetsByPaperId(paperId, { assetType });
  // The canonical storage path is needed by the binary endpoint only. Keep it
  // out of list responses so clients never learn server filesystem locations.
  const publicAssets = assets.map(({ file_path, ...asset }) => asset);
  return {
    assets: publicAssets,
    count: publicAssets.length,
  };
}

/**
 * Checks the status of extraction jobs for a paper.
 */
export async function getExtractionStatus(paperId) {
  if (!isValidUUID(paperId)) {
    throw new PaperAssetError("Invalid paper ID format. Must be a valid UUID.", 400);
  }

  // Serverless has no supervisor loop, so nothing else would ever mark a job whose
  // final attempt died (e.g. function timeout) as failed. Do it here, before reading.
  if (isServerlessRuntime()) {
    try {
      await extractionJobRepo.recoverExhaustedJobs();
    } catch (err) {
      console.warn("[PaperAssetService] recoverExhaustedJobs failed:", err.message);
    }
  }

  let latestJob = await extractionJobRepo.findLatestJobByPaperId(paperId);
  if (!latestJob) {
    return {
      status: "not_extracted",
      message: "No extraction has been initiated for this paper.",
      job: null,
    };
  }

  // In serverless runtimes (Vercel), no background supervisor loop is running,
  // so execute pending/expired extraction jobs inline on status check.
  if (
    isServerlessRuntime() &&
    (latestJob.status === "pending" ||
      (latestJob.status === "processing" &&
        latestJob.lease_expires_at &&
        new Date(latestJob.lease_expires_at) < new Date()))
  ) {
    const updatedJob = await runServerlessExtractionIfPending(paperId);
    if (updatedJob) latestJob = updatedJob;
  }

  const publicStatus = toPublicStatus(latestJob);
  return {
    status: publicStatus,
    job: sanitizeJob(latestJob, publicStatus),
  };
}

/**
 * Requests or re‑triggers extraction for a paper.
 * Returns the job and a flag indicating whether it already existed.
 *
 * - An active (queued/processing/retrying) or completed job is returned as-is.
 * - A *failed* job is retried by creating a fresh job with a fresh attempt budget.
 *   (Previously the failed job was returned unchanged, so "retry" did nothing.)
 */
export async function requestExtraction(paperId) {
  if (!isValidUUID(paperId)) {
    throw new PaperAssetError("Invalid paper ID format. Must be a valid UUID.", 400);
  }

  const respond = (job, alreadyExists) => ({
    job: sanitizeJob(job),
    alreadyExists,
  });

  // First, look for any existing job (including completed/failed)
  let latestJob = await extractionJobRepo.findLatestJobByPaperId(paperId);
  if (latestJob && latestJob.status !== "failed") {
    if (isServerlessRuntime() && latestJob.status === "pending") {
      const updatedJob = await runServerlessExtractionIfPending(paperId);
      if (updatedJob) latestJob = updatedJob;
    }
    return respond(latestJob, true);
  }

  // No job exists, or the latest one failed – create a new one
  try {
    let job = await extractionJobRepo.createExtractionJob(null, {
      paperId,
      maxAttempts: 3,
    });
    if (isServerlessRuntime()) {
      const updatedJob = await runServerlessExtractionIfPending(paperId);
      if (updatedJob) job = updatedJob;
    }
    return respond(job, false);
  } catch (error) {
    // Handle race condition where another request created the job first
    if (
      error.code === "23505" &&
      (error.constraint === "uq_one_active_extraction_job_per_paper" ||
        (error.message && error.message.includes("uq_one_active_extraction_job_per_paper")))
    ) {
      // Fetch the job that won the race
      const activeJob = await extractionJobRepo.findActiveJobByPaperId(paperId);
      if (activeJob) {
        return respond(activeJob, true);
      }
    }
    // Propagate unexpected errors
    throw error;
  }
}

/**
 * Retrieves asset metadata and resolves verified binary path on disk.
 */
export async function getAssetBinary(paperId, assetId) {
  if (!isValidUUID(paperId)) {
    throw new PaperAssetError("Invalid paper ID format. Must be a valid UUID.", 400);
  }
  if (!isValidUUID(assetId)) {
    throw new PaperAssetError("Invalid asset ID format. Must be a valid UUID.", 400);
  }

  const asset = await paperAssetRepo.findAssetById(paperId, assetId);
  if (!asset) {
    throw new PaperAssetError("Asset not found.", 404);
  }

  try {
    const filePath = resolveAssetFilePath(asset);
    return { asset, filePath, storageKey: asset.file_path };
  } catch (err) {
    if (err instanceof PaperAssetError && err.statusCode === 404 && storageService.getProvider() !== "local") {
      return { asset, filePath: null, storageKey: asset.file_path };
    }
    throw err;
  }
}

/**
 * Resolves and verifies the canonical absolute filesystem path for an asset.
 */
export function resolveAssetFilePath(asset) {
  if (!asset || !asset.file_path || typeof asset.file_path !== "string") {
    throw new PaperAssetError("Invalid asset record: file path missing.", 500);
  }

  // Normalise paths against UPLOADS_DIR (with legacy PROJECT_ROOT fallback)
  let candidatePath;
  if (path.isAbsolute(asset.file_path)) {
    candidatePath = asset.file_path;
  } else if (asset.file_path.startsWith("uploads/assets/") || asset.file_path.startsWith("uploads/")) {
    const sub = asset.file_path.replace(/^uploads\//, "");
    const candidateUploads = path.resolve(UPLOADS_DIR, sub);
    candidatePath = fs.existsSync(candidateUploads)
      ? candidateUploads
      : path.resolve(PROJECT_ROOT, asset.file_path);
  } else {
    candidatePath = path.resolve(UPLOADS_DIR, asset.file_path);
  }

  // File must exist on disk
  if (!fs.existsSync(candidatePath)) {
    throw new PaperAssetError("Asset file not found on disk.", 404);
  }

  // Resolve symbolic links for canonical boundary verification
  const canonicalCandidate = fs.realpathSync(candidatePath);

  // Ensure assets directory exists for canonical path checking
  if (!fs.existsSync(ASSETS_BASE_DIR)) {
    fs.mkdirSync(ASSETS_BASE_DIR, { recursive: true });
  }
  const canonicalAssetsBase = fs.realpathSync(ASSETS_BASE_DIR);

  // Path must reside strictly inside canonicalAssetsBase (platform‑aware comparison)
  const targetPath = process.platform === "win32" ? canonicalCandidate.toLowerCase() : canonicalCandidate;
  const basePath =
    process.platform === "win32"
      ? (canonicalAssetsBase + path.sep).toLowerCase()
      : canonicalAssetsBase + path.sep;

  const isContained = targetPath.startsWith(basePath);
  if (!isContained) {
    throw new PaperAssetError("Access denied: asset path is outside designated directory.", 403);
  }

  return canonicalCandidate;
}
