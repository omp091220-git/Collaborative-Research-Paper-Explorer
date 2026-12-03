import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Detect repository root: walk up from backend/src/config -> backend/src -> backend -> repo root
const REPO_ROOT = path.resolve(__dirname, "../../..");

const isServerlessRuntime = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.VERCEL_ENV
);

/**
 * Resolves the configured storage provider.
 * Priority:
 * 1. Explicit STORAGE_PROVIDER ('imagekit' | 's3' | 'local')
 * 2. Auto-select 'imagekit' if IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT are set
 * 3. Fallback to 'local'
 */
export function resolveStorageProvider() {
  const explicit = (process.env.STORAGE_PROVIDER || "").trim().toLowerCase();
  if (explicit) return explicit;

  if (
    process.env.IMAGEKIT_PUBLIC_KEY &&
    process.env.IMAGEKIT_PRIVATE_KEY &&
    process.env.IMAGEKIT_URL_ENDPOINT
  ) {
    return "imagekit";
  }

  return "local";
}

/**
 * Resolves the canonical physical upload directory (used for local provider or temp staging).
 * In serverless environments (e.g. Vercel), falls back to OS temp dir to avoid read-only FS errors.
 */
export function resolveUploadsDir() {
  if (process.env.UPLOADS_DIR) {
    return path.isAbsolute(process.env.UPLOADS_DIR)
      ? process.env.UPLOADS_DIR
      : path.resolve(process.cwd(), process.env.UPLOADS_DIR);
  }

  if (isServerlessRuntime) {
    return path.join(os.tmpdir(), "crpe-uploads");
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

// Ensure local uploads directory and assets subdirectories exist when filesystem is writable
export function ensureLocalDirectoriesExist() {
  try {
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
  } catch (err) {
    // Do not crash serverless functions on read-only deployment filesystems
    if (isServerlessRuntime || resolveStorageProvider() !== "local") {
      console.warn("[StorageConfig] Skipping local directory creation:", err.message);
    } else {
      throw err;
    }
  }
}

// Initial directory check (skip eager creation if running in Vercel with cloud storage)
if (!isServerlessRuntime) {
  ensureLocalDirectoriesExist();
}

export function getStorageConfig() {
  const provider = resolveStorageProvider();
  return {
    provider, // 'imagekit' | 's3' | 'local'
    uploadsDir: resolveUploadsDir(),
    maxFileSizeBytes: 31_457_280, // 30 MiB
    imagekit: {
      publicKey: (process.env.IMAGEKIT_PUBLIC_KEY || "").trim(),
      privateKey: (process.env.IMAGEKIT_PRIVATE_KEY || "").trim(),
      urlEndpoint: (process.env.IMAGEKIT_URL_ENDPOINT || "")
        .trim()
        .replace(/\/+$/, ""),
      folder: (process.env.IMAGEKIT_PDF_FOLDER || "/papers").trim(),
      isPrivateFile: process.env.IMAGEKIT_PRIVATE_FILES === "true",
      signedUrlExpiresSeconds:
        parseInt(process.env.IMAGEKIT_SIGNED_URL_EXPIRES_SECONDS, 10) || 900,
    },
    s3: {
      endpoint: process.env.S3_ENDPOINT || null,
      bucket: process.env.S3_BUCKET_NAME || process.env.S3_BUCKET || "",
      region: process.env.S3_REGION || "auto",
      accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      signedUrlExpiresSeconds:
        parseInt(process.env.S3_SIGNED_URL_EXPIRES_SECONDS, 10) || 900,
    },
  };
}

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
      region: (envVars.S3_REGION || "us-east-1").trim(),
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
 * Throws a clear error when STORAGE_PROVIDER is unsupported or when S3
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
        `Invalid S3 storage configuration: missing required environment variable(s): ${missing.join(", ")}.`
      );
    }

    if (config.s3.endpoint) {
      let parsed;
      try {
        parsed = new URL(config.s3.endpoint);
      } catch {
        throw new Error(
          "Invalid S3_ENDPOINT URL. Expected an http(s) URL."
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
export const storageConfig = getStorageConfig();

export default storageConfig;
