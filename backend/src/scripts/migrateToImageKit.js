/**
 * migrateToImageKit.js
 *
 * Idempotent migration script to upload existing locally stored PDFs to ImageKit,
 * verify retrievability, and update PostgreSQL `papers` records with
 * `imagekit_file_id`, `imagekit_url`, and `storage_provider = 'imagekit'`.
 *
 * Original local PDFs are NEVER deleted by this script so you can verify
 * ImageKit dashboard & retrieval before removing local copies.
 *
 * Usage:
 *   node src/scripts/migrateToImageKit.js --dry-run
 *   node src/scripts/migrateToImageKit.js --execute
 *   node src/scripts/migrateToImageKit.js --execute --verify
 */

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import pool from "../config/database.js";
import { getStorageConfig, UPLOADS_DIR } from "../config/storage.js";
import { ImageKitStorageDriver, normalizeStorageKey } from "../services/storage.service.js";
import { isValidPdf } from "../utils/pdfValidator.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../../..");
const BACKEND_ROOT = path.resolve(__dirname, "../..");

export function parseArgs(argv = process.argv.slice(2)) {
  const options = {
    dryRun: true,
    verify: false,
    limit: null,
    help: false,
  };

  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--execute" || arg === "--run") {
      options.dryRun = false;
    } else if (arg === "--verify") {
      options.verify = true;
    } else if (arg.startsWith("--limit=")) {
      const parsed = parseInt(arg.split("=")[1], 10);
      if (Number.isInteger(parsed) && parsed > 0) {
        options.limit = parsed;
      }
    }
  }

  return options;
}

function printHelp() {
  console.log(`
ImageKit PDF Migration Utility - Collaborative Research Paper Explorer
=======================================================================

Usage:
  node src/scripts/migrateToImageKit.js [options]

Options:
  --dry-run       Preview migration without uploading or modifying DB (default)
  --execute       Upload local PDFs to ImageKit and update PostgreSQL records
  --verify        Verify uploaded PDFs can be retrieved and start with %PDF-
  --limit=N       Only process the first N paper records
  --help, -h      Display this help message

Required Environment Variables (for --execute):
  IMAGEKIT_PUBLIC_KEY
  IMAGEKIT_PRIVATE_KEY
  IMAGEKIT_URL_ENDPOINT
  DATABASE_URL
`);
}

/**
 * Resolves a local PDF file path across UPLOADS_DIR, <repo_root>/uploads, and <backend_root>/uploads.
 */
export function resolveCandidateLocalPdf(filePath, arxivId, paperId) {
  const normKey = normalizeStorageKey(
    filePath || (arxivId ? `uploads/arxiv-${arxivId}.pdf` : `uploads/paper-${paperId}.pdf`)
  );
  const subPath = normKey.replace(/^uploads\/?/, "");
  const fileName = path.basename(subPath);

  const candidates = [
    path.resolve(UPLOADS_DIR, subPath),
    path.resolve(REPO_ROOT, "uploads", subPath),
    path.resolve(BACKEND_ROOT, "uploads", subPath),
    path.resolve(REPO_ROOT, "uploads", fileName),
    path.resolve(BACKEND_ROOT, "uploads", fileName),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return { localPath: candidate, storageKey: normKey };
    }
  }

  return { localPath: null, storageKey: normKey };
}

/**
 * Discovers all local .pdf files under <repo_root>/uploads and <backend_root>/uploads.
 */
export function discoverLocalPdfFiles() {
  const dirs = [
    UPLOADS_DIR,
    path.resolve(REPO_ROOT, "uploads"),
    path.resolve(BACKEND_ROOT, "uploads"),
  ];
  const seen = new Set();
  const files = [];

  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir)) {
      if (!entry.toLowerCase().endsWith(".pdf")) continue;
      const fullPath = path.resolve(dir, entry);
      if (seen.has(fullPath)) continue;
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          seen.add(fullPath);
          files.push(fullPath);
        }
      } catch {
        // skip unreadable files
      }
    }
  }

  return files;
}

