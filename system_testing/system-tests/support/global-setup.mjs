// Runs once before all specs: validates the test database, removes stale
// leftovers from interrupted runs, and seeds one verified user per role.

import fs from "node:fs";
import path from "node:path";
import { paths } from "./env.mjs";
import {
  STALE_AFTER_HOURS,
  assertMigrated,
  deleteMarkedUsers,
  newRunId,
  openTestPool,
  seedUsers,
} from "./db.mjs";

export const RUN_STATE_FILE = path.join(paths.runtime, "run-state.json");

export default async function globalSetup() {
  fs.mkdirSync(paths.runtime, { recursive: true });
  const pool = await openTestPool();
  try {
    const { expected } = await assertMigrated(pool);
    console.log(`[system-tests] test database verified (all ${expected} registered migrations applied).`);

    // Only users older than the stale threshold: never another live run's data.
    const stale = await deleteMarkedUsers(pool, { olderThanHours: STALE_AFTER_HOURS });
    if (stale.deleted > 0) {
      console.log(
        `[system-tests] removed ${stale.deleted} stale system-test user(s) older than ${STALE_AFTER_HOURS}h.`,
      );
    }
    for (const item of stale.failed) {
      console.warn(`[system-tests] could not remove stale user ${item.id}: ${item.reason}`);
    }

    const runId = newRunId();
    const { password, users } = await seedUsers(pool, runId);

    // Local, git-ignored file. Holds the per-run test password; never logged.
    try {
      fs.writeFileSync(
        RUN_STATE_FILE,
        JSON.stringify({ runId, password, users, startedAt: new Date().toISOString() }, null, 2),
      );
    } catch (error) {
      // Teardown cannot find this run without the file, so clean up now.
      await deleteMarkedUsers(pool, { runId });
      throw error;
    }
    console.log(`[system-tests] run ${runId}: seeded ${Object.keys(users).length} users.`);
  } finally {
    await pool.end();
  }
}
