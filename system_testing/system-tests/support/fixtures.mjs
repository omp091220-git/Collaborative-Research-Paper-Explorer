// Shared Playwright fixtures for system tests.
//
//  runState        – seeded users and run id written by global-setup
//  loginAs         – signs in through the real POST /api/auth/login (fast path)
//  loginViaUi      – signs in through the real login form
//  uniqueEmail     – marked email for users a test creates (removed at teardown)
//  pageErrors      – uncaught browser exceptions collected during the test
//  apiFailures     – /api responses with status >= 500 collected during the test
//  db              – guarded pool for verifying database side effects
//  newUser         – creates an extra verified, marked user for this run
//  actorFor        – a separate signed-in browser context (+ API client) per
//                    user, for tests that need two or more people at once
//  (auto) browser requests to any non-local host are blocked, so the browser
//  cannot reach Google Fonts, avatars or any other real service.

import crypto from "node:crypto";
import fs from "node:fs";
import { test as base, expect } from "@playwright/test";
import { RUN_STATE_FILE } from "./global-setup.mjs";
import { createMarkedUser, markedEmail, openTestPool } from "./db.mjs";

const readRunState = () => JSON.parse(fs.readFileSync(RUN_STATE_FILE, "utf8"));

/**
 * Form field by its exact <label> text.
 *
 * AuthInput renders required fields as `<label>Password<span aria-hidden>*</span></label>`.
 * Playwright's getByLabel matches the label's full text ("Password*"), so
 * { exact: true } finds nothing, while a substring match also hits
 * "Confirm Password" and the "Show password" button (aria-label). An anchored
 * pattern that allows only the optional required-marker asterisk selects
 * exactly the one intended input.
 */
export function fieldByLabel(page, labelText) {
  const escaped = labelText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return page.getByLabel(new RegExp(`^${escaped}\\*?$`));
}
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const isExternal = (url) =>
  (url.protocol === "http:" || url.protocol === "https:") && !LOCAL_HOSTS.has(url.hostname);

export const test = base.extend({
  blockExternalRequests: [
    async ({ context }, use) => {
      await context.route(isExternal, (route) => route.abort("blockedbyclient"));
      await use();
    },
    { auto: true },
  ],

  db: [
    async ({}, use) => {
      const pool = await openTestPool();
      await use(pool);
      await pool.end();
    },
    { scope: "worker" },
  ],

  runState: async ({}, use) => {
    await use(readRunState());
  },

  loginAs: async ({ page, runState }, use) => {
    await use(async (userKey) => {
      const user = runState.users[userKey];
      if (!user) throw new Error(`Unknown seeded user "${userKey}"`);
      const response = await page.request.post("/api/auth/login", {
        data: { email: user.email, password: runState.password },
      });
      expect(response.status(), `API login for ${userKey}`).toBe(200);
      return user;
    });
  },

  loginViaUi: async ({ page, runState }, use) => {
    await use(async (userKey) => {
      const user = runState.users[userKey];
      await page.goto("/login");
      await fieldByLabel(page, "Institutional / Account Email").fill(user.email);
      await fieldByLabel(page, "Password").fill(runState.password);
      await page.locator('form button[type="submit"]').click();
      return user;
    });
  },

  uniqueEmail: async ({ runState }, use) => {
    let counter = 0;
    await use((label = "user") =>
      markedEmail(runState.runId, `${label}${++counter}${Date.now() % 100000}`),
    );
  },

  newUser: async ({ db, runState }, use) => {
    await use(async (role = "RESEARCHER", label = "user") =>
      createMarkedUser(db, {
        runId: runState.runId,
        label: `${label.toLowerCase().replace(/[^a-z0-9]/g, "")}${crypto.randomBytes(3).toString("hex")}`,
        role,
        password: runState.password,
      }),
    );
  },

  actorFor: async (
    { browser, baseURL, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor, runState },
    use,
  ) => {
    const contexts = [];
    await use(async (userOrKey) => {
      const user = typeof userOrKey === "string" ? runState.users[userOrKey] : userOrKey;
      if (!user) throw new Error(`Unknown user "${userOrKey}"`);
      // Same device emulation as the current project, so mobile runs stay mobile.
      const context = await browser.newContext({
        baseURL, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor,
      });
      contexts.push(context);
      await context.route(isExternal, (route) => route.abort("blockedbyclient"));
      const response = await context.request.post("/api/auth/login", {
        data: { email: user.email, password: runState.password },
      });
      expect(response.status(), `API login for ${user.email}`).toBe(200);
      const page = await context.newPage();
      return { user, context, page, api: context.request };
    });
    for (const context of contexts) await context.close();
  },

  pageErrors: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await use(errors);
  },

  apiFailures: async ({ page }, use) => {
    const failures = [];
    page.on("response", (response) => {
      if (response.url().includes("/api/") && response.status() >= 500) {
        failures.push(`${response.status()} ${new URL(response.url()).pathname}`);
      }
    });
    await use(failures);
  },
});

/** Fails if any ErrorBoundary fallback (full or compact) is on the page. */
export async function expectNoErrorBoundary(page) {
  await expect(page.getByRole("button", { name: /Retry Component|Reload Page/ })).toHaveCount(0);
  await expect(page.getByText("Something went wrong in this section")).toHaveCount(0);
}

/** Current session cookie value, or undefined. */
export async function sessionToken(context) {
  return (await context.cookies()).find((cookie) => cookie.name === "token")?.value;
}

export { expect };
