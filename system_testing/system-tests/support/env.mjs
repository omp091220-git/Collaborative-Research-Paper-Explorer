// System-test environment loader.
//
// Reads backend/.env (process environment variables take precedence, so CI can
// inject values), runs the existing backend test-database safety guard, and
// builds a sanitized environment for the backend under test.
//
// Nothing here ever prints connection strings or secrets.

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const paths = {
  systemTests: path.resolve(here, ".."),
  repoRoot: path.resolve(here, "..", ".."),
  backend: path.resolve(here, "..", "..", "backend"),
  frontend: path.resolve(here, "..", "..", "frontend"),
  runtime: path.resolve(here, "..", ".runtime"),
};

export const ports = {
  api: Number(process.env.SYSTEM_TEST_API_PORT) || 5057,
  web: Number(process.env.SYSTEM_TEST_WEB_PORT) || 5177,
};

export const urls = {
  api: `http://127.0.0.1:${ports.api}`,
  web: `http://127.0.0.1:${ports.web}`,
};

// Backend dependencies (pg, bcryptjs, dotenv, express) are resolved from
// backend/node_modules so system-tests does not duplicate them.
export const requireBackend = createRequire(
  path.join(paths.backend, "package.json"),
);

const FALLBACK_JWT_SECRET =
  "crp-system-test-only-jwt-secret-at-least-32-characters";

/** Raw configuration: backend/.env values overlaid by process.env. */
export function readSourceEnv() {
  const envFile = path.join(paths.backend, ".env");
  let fileVars = {};
  if (fs.existsSync(envFile)) {
    const dotenv = requireBackend("dotenv");
    fileVars = dotenv.parse(fs.readFileSync(envFile));
  }
  const merged = { ...fileVars };
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) merged[key] = value;
  }
  return merged;
}

/**
 * Validates the test database with the backend's own guard
 * (backend/src/test/safetyCheck.js). Throws TestDatabaseSafetyError when
 * TEST_DATABASE_URL is missing, equals DATABASE_URL, is not allow-listed in
 * TEST_DATABASE_ALLOWED_TARGETS, or NODE_ENV is production.
 */
export async function assertSafeSystemTestDatabase(source = readSourceEnv()) {
  const { assertSafeTestDatabase } = await import(
    pathToFileURL(path.join(paths.backend, "src", "test", "safetyCheck.js")).href
  );
  assertSafeTestDatabase(
    source.TEST_DATABASE_URL,
    source.DATABASE_URL,
    source.NODE_ENV,
    source.TEST_DATABASE_ALLOWED_TARGETS,
  );
  return source.TEST_DATABASE_URL;
}

/**
 * Environment for the backend under test. External side effects are disabled:
 *  - email goes to the console (never Gmail),
 *  - files are stored locally under system-tests/.runtime (never ImageKit/S3),
 *  - Google SSO and Gemini are switched off,
 *  - DATABASE_URL is replaced by TEST_DATABASE_URL.
 */
export function buildBackendEnv(source = readSourceEnv()) {
  const jwtSecret =
    source.JWT_SECRET && source.JWT_SECRET.length >= 32
      ? source.JWT_SECRET
      : FALLBACK_JWT_SECRET;

  return {
    NODE_ENV: "test",
    DATABASE_URL: source.TEST_DATABASE_URL,
    TEST_DATABASE_URL: source.TEST_DATABASE_URL,
    TEST_DATABASE_ALLOWED_TARGETS: source.TEST_DATABASE_ALLOWED_TARGETS,
    JWT_SECRET: jwtSecret,
    PORT: String(ports.api),
    BACKEND_URL: urls.api,
    FRONTEND_URL: urls.web,
    ALLOWED_EMAIL_DOMAINS: source.ALLOWED_EMAIL_DOMAINS || "example.edu",

    // Email: never send real mail during system tests.
    EMAIL_SERVICE_MODE: "console",
    GMAIL_CLIENT_ID: "",
    GMAIL_CLIENT_SECRET: "",
    GMAIL_REFRESH_TOKEN: "",
    GMAIL_SENDER_EMAIL: "",

    // Storage: local disk inside system-tests/.runtime only.
    STORAGE_PROVIDER: "local",
    UPLOADS_DIR: path.join(paths.runtime, "uploads"),
    IMAGEKIT_PUBLIC_KEY: "",
    IMAGEKIT_PRIVATE_KEY: "",
    IMAGEKIT_URL_ENDPOINT: "",

    // Third-party identity / AI: disabled.
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
    OIDC_CLIENT_ID: "",
    OIDC_CLIENT_SECRET: "",
    GEMINI_API_KEY: "",
    REDIS_URL: "",

    // Test helpers and limits suited to a single sequential browser run.
    // The limiters are in-memory and keyed by client IP, and every test signs
    // in from 127.0.0.1 (multi-user tests sign in several users), so the
    // production defaults (5 per 15 min) would turn later tests into 429s.
    EXPOSE_DEV_RESET_TOKEN: "true",
    LOGIN_RATE_LIMIT_MAX_ATTEMPTS: source.SYSTEM_TEST_LOGIN_RATE_LIMIT || "1000",
    FORGOT_PASSWORD_RATE_LIMIT_MAX_ATTEMPTS: "100",
    RESET_PASSWORD_RATE_LIMIT_MAX_ATTEMPTS: "100",
    RESEND_VERIFICATION_RATE_LIMIT_MAX_ATTEMPTS: "100",
  };
}

const DATABASE_KEYS = [
  "DATABASE_URL",
  "TEST_DATABASE_URL",
  "TEST_DATABASE_ALLOWED_TARGETS",
];

/**
 * The backend env WITHOUT any database variables. playwright.config.js passes
 * only this to the API web server; start-backend.mjs adds the database
 * variables itself, after the safety guard has passed. (Passing
 * DATABASE_URL=TEST_DATABASE_URL from the config would make the guard see
 * identical URLs and refuse to start.)
 */
export function buildServiceEnv(source = readSourceEnv()) {
  const env = buildBackendEnv(source);
  for (const key of DATABASE_KEYS) delete env[key];
  return env;
}

/** pg SSL settings matching backend/src/config/database.js. */
export function sslOptionsFor(connectionString) {
  const needsSsl =
    connectionString.includes("sslmode=require") ||
    connectionString.includes("neon.tech");
  return needsSsl ? { ssl: { rejectUnauthorized: false } } : {};
}
