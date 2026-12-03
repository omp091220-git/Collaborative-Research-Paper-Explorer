import { defineConfig, devices } from "@playwright/test";
import { buildServiceEnv, paths, ports, readSourceEnv, urls } from "./support/env.mjs";

// Service settings only (email/storage/SSO/AI off, local URLs). No database
// variables are passed: start-backend.mjs runs the safety guard and sets
// DATABASE_URL to TEST_DATABASE_URL itself.
const backendEnv = buildServiceEnv(readSourceEnv());
const frontendDist = "../system-tests/.runtime/frontend-dist";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1, // one shared test database and in-memory rate limiter
  timeout: 45_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  globalSetup: "./support/global-setup.mjs",
  globalTeardown: "./support/global-teardown.mjs",
  outputDir: "./reports/test-results",
  reporter: [
    ["list"],
    ["html", { outputFolder: "./reports/html", open: "never" }],
    ["json", { outputFile: "./reports/results.json" }],
    ["./reporters/excel-reporter.mjs", { outputDir: "./reports/excel" }],
  ],
  use: {
    baseURL: urls.web,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : {},
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: [
    {
      name: "api",
      command: "node support/start-backend.mjs",
      cwd: paths.systemTests,
      url: `${urls.api}/health`,
      env: backendEnv,
      reuseExistingServer: false,
      timeout: 60_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    },
    {
      name: "web",
      command:
        `npm run build -- --outDir ${frontendDist} --emptyOutDir && ` +
        `npm run preview -- --outDir ${frontendDist} --host 127.0.0.1 --port ${ports.web} --strictPort`,
      cwd: paths.frontend,
      url: urls.web,
      env: { API_PROXY_TARGET: urls.api },
      reuseExistingServer: false,
      timeout: 180_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    },
  ],
});
