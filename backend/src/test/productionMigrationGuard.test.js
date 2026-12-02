import test from "node:test";
import assert from "node:assert/strict";
import {
  assertSafeProductionMigration,
  ProductionMigrationSafetyError,
} from "../scripts/productionMigrationGuard.js";

const VALID_NEON_URL =
  "postgresql://neondb_owner:secret@ep-example-1234.us-east-2.aws.neon.tech/neondb?sslmode=require";

test("rejects production migration when NODE_ENV is not production", () => {
  assert.throws(
    () =>
      assertSafeProductionMigration({
        NODE_ENV: "test",
        PRODUCTION_MIGRATION_AUTHORIZED: "true",
        DATABASE_URL: VALID_NEON_URL,
      }),
    (err) =>
      err instanceof ProductionMigrationSafetyError &&
      err.message.includes('NODE_ENV must be "production"')
  );
});

test("rejects production migration without explicit PRODUCTION_MIGRATION_AUTHORIZED=true", () => {
  assert.throws(
    () =>
      assertSafeProductionMigration({
        NODE_ENV: "production",
        DATABASE_URL: VALID_NEON_URL,
      }),
    (err) =>
      err instanceof ProductionMigrationSafetyError &&
      err.message.includes('PRODUCTION_MIGRATION_AUTHORIZED must be "true"')
  );
});

test("rejects production migration when DATABASE_URL is missing or malformed", () => {
  assert.throws(
    () =>
      assertSafeProductionMigration({
        NODE_ENV: "production",
        PRODUCTION_MIGRATION_AUTHORIZED: "true",
      }),
    ProductionMigrationSafetyError
  );

  assert.throws(
    () =>
      assertSafeProductionMigration({
        NODE_ENV: "production",
        PRODUCTION_MIGRATION_AUTHORIZED: "true",
        DATABASE_URL: "not-a-url",
      }),
    ProductionMigrationSafetyError
  );
});

test("rejects localhost and test/placeholder databases", () => {
  assert.throws(
    () =>
      assertSafeProductionMigration({
        NODE_ENV: "production",
        PRODUCTION_MIGRATION_AUTHORIZED: "true",
        DATABASE_URL:
          "postgresql://ci_test:ci_test_password@localhost:5432/research_explorer_test?sslmode=require",
      }),
    (err) =>
      err instanceof ProductionMigrationSafetyError &&
      err.message.includes('local host "localhost"')
  );

  assert.throws(
    () =>
      assertSafeProductionMigration({
        NODE_ENV: "production",
        PRODUCTION_MIGRATION_AUTHORIZED: "true",
        DATABASE_URL:
          "postgresql://user:pass@db.example.com:5432/research_explorer_test?sslmode=require",
      }),
    (err) =>
      err instanceof ProductionMigrationSafetyError &&
      err.message.includes("test/placeholder database")
  );
});

test("rejects DATABASE_URL matching TEST_DATABASE_URL or lacking SSL", () => {
  assert.throws(
    () =>
      assertSafeProductionMigration({
        NODE_ENV: "production",
        PRODUCTION_MIGRATION_AUTHORIZED: "true",
        DATABASE_URL:
          "postgresql://user:pass@db.example.com:5432/appdb?sslmode=require",
        TEST_DATABASE_URL:
          "postgresql://user:pass@db.example.com:5432/appdb?sslmode=require",
      }),
    (err) =>
      err instanceof ProductionMigrationSafetyError &&
      err.message.includes("must not match TEST_DATABASE_URL")
  );

  assert.throws(
    () =>
      assertSafeProductionMigration({
        NODE_ENV: "production",
        PRODUCTION_MIGRATION_AUTHORIZED: "true",
        DATABASE_URL: "postgresql://user:pass@db.example.com:5432/appdb",
      }),
    (err) =>
      err instanceof ProductionMigrationSafetyError &&
      err.message.includes("must enforce SSL")
  );
});

test("accepts valid Neon production URL with explicit authorization", () => {
  const target = assertSafeProductionMigration({
    NODE_ENV: "production",
    PRODUCTION_MIGRATION_AUTHORIZED: "true",
    DATABASE_URL: VALID_NEON_URL,
  });

  assert.deepEqual(target, {
    host: "ep-example-1234.us-east-2.aws.neon.tech",
    port: "5432",
    database: "neondb",
  });
});
