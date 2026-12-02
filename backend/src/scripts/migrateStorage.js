/**
 * migrateStorage.js
 *
 * Production-ready migration utility to transition existing PDF files and
 * extracted assets between local disk storage and S3-compatible cloud storage.
 *
 * Features:
 *   - Safe dry-run mode (--dry-run)
 *   - Verifies local file existence before migrating
 *   - Validates remote upload integrity (HeadObject / size match)
 *   - Never deletes local source files (non-destructive)
 *   - Provides structured summary table & rollback guidance
 *
 * Usage:
 *   node src/scripts/migrateStorage.js --dry-run
 *   node src/scripts/migrateStorage.js --execute
 *   node src/scripts/migrateStorage.js --execute --verify
 */

import fs from "node:fs";
import path from "node:path";
import pool from "../config/database.js";
import { UPLOADS_DIR, storageConfig } from "../config/storage.js";
import { storageService, normalizeStorageKey } from "../services/storage.service.js";

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    dryRun: true, // Default to dry-run unless --execute is explicitly specified
    verify: false,
    limit: null,
    help: false,
  };

  for (const arg of args) {
    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--execute" || arg === "--run") {
      options.dryRun = false;
    } else if (arg === "--verify") {
      options.verify = true;
    } else if (arg.startsWith("--limit=")) {
      options.limit = parseInt(arg.split("=")[1], 10);
    }
  }

  return options;
}

function printHelp() {
  console.log(`
Storage Migration Utility - Collaborative Research Paper Explorer
==================================================================

Usage:
  node src/scripts/migrateStorage.js [options]

Options:
  --dry-run       Analyze and preview migration without making any changes (default)
  --execute       Perform the migration to configured storage provider (${storageConfig.provider})
  --verify        Perform HeadObject verification on remote storage
  --limit=N       Only migrate the first N records
  --help, -h      Display this help message

Environment:
  STORAGE_PROVIDER=${storageConfig.provider}
  UPLOADS_DIR=${UPLOADS_DIR}
  S3_BUCKET=${process.env.S3_BUCKET || "(not configured)"}
  S3_REGION=${process.env.S3_REGION || "(not configured)"}
`);
}

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

async function runMigration() {
  const options = parseArgs();

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  console.log("==========================================================");
  console.log("    Storage Migration Utility — Pre-flight Check         ");
  console.log("==========================================================");
  console.log(`Mode:              ${options.dryRun ? "DRY-RUN (Simulated — No changes will be made)" : "LIVE EXECUTION"}`);
  console.log(`Target Provider:   ${storageConfig.provider}`);
  console.log(`Local Uploads Dir: ${UPLOADS_DIR}`);
  if (storageConfig.provider === "s3") {
    console.log(`S3 Bucket:         ${process.env.S3_BUCKET || "N/A"}`);
    console.log(`S3 Endpoint:       ${process.env.S3_ENDPOINT || "AWS default"}`);
  }
  console.log("----------------------------------------------------------\n");

  const summary = {
    totalPapersScanned: 0,
    alreadyInRemote: 0,
    migratedSuccess: 0,
    missingOnDisk: 0,
    failed: 0,
    totalBytesMigrated: 0,
  };

  try {
    // 1. Fetch papers from database
    let query = `
      SELECT id, title, file_path, file_size_bytes, mime_type, arxiv_id
      FROM papers
      ORDER BY uploaded_at ASC
    `;
    if (options.limit && options.limit > 0) {
      query += ` LIMIT ${options.limit}`;
    }

    const { rows: papers } = await pool.query(query);
    summary.totalPapersScanned = papers.length;
    console.log(`Found ${papers.length} paper records in database.\n`);

    for (const paper of papers) {
      const storageKey = normalizeStorageKey(
        paper.file_path || (paper.arxiv_id ? `uploads/arxiv-${paper.arxiv_id}.pdf` : `uploads/paper-${paper.id}.pdf`)
      );
      const localDiskPath = storageService.getLocalAbsolutePath(storageKey);

      // Check if local file exists
      const localExists = fs.existsSync(localDiskPath);
      let localFileSize = 0;
      if (localExists) {
        localFileSize = fs.statSync(localDiskPath).size;
      }

      if (!localExists) {
        summary.missingOnDisk += 1;
        console.warn(`[MISSING ON DISK] Paper "${paper.title?.slice(0, 30)}" (${paper.id})`);
        console.warn(`   Expected local path: ${localDiskPath}`);
        continue;
      }

      // Check if remote already has it
      if (storageConfig.provider === "s3") {
        const remoteExists = await storageService.fileExists(storageKey);
        if (remoteExists) {
          summary.alreadyInRemote += 1;
          console.log(`[ALREADY ON S3] Key: ${storageKey} (${formatBytes(localFileSize)})`);
          continue;
        }
      }

      if (options.dryRun) {
        console.log(`[DRY-RUN PLAN] Would migrate: ${storageKey} (${formatBytes(localFileSize)}) -> ${storageConfig.provider}`);
        summary.migratedSuccess += 1;
        summary.totalBytesMigrated += localFileSize;
      } else {
        try {
          console.log(`[MIGRATING] Uploading ${storageKey} (${formatBytes(localFileSize)})...`);
          await storageService.uploadFile(
            {
              localFilePath: localDiskPath,
              contentType: paper.mime_type || "application/pdf",
            },
            storageKey
          );

          if (options.verify) {
            const meta = await storageService.getFileMetadata(storageKey);
            if (!meta || meta.size !== localFileSize) {
              throw new Error(`Size mismatch after upload: local=${localFileSize}, remote=${meta?.size}`);
            }
          }

          // Ensure standard relative key in DB if not already normalized
          if (paper.file_path !== storageKey) {
            await pool.query("UPDATE papers SET file_path = $1 WHERE id = $2", [storageKey, paper.id]);
          }

          summary.migratedSuccess += 1;
          summary.totalBytesMigrated += localFileSize;
          console.log(`[SUCCESS] Migrated ${storageKey}`);
        } catch (uploadErr) {
          summary.failed += 1;
          console.error(`[ERROR] Failed to migrate ${storageKey}:`, uploadErr.message);
        }
      }
    }

    console.log("\n==========================================================");
    console.log("               Storage Migration Summary                  ");
    console.log("==========================================================");
    console.log(`Total Records Scanned:  ${summary.totalPapersScanned}`);
    console.log(`Already Present in S3:  ${summary.alreadyInRemote}`);
    console.log(`Successfully Migrated:  ${summary.migratedSuccess}`);
    console.log(`Missing Local Files:    ${summary.missingOnDisk}`);
    console.log(`Failed Migrations:      ${summary.failed}`);
    console.log(`Total Transferred:      ${formatBytes(summary.totalBytesMigrated)}`);
    console.log("----------------------------------------------------------");
    console.log("Local files were PRESERVED intact (no deletion performed).");
    console.log("To rollback to local storage at any time, simply set:");
    console.log("  STORAGE_PROVIDER=local");
    console.log("==========================================================\n");

  } catch (err) {
    console.error("Migration failed with fatal error:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && process.argv[1].endsWith("migrateStorage.js")) {
  runMigration();
}

export { runMigration, parseArgs };
