// Guarded database access for system-test setup, teardown and assertions.
//
// Every user created by the suite has an email of the form
//   crp-systest-<runId>-<label>@example.edu
// Cleanup only ever deletes those users and the rows that block deleting them.
// IDs are validated with the backend's assertTestOwnedIds before deletion.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  assertSafeSystemTestDatabase,
  paths,
  readSourceEnv,
  requireBackend,
  sslOptionsFor,
} from "./env.mjs";

export const EMAIL_PREFIX = "crp-systest-";
export const EMAIL_DOMAIN = "example.edu";
export const SEED_ROLES = ["STUDENT", "RESEARCHER", "SYSTEM_ADMIN"];

// Leftover users from other runs are only removed once they are this old, so a
// run started by a teammate on the same test database is never touched.
// (A Postgres advisory lock is not used: the Neon "-pooler" endpoint runs
// PgBouncer in transaction mode, where session-level locks are unreliable.)
export const STALE_AFTER_HOURS =
  Number(process.env.SYSTEM_TEST_STALE_HOURS) > 0
    ? Number(process.env.SYSTEM_TEST_STALE_HOURS)
    : 6;

// Child rows with ON DELETE RESTRICT to users(id); everything else cascades
// or is set to NULL. Deleting these cascades to rows attached to them
// (e.g. other users' replies in a thread a test user created).
const RESTRICTING_REFERENCES = [
  ["discussion_messages", "user_id"],
  ["discussion_threads", "created_by"],
  ["annotations", "created_by"],
  ["collections", "created_by"],
  ["papers", "uploader_id"],
];

export async function openTestPool() {
  const connectionString = await assertSafeSystemTestDatabase(readSourceEnv());
  const { Pool } = requireBackend("pg");
  return new Pool({ connectionString, ...sslOptionsFor(connectionString), max: 3 });
}

async function assertTestOwnedIds(ids, context) {
  const { assertTestOwnedIds: guard } = await import(
    pathToFileURL(path.join(paths.backend, "src", "test", "safetyCheck.js")).href
  );
  guard(ids, context);
}

/** Migration file names registered in backend/src/scripts/migrate.js, in order. */
export function registeredMigrations() {
  const source = fs.readFileSync(
    path.join(paths.backend, "src", "scripts", "migrate.js"),
    "utf8",
  );
  const block = source.match(/const migrationFiles = \[([\s\S]*?)\];/);
  if (!block) throw new Error("Could not read the migration list from migrate.js.");
  return [...block[1].matchAll(/['"]([^'"]+\.sql)['"]/g)].map((m) => m[1]);
}

/**
 * Fails fast unless every migration registered in migrate.js is recorded in
 * schema_migrations. Read-only.
 */
export async function assertMigrated(pool) {
  const exists = await pool.query(
    "SELECT to_regclass('public.schema_migrations') IS NOT NULL AS ok",
  );
  if (!exists.rows[0].ok) {
    throw new Error(
      "Test database is not migrated (schema_migrations missing). " +
        "Run `npm run db:migrate` in system-tests first (see README).",
    );
  }
  const expected = registeredMigrations();
  const applied = new Set(
    (await pool.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name),
  );
  const missing = expected.filter((name) => !applied.has(name));
  if (missing.length > 0) {
    throw new Error(
      `Test database is missing ${missing.length} of ${expected.length} registered migrations: ` +
        `${missing.join(", ")}. Run \`npm run db:migrate\` in system-tests.`,
    );
  }
  return { expected: expected.length, applied: applied.size };
}

export function newRunId() {
  return `${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`;
}

export function markedEmail(runId, label) {
  return `${EMAIL_PREFIX}${runId}-${label}@${EMAIL_DOMAIN}`.toLowerCase();
}

/**
 * Admin provisioning, as established by the project.
 *
 * backend/migrations/schema.sql installs trg_block_public_admin_insert, a
 * BEFORE INSERT trigger that rejects any INSERT with role SYSTEM_ADMIN. The
 * migrations define no SQL function or procedure for creating admins. The
 * schema comments say role escalation on UPDATE is guarded by the backend
 * (PUT /api/auth/users/:id/role, which needs an existing SYSTEM_ADMIN). So the
 * first admin is provisioned out of band: create the account with a
 * non-admin role, then promote it with a privileged UPDATE. That is the
 * pattern the project's own fixtures use (backend/src/testSupport/fr26Fixture.js,
 * topicTags.test.js, paperTagAssignments.test.js, fr30_private_permissions.test.js).
 *
 * The trigger is never disabled. The UPDATE only targets this run's marked
 * test account, and only while it is still a STUDENT.
 */