export async function runImageKitMigration(deps = {}) {
  const options = deps.options || parseArgs();
  if (options.help) {
    printHelp();
    return null;
  }

  const dbPool = deps.pool || pool;
  const config = getStorageConfig();

  let driver = deps.driver || null;
  if (!driver && !options.dryRun) {
    driver = new ImageKitStorageDriver(config.imagekit);
  }

  const summary = {
    totalScanned: 0,
    alreadyMigrated: 0,
    migratedSuccess: 0,
    missingLocalFiles: 0,
    invalidPdfs: 0,
    failed: 0,
    orphanLocalFiles: [],
    results: [],
  };

  console.log("==========================================================");
  console.log("         ImageKit PDF Migration — Pre-flight Check        ");
  console.log("==========================================================");
  console.log(`Mode:            ${options.dryRun ? "DRY-RUN (no uploads or DB writes)" : "LIVE EXECUTION"}`);
  console.log(`Verify Retrieval:${options.verify ? " Yes" : " No"}`);
  console.log(`ImageKit Folder: ${config.imagekit.folder}`);
  console.log("----------------------------------------------------------\n");

  const matchedLocalPaths = new Set();

  try {
    let query = `
      SELECT id, title, file_path, file_size_bytes, mime_type, arxiv_id,
             imagekit_file_id, imagekit_url, storage_provider
      FROM papers
      ORDER BY uploaded_at ASC
    `;
    const params = [];
    if (options.limit) {
      params.push(options.limit);
      query += ` LIMIT $1`;
    }

    const { rows: papers } = await dbPool.query(query, params);
    summary.totalScanned = papers.length;
    console.log(`Found ${papers.length} paper record(s) in database.\n`);

    for (const paper of papers) {
      const { localPath, storageKey } = resolveCandidateLocalPdf(
        paper.file_path,
        paper.arxiv_id,
        paper.id
      );
      if (localPath) {
        matchedLocalPaths.add(path.resolve(localPath));
      }

      // Idempotency check: skip papers already stored in ImageKit
      if (paper.imagekit_file_id && paper.imagekit_url) {
        summary.alreadyMigrated += 1;
        console.log(`[SKIPPED - ALREADY IN IMAGEKIT] ${paper.id} (${paper.imagekit_file_id})`);
        summary.results.push({ id: paper.id, status: "skipped", fileId: paper.imagekit_file_id });
        continue;
      }

      if (!localPath) {
        summary.missingLocalFiles += 1;
        console.warn(`[MISSING LOCAL FILE] Paper "${paper.title?.slice(0, 40)}" (${paper.id}) — key: ${storageKey}`);
        summary.results.push({ id: paper.id, status: "missing_local", key: storageKey });
        continue;
      }

      const valid = await isValidPdf(localPath);
      if (!valid) {
        summary.invalidPdfs += 1;
        console.warn(`[INVALID PDF] Skipping corrupt/non-PDF file: ${localPath}`);
        summary.results.push({ id: paper.id, status: "invalid_pdf", localPath });
        continue;
      }

      if (options.dryRun) {
        console.log(`[DRY-RUN] Would upload ${localPath} -> ImageKit (${storageKey})`);
        summary.migratedSuccess += 1;
        summary.results.push({ id: paper.id, status: "dry_run", localPath });
        continue;
      }

      try {
        console.log(`[UPLOADING] ${localPath} -> ImageKit...`);
        const uploadResult = await driver.uploadFile(
          {
            localFilePath: localPath,
            contentType: paper.mime_type || "application/pdf",
            useUniqueFileName: false,
            overwriteFile: true,
            tags: ["migrated-pdf", "research-paper"],
          },
          storageKey
        );

        if (options.verify) {
          const streamRes = await driver.getFileStream(uploadResult.key, {
            url: uploadResult.url,
            fileId: uploadResult.fileId,
          });
          if (!streamRes?.stream) {
            throw new Error("Verification failed: uploaded PDF could not be retrieved from ImageKit.");
          }
          const chunks = [];
          for await (const chunk of streamRes.stream) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            if (Buffer.concat(chunks).length >= 5) break;
          }
          const header = Buffer.concat(chunks).subarray(0, 5).toString("ascii");
          if (!header.startsWith("%PDF-")) {
            throw new Error("Verification failed: retrieved ImageKit stream is not a valid PDF.");
          }
        }

        await dbPool.query(
          `UPDATE papers
           SET file_path = $1,
               imagekit_file_id = $2,
               imagekit_url = $3,
               storage_provider = 'imagekit',
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $4`,
          [uploadResult.key, uploadResult.fileId, uploadResult.url, paper.id]
        );

        summary.migratedSuccess += 1;
        summary.results.push({
          id: paper.id,
          status: "migrated",
          fileId: uploadResult.fileId,
          url: uploadResult.url,
        });
        console.log(`[SUCCESS] ${paper.id} -> fileId=${uploadResult.fileId}`);
      } catch (err) {
        summary.failed += 1;
        summary.results.push({ id: paper.id, status: "failed", error: err.message });
        console.error(`[FAILED] ${paper.id}: ${err.message}`);
      }
    }

    // Report local PDFs on disk that have no matching DB row
    const allLocalPdfs = discoverLocalPdfFiles();
    summary.orphanLocalFiles = allLocalPdfs.filter(
      (p) => !matchedLocalPaths.has(path.resolve(p))
    );

    console.log("\n==========================================================");
    console.log("               ImageKit Migration Summary                 ");
    console.log("==========================================================");
    console.log(`Total DB Papers Scanned:  ${summary.totalScanned}`);
    console.log(`Already in ImageKit:      ${summary.alreadyMigrated}`);
    console.log(`Migrated Successfully:    ${summary.migratedSuccess}`);
    console.log(`Missing Local Files:      ${summary.missingLocalFiles}`);
    console.log(`Invalid PDFs Skipped:     ${summary.invalidPdfs}`);
    console.log(`Failed Uploads:           ${summary.failed}`);
    console.log(`Unreferenced Local PDFs:  ${summary.orphanLocalFiles.length}`);
    for (const orphan of summary.orphanLocalFiles) {
      console.log(`   - ${orphan}`);
    }
    console.log("----------------------------------------------------------");
    console.log("Original local PDFs were PRESERVED. Verify in ImageKit");
    console.log("dashboard & test retrieval before removing local files.");
    console.log("==========================================================\n");

    return summary;
  } finally {
    if (!deps.pool) {
      await dbPool.end().catch(() => {});
    }
  }
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  runImageKitMigration().catch((err) => {
    console.error("Fatal migration error:", err.message);
    process.exit(1);
  });
}
