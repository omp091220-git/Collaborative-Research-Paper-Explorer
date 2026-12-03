// Starts the real backend Express app against the guarded test database.
// Launched by Playwright's webServer; not part of the production application.
//
// Unlike scripts/fr26-browser-server.mjs, this harness:
//  - accepts a remote (e.g. Neon) test database, gated by the backend safety guard,
//  - exposes no fixture/token endpoints: tests log in through the real auth API.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  assertSafeSystemTestDatabase,
  buildBackendEnv,
  paths,
  ports,
  readSourceEnv,
} from "./env.mjs";

const source = readSourceEnv();
try {
  await assertSafeSystemTestDatabase(source);
} catch (error) {
  if (source.DATABASE_URL && source.DATABASE_URL === source.TEST_DATABASE_URL) {
    console.error(
      "[system-tests] DATABASE_URL in this shell equals TEST_DATABASE_URL. " +
        "Remove that override from the terminal (system-tests switches databases itself).",
    );
  }
  throw error;
}
const testDatabaseUrl = source.TEST_DATABASE_URL;
Object.assign(process.env, buildBackendEnv(source));
if (process.env.DATABASE_URL !== testDatabaseUrl || process.env.NODE_ENV !== "test") {
  throw new Error("[system-tests] backend environment was not switched to the test database.");
}
fs.mkdirSync(process.env.UPLOADS_DIR, { recursive: true });

const backendModule = (relative) =>
  pathToFileURL(path.join(paths.backend, "src", relative)).href;

const { default: app } = await import(backendModule("app.js"));
const { default: pool, connectDatabase } = await import(
  backendModule("config/database.js")
);

await connectDatabase();

// Background workers (PDF extraction, AI summaries) are off by default so runs
// are deterministic. Set SYSTEM_TEST_START_WORKERS=1 to exercise them.
const workers = [];
if (process.env.SYSTEM_TEST_START_WORKERS === "1") {
  const { createSupervisor } = await import(
    backendModule("workers/extractionSupervisor.js")
  );
  const { createSummaryWorker } = await import(
    backendModule("workers/summaryWorker.js")
  );
  workers.push(createSupervisor(), createSummaryWorker());
  for (const worker of workers) worker.start();
}

const server = app.listen(ports.api, "127.0.0.1", () => {
  console.log(`[system-tests] backend ready on 127.0.0.1:${ports.api}`);
});

let closing = false;
const shutdown = async () => {
  if (closing) return;
  closing = true;
  try {
    await new Promise((resolve) => server.close(resolve));
    await Promise.allSettled(workers.map((worker) => worker.stop()));
    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error("[system-tests] backend shutdown error:", error.message);
    process.exit(1);
  }
};
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