async function provisionTestAdmin(client, userId, runId) {
  const result = await client.query(
    `UPDATE users
        SET role = 'SYSTEM_ADMIN'
      WHERE id = $1
        AND role = 'STUDENT'
        AND email LIKE $2 ESCAPE '\\'
      RETURNING role::text AS role`,
    [userId, `${likeLiteral(EMAIL_PREFIX + runId)}-%`],
  );
  if (result.rowCount !== 1 || result.rows[0].role !== "SYSTEM_ADMIN") {
    throw new Error("Admin provisioning did not promote exactly one marked test account.");
  }
}

/**
 * Creates one verified user per role with a per-run random password, in a
 * single transaction (all or nothing). Student and researcher rows are
 * inserted directly; the admin is inserted as STUDENT and promoted by
 * provisionTestAdmin in the same transaction.
 */
export async function seedUsers(pool, runId) {
  const bcrypt = requireBackend("bcryptjs");
  const password = `Sys!${crypto.randomBytes(12).toString("base64url")}9a`;
  const passwordHash = await bcrypt.hash(password, 10);
  const users = {};

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const role of SEED_ROLES) {
      const label = role.toLowerCase().replace("_", "");
      const email = markedEmail(runId, label);
      const insertRole = role === "SYSTEM_ADMIN" ? "STUDENT" : role;
      const result = await client.query(
        `INSERT INTO users (email, password_hash, full_name, role, affiliation, email_verified)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING id`,
        [email, passwordHash, `System Test ${role}`, insertRole, "CRP System Test University"],
      );
      const id = result.rows[0].id;
      if (role === "SYSTEM_ADMIN") await provisionTestAdmin(client, id, runId);
      users[label] = { id, email, role, fullName: `System Test ${role}` };
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  return { password, users };
}

/** Escapes LIKE wildcards so a run id can never widen the match. */
const likeLiteral = (text) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

/** LIKE pattern matching only this run's marked accounts. */
const runPattern = (runId) => `${likeLiteral(EMAIL_PREFIX + runId)}-%`;

// Extra users for multi-user tests. Never SYSTEM_ADMIN: tests that need an
// admin use the seeded one.
const EXTRA_USER_ROLES = ["STUDENT", "RESEARCHER"];

/**
 * Creates one more verified, marked user for this run (removed at teardown
 * with the rest of the run). The label must be a short lowercase token; the
 * caller makes it unique (see the newUser fixture).
 */
