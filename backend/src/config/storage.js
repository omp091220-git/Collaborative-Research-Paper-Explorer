import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Detect repository root: walk up from backend/src/config -> backend/src -> backend -> repo root
const REPO_ROOT = path.resolve(__dirname, "../../..");

/**
 * Resolves the canonical physical upload directory.
 * Priority:
 * 1. Process environment variable UPLOADS_DIR (if set)
 * 2. <repo_root>/uploads (if it exists)
 * 3. <backend_root>/uploads (if standalone backend deployment)
 * 4. Fallback to <repo_root>/uploads
 */
export function resolveUploadsDir() {
  if (process.env.UPLOADS_DIR) {
    return path.isAbsolute(process.env.UPLOADS_DIR)
      ? process.env.UPLOADS_DIR
      : path.resolve(process.cwd(), process.env.UPLOADS_DIR);
  }

  const projectRootUploads = path.resolve(REPO_ROOT, "uploads");
  if (fs.existsSync(projectRootUploads)) {
    return projectRootUploads;
  }

  const backendUploads = path.resolve(__dirname, "../../uploads");
  if (fs.existsSync(backendUploads)) {
    return backendUploads;
  }

  return projectRootUploads;
}

export const UPLOADS_DIR = resolveUploadsDir();

// Ensure local uploads directory and assets subdirectories exist
export function ensureLocalDirectoriesExist() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  const assetsDir = path.join(UPLOADS_DIR, "assets");
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }
  const stagingDir = path.join(assetsDir, ".staging");
  if (!fs.existsSync(stagingDir)) {
    fs.mkdirSync(stagingDir, { recursive: true });
  }
}

// Initial directory check
ensureLocalDirectoriesExist();

/**
 * Builds a storage configuration object from the given environment map.
 */
export function buildStorageConfig(envVars = process.env) {
  return {
    provider: (envVars.STORAGE_PROVIDER || "local").trim().toLowerCase(), // 'local' | 's3'
    uploadsDir: UPLOADS_DIR,
    maxFileSizeBytes: 31_457_280, // 30 MiB
    s3: {
      endpoint: envVars.S3_ENDPOINT ? envVars.S3_ENDPOINT.trim() : null,
      bucket: (envVars.S3_BUCKET_NAME || envVars.S3_BUCKET || "").trim(),
      region: (envVars.S3_REGION || "auto").trim(),
      accessKeyId: (envVars.S3_ACCESS_KEY_ID || "").trim(),
      secretAccessKey: (envVars.S3_SECRET_ACCESS_KEY || "").trim(),
      forcePathStyle: envVars.S3_FORCE_PATH_STYLE === "true",
      signedUrlExpiresSeconds:
        parseInt(envVars.S3_SIGNED_URL_EXPIRES_SECONDS, 10) || 900, // 15 minutes
    },
  };
}

/**
 * Validates storage configuration.
 * Throws a clear error when STORAGE_PROVIDER is unsupported or when S3/R2
 * is selected without required bucket and credentials (no silent fallback).
 */
export function validateStorageConfig(config = storageConfig) {
  if (!config || (config.provider !== "local" && config.provider !== "s3")) {
    throw new Error(
      `Unsupported STORAGE_PROVIDER "${config?.provider}". Expected "local" or "s3".`
    );
  }

  if (config.provider === "s3") {
    const missing = [];
    if (!config.s3?.bucket) missing.push("S3_BUCKET");
    if (!config.s3?.accessKeyId) missing.push("S3_ACCESS_KEY_ID");
    if (!config.s3?.secretAccessKey) missing.push("S3_SECRET_ACCESS_KEY");

    if (missing.length > 0) {
      throw new Error(
        `Invalid S3/R2 storage configuration: missing required environment variable(s): ${missing.join(", ")}.`
      );
    }

    if (config.s3.endpoint) {
      let parsed;
      try {
        parsed = new URL(config.s3.endpoint);
      } catch {
        throw new Error(
          "Invalid S3_ENDPOINT URL. Expected an http(s) URL (e.g. https://<account-id>.r2.cloudflarestorage.com)."
        );
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error(
          "Invalid S3_ENDPOINT protocol. Expected http: or https:."
        );
      }
    }
  }

  return config;
}

/**
 * Storage configuration object
 */
export const storageConfig = buildStorageConfig(process.env);

export default storageConfig;
