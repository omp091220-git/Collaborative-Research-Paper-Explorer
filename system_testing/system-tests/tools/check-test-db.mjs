// Read-only pre-flight check: runs the safety guard, connects to the test
// database, and reports migration status. Prints no connection details.
// Usage: npm run db:check

import { assertMigrated, countMarkedUsers, openTestPool } from "../support/db.mjs";

let pool;
try {
  pool = await openTestPool();
  console.log("Safety guard: passed (TEST_DATABASE_URL is allow-listed and differs from DATABASE_URL).");
  const { expected, applied } = await assertMigrated(pool);
  console.log(`Schema: OK (all ${expected} registered migrations applied; ${applied} rows in schema_migrations).`);
  console.log(`System-test users currently present: ${await countMarkedUsers(pool)}`);
} catch (error) {
  console.error(`Pre-flight failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