export async function createMarkedUser(pool, { runId, label, role, password }) {
  if (!EXTRA_USER_ROLES.includes(role)) {
    throw new Error(`createMarkedUser: role must be one of ${EXTRA_USER_ROLES.join(", ")}.`);
  }
  if (!/^[a-z0-9]{1,40}$/.test(label)) {
    throw new Error("createMarkedUser: label must be 1-40 lowercase letters or digits.");
  }
  const bcrypt = requireBackend("bcryptjs");
  const email = markedEmail(runId, label);
  const fullName = `System Test ${role} ${label}`;
  const result = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, role, affiliation, email_verified)
     VALUES ($1, $2, $3, $4, $5, TRUE)
     RETURNING id`,
    [email, await bcrypt.hash(password, 10), fullName, role, "CRP System Test University"],
  );
  return { id: result.rows[0].id, email, role, fullName };
}

/**
 * Moves every unused password-reset token of ONE of this run's marked users
 * an hour into the past, so FR-03 expiry can be tested without waiting 15
 * minutes. An hour (not seconds) keeps the result independent of clock skew
 * between this machine and the database. The UPDATE re-checks the marker, so
 * it can never touch a real account. Returns the number of tokens changed.
 */
export async function expireUnusedResetTokens(pool, { runId, userId }) {
  const result = await pool.query(
    `UPDATE password_reset_tokens t
        SET expires_at = NOW() - INTERVAL '1 hour'
       FROM users u
      WHERE t.user_id = u.id
        AND u.id = $1
        AND u.email LIKE $2 ESCAPE '\\'
        AND t.used_at IS NULL`,
    [userId, runPattern(runId)],
  );
  return result.rowCount;
}

/** Read-only: number of papers with exactly this title. */
export async function countPapersByTitle(pool, title) {
  const result = await pool.query(
    "SELECT COUNT(*)::int AS count FROM papers WHERE title = $1",
    [title],
  );
  return result.rows[0].count;
}

/** Read-only: collaborator row (if any) for a user on a paper. */
export async function findCollaborator(pool, paperId, userId) {
  const result = await pool.query(
    `SELECT permission, role, status FROM paper_collaborators
      WHERE paper_id = $1 AND user_id = $2`,
    [paperId, userId],
  );
  return result.rows[0] || null;
}

/**
 * IDs of suite-created users.
 *  - { runId }        → only that run's users
 *  - { olderThanHours } → users from any run created before that age
 */
export async function findMarkedUserIds(pool, { runId, olderThanHours } = {}) {
  if (runId) {
    const result = await pool.query(
      "SELECT id FROM users WHERE email LIKE $1 ESCAPE '\\'",
      [runPattern(runId)],
    );
    return result.rows.map((row) => row.id);
  }
  if (olderThanHours > 0) {
    const result = await pool.query(
      `SELECT id FROM users
       WHERE email LIKE $1 ESCAPE '\\'
         AND created_at < NOW() - make_interval(hours => $2::int)`,
      [`${likeLiteral(EMAIL_PREFIX)}%`, Math.ceil(olderThanHours)],
    );
    return result.rows.map((row) => row.id);
  }
  throw new Error("findMarkedUserIds needs a runId or olderThanHours.");
}

/** Count of all suite-created users (read-only, for reporting). */
export async function countMarkedUsers(pool) {
  const result = await pool.query(
    "SELECT COUNT(*)::int AS count FROM users WHERE email LIKE $1 ESCAPE '\\'",
    [`${likeLiteral(EMAIL_PREFIX)}%`],
  );
  return result.rows[0].count;
}

/**
 * Deletes the selected suite-created users and the rows that block their
 * deletion, one user per transaction. Returns { deleted, failed } so teardown
 * reports leftovers instead of crashing.
 */
export async function deleteMarkedUsers(pool, selector) {
  const ids = await findMarkedUserIds(pool, selector);
  if (ids.length === 0) return { deleted: 0, failed: [] };
  await assertTestOwnedIds(ids, "system-test user cleanup");

  const present = await pool.query(
    `SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema = 'public'`,
  );
  const exists = (table, column) =>
    present.rows.some((r) => r.table_name === table && r.column_name === column);
  const preDeletes = RESTRICTING_REFERENCES.filter(([t, c]) => exists(t, c));

  const failed = [];
  let deleted = 0;
  for (const id of ids) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Re-check inside the transaction that this id is still a marked user.
      const owner = await client.query(
        "SELECT 1 FROM users WHERE id = $1 AND email LIKE $2 ESCAPE '\\'",
        [id, `${likeLiteral(EMAIL_PREFIX)}%`],
      );
      if (owner.rowCount === 0) {
        await client.query("ROLLBACK");
        continue;
      }
      for (const [table, column] of preDeletes) {
        await client.query(`DELETE FROM ${table} WHERE ${column} = $1`, [id]);
      }
      await client.query("DELETE FROM users WHERE id = $1", [id]);
      await client.query("COMMIT");
      deleted += 1;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      failed.push({ id, reason: error.message });
    } finally {
      client.release();
    }
  }
  return { deleted, failed };
}

/** Read-only lookups used by specs to verify database side effects. */
export async function findUserByEmail(pool, email) {
  const result = await pool.query(
    "SELECT id, email, role, email_verified FROM users WHERE email = $1",
    [email],
  );
  return result.rows[0] || null;
}

export async function countVerificationTokens(pool, userId) {
  const result = await pool.query(
    "SELECT COUNT(*)::int AS count FROM email_verification_tokens WHERE user_id = $1",
    [userId],
  );
  return result.rows[0].count;
}
