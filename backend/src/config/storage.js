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
 * Storage configuration object
 */
export const storageConfig = {
  provider: (process.env.STORAGE_PROVIDER || "local").toLowerCase(), // 'local' | 's3'
  uploadsDir: UPLOADS_DIR,
  maxFileSizeBytes: 31_457_280, // 30 MiB
  s3: {
    endpoint: process.env.S3_ENDPOINT || null,
    bucket: process.env.S3_BUCKET_NAME || process.env.S3_BUCKET || "",
    region: process.env.S3_REGION || "auto",
    accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    signedUrlExpiresSeconds:
      parseInt(process.env.S3_SIGNED_URL_EXPIRES_SECONDS, 10) || 900, // 15 minutes
  },
};

export default storageConfig;
