// Runs once after all specs: deletes every user (and dependent rows) created
// by THIS run only, then the PDFs the run uploaded. Set SYSTEM_TEST_KEEP_DATA=1
// to keep them for debugging; they are then removed by a later run once older
// than SYSTEM_TEST_STALE_HOURS (database) or by the next teardown (files).

import fs from "node:fs";
import path from "node:path";
import { paths } from "./env.mjs";
import { deleteMarkedUsers, openTestPool } from "./db.mjs";
import { RUN_STATE_FILE } from "./global-setup.mjs";

// Must match UPLOADS_DIR in env.mjs. Only this harness-owned folder is cleared.
const UPLOADS_DIR = path.join(paths.runtime, "uploads");

function clearUploads() {
  const resolved = path.resolve(UPLOADS_DIR);
  if (!resolved.startsWith(path.resolve(paths.runtime) + path.sep)) {
    throw new Error(`Refusing to clear ${resolved}: not inside system-tests/.runtime.`);
  }
  if (!fs.existsSync(resolved)) return 0;
  const entries = fs.readdirSync(resolved);
  for (const entry of entries) {
    fs.rmSync(path.join(resolved, entry), { recursive: true, force: true });
  }
  return entries.length;
}

export default async function globalTeardown() {
  if (!fs.existsSync(RUN_STATE_FILE)) return;
  const { runId } = JSON.parse(fs.readFileSync(RUN_STATE_FILE, "utf8"));

  if (process.env.SYSTEM_TEST_KEEP_DATA === "1") {
    console.log(`[system-tests] SYSTEM_TEST_KEEP_DATA=1 — data from run ${runId} left in place.`);
    return;
  }

  const pool = await openTestPool();
  try {
    const { deleted, failed } = await deleteMarkedUsers(pool, { runId });
    console.log(`[system-tests] cleanup: removed ${deleted} user(s) from run ${runId}.`);
    for (const item of failed) {
      console.warn(`[system-tests] cleanup could not remove user ${item.id}: ${item.reason}`);
    }
  } finally {
    await pool.end();
  }

  // Paper rows went with their uploaders above; remove the files they pointed to.
  const removed = clearUploads();
  if (removed > 0) console.log(`[system-tests] cleanup: cleared ${removed} item(s) from .runtime/uploads.`);

  // Removes the per-run password from disk.
  fs.rmSync(RUN_STATE_FILE, { force: true });
}
