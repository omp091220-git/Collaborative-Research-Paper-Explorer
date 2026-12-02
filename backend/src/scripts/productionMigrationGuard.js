/**
 * Production Migration Safety Guard.
 * Ensures production database migrations only run when explicitly authorized
 * in NODE_ENV=production against a non-local, SSL-protected PostgreSQL target.
 */

export class ProductionMigrationSafetyError extends Error {
  constructor(message) {
    super(`[PRODUCTION MIGRATION GUARD] ${message}`);
    this.name = "ProductionMigrationSafetyError";
  }
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const DISALLOWED_DATABASES = new Set([
  "research_explorer_test",
  "ci_unused",
  "ci_unused_placeholder",
]);

/**
 * Validates that the environment is explicitly authorized and configured
 * for a production database migration.
 *
 * @param {NodeJS.ProcessEnv} [envVars=process.env]
 * @returns {{ host: string, port: string, database: string }}
 */
export function assertSafeProductionMigration(envVars = process.env) {
  if (String(envVars.NODE_ENV || "").toLowerCase() !== "production") {
    throw new ProductionMigrationSafetyError(
      'Execution aborted: NODE_ENV must be "production" to run production migrations.'
    );
  }

  if (envVars.PRODUCTION_MIGRATION_AUTHORIZED !== "true") {
    throw new ProductionMigrationSafetyError(
      'Execution aborted: PRODUCTION_MIGRATION_AUTHORIZED must be "true".'
    );
  }

  const databaseUrl = envVars.DATABASE_URL;
  if (!databaseUrl) {
    throw new ProductionMigrationSafetyError(
      "Execution aborted: DATABASE_URL is required for production migrations."
    );
  }

  let parsed;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new ProductionMigrationSafetyError(
      "Execution aborted: DATABASE_URL is malformed."
    );
  }

  if (
    !["postgres:", "postgresql:"].includes(parsed.protocol) ||
    !parsed.hostname ||
    !parsed.pathname ||
    parsed.pathname === "/"
  ) {
    throw new ProductionMigrationSafetyError(
      "Execution aborted: DATABASE_URL must be a valid PostgreSQL URL with a host and database name."
    );
  }

  const host = parsed.hostname.toLowerCase();
  const port = parsed.port || "5432";
  const database = decodeURIComponent(parsed.pathname.slice(1));

  if (LOCAL_HOSTS.has(host)) {
    throw new ProductionMigrationSafetyError(
      `Execution aborted: refusing to run production migration against local host "${host}".`
    );
  }

  if (DISALLOWED_DATABASES.has(database) || database.endsWith("_test")) {
    throw new ProductionMigrationSafetyError(
      `Execution aborted: refusing to run production migration against test/placeholder database "${database}".`
    );
  }

  if (envVars.TEST_DATABASE_URL) {
    try {
      const testUrl = new URL(envVars.TEST_DATABASE_URL);
      const testHost = testUrl.hostname.toLowerCase();
      const testPort = testUrl.port || "5432";
      const testDatabase = decodeURIComponent(testUrl.pathname.slice(1));
      if (host === testHost && port === testPort && database === testDatabase) {
        throw new ProductionMigrationSafetyError(
          "Execution aborted: DATABASE_URL must not match TEST_DATABASE_URL."
        );
      }
    } catch (error) {
      if (error instanceof ProductionMigrationSafetyError) {
        throw error;
      }
    }
  }

  const sslMode = parsed.searchParams.get("sslmode");
  const isNeonHost = host.endsWith(".neon.tech") || host.includes("neon.tech");
  if (!isNeonHost && sslMode !== "require" && sslMode !== "verify-full") {
    throw new ProductionMigrationSafetyError(
      "Execution aborted: production DATABASE_URL must enforce SSL (sslmode=require or Neon host)."
    );
  }

  return { host, port, database };
}
