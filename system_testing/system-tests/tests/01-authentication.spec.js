// System tests: authentication & account lifecycle (FR-01 – FR-04).
// Test titles start with the test-case ID from test-cases/test-cases.json;
// the Excel reporter uses that ID to map results to the workbook.

import {
  test,
  expect,
  fieldByLabel,
  sessionToken,
} from "../support/fixtures.mjs";
import {
  countVerificationTokens,
  expireUnusedResetTokens,
  findUserByEmail,
} from "../support/db.mjs";

// Login form (labels from frontend/src/pages/Login.jsx).
const emailField = (page) => fieldByLabel(page, "Institutional / Account Email");
const passwordField = (page) => fieldByLabel(page, "Password");
const submit = (page) => page.locator('form button[type="submit"]');

// Registration form (labels from frontend/src/pages/Register.jsx; default role STUDENT).
const fillRegistration = async (page, { email, password, confirm, fullName }) => {
  await fieldByLabel(page, "Full Name").fill(fullName);
  await fieldByLabel(page, "Email Address").fill(email);
  await fieldByLabel(page, "Affiliation / Academic Institution").fill("CRP System Test University");
  await fieldByLabel(page, "Password").fill(password);
  await fieldByLabel(page, "Confirm Password").fill(confirm);
};

test.describe("Authentication", () => {
  test("SYS-AUTH-001 Login page renders email, password and submit controls", async ({ page }) => {
    await page.goto("/login");
    await expect(emailField(page)).toBeVisible();
    await expect(passwordField(page)).toBeVisible();
    await expect(passwordField(page)).toHaveAttribute("type", "password");
    await expect(submit(page)).toBeEnabled();
  });

  test("SYS-AUTH-002 Login with a wrong password is rejected with an error message", async ({ page, context, runState }) => {
    await page.goto("/login");
    await emailField(page).fill(runState.users.student.email);
    await passwordField(page).fill("Wrong-Password#123");
    const responsePromise = page.waitForResponse((r) => r.url().endsWith("/api/auth/login"));
    await submit(page).click();

    expect((await responsePromise).status()).toBe(401);
    await expect(
      page.getByRole("alert").filter({ hasText: /invalid email or password/i }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    expect(await sessionToken(context), "no session cookie after a failed login").toBeUndefined();
  });

  test("SYS-AUTH-003 Verified student logs in through the UI and reaches the dashboard", async ({ page, context, loginViaUi, runState, pageErrors }) => {
    await loginViaUi("student");
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(
      page.getByRole("heading", { level: 1, name: runState.users.student.fullName }),
    ).toBeVisible();
    expect(await sessionToken(context), "session cookie is set").toBeTruthy();
    expect(pageErrors).toEqual([]);
  });

  test("SYS-AUTH-004 Registration creates an unverified account that cannot log in yet", async ({ page, uniqueEmail, db }) => {
    const email = uniqueEmail("reg");
    const password = "Sys-Test#2026pass";

    await page.goto("/register");
    await fillRegistration(page, {
      fullName: "System Test Registrant",
      email,
      password,
      confirm: password,
    });
    await submit(page).click();

    await expect(page.getByRole("heading", { name: "Verify Your Email" })).toBeVisible();
    await expect(page.getByText(email, { exact: true })).toBeVisible();

    const user = await findUserByEmail(db, email);
    expect(user, "user row created").not.toBeNull();
    expect(user.role).toBe("STUDENT");
    expect(user.email_verified).toBe(false);
    expect(await countVerificationTokens(db, user.id)).toBeGreaterThan(0);

    await page.goto("/login");
    await emailField(page).fill(email);
    await passwordField(page).fill(password);
    const responsePromise = page.waitForResponse((r) => r.url().endsWith("/api/auth/login"));
    await submit(page).click();
    expect((await responsePromise).status()).toBe(403);
    await expect(page.getByText(/not verified|verify your email/i).first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("SYS-AUTH-005 Registration rejects mismatched password confirmation", async ({ page, uniqueEmail, db }) => {
    const email = uniqueEmail("mismatch");
    let registerCalls = 0;
    page.on("request", (r) => {
      if (r.url().endsWith("/api/auth/register")) registerCalls += 1;
    });

    await page.goto("/register");
    await fillRegistration(page, {
      fullName: "System Test Mismatch",
      email,
      password: "Sys-Test#2026pass",
      confirm: "Different#2026pass",
    });
    await submit(page).click();

    // Submit-time validation message (distinct from the live "…do not match yet" hint).
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Verify Your Email" })).toHaveCount(0);
    await expect(page).toHaveURL(/\/register/);
    expect(registerCalls, "no registration request sent").toBe(0);
    expect(await findUserByEmail(db, email), "no account created").toBeNull();
  });

  test("SYS-AUTH-006 Unauthenticated access to a protected page redirects to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
    await expect(emailField(page)).toBeVisible();
  });

  test("SYS-AUTH-007 Sign Out from the user menu ends the session on the server", async ({ page, context, loginAs, playwright, baseURL }) => {
    await loginAs("student");
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard/);
    const oldToken = await sessionToken(context);
    expect(oldToken).toBeTruthy();

    await page.getByRole("button", { name: "User profile menu" }).click();
    await page.getByRole("menuitem", { name: "Sign Out" }).click();

    await expect(page).not.toHaveURL(/\/dashboard/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    // Replaying the old token must fail: the server revoked the session.
    const replay = await playwright.request.newContext({ baseURL });
    try {
      const response = await replay.get("/api/auth/me", {
        headers: { Authorization: `Bearer ${oldToken}` },
      });
      expect(response.status()).toBe(401);
    } finally {
      await replay.dispose();
    }
  });

  test("SYS-AUTH-008 Password reset link is single-use and expires after 15 minutes", async ({
    page, newUser, actorFor, runState, db, playwright, baseURL,
  }) => {
    const user = await newUser("STUDENT", "reset");
    const newPassword = "Sys-Reset#2026NewPw";
    const login = (api, password) =>
      api.post("/api/auth/login", { data: { email: user.email, password } });
    const forgot = (api, email = user.email) => api.post("/api/auth/forgot-password", { data: { email } });
    const reset = (api, token, password = newPassword) =>
      api.post("/api/auth/reset-password", { data: { token, password } });
    // Reset tokens are credentials: keep them in variables only, never in messages or logs.
    const issueToken = async () => {
      const response = await forgot(page.request);
      expect(response.status()).toBe(200);
      const { devResetToken } = await response.json();
      expect(devResetToken, "EXPOSE_DEV_RESET_TOKEN is on in the test environment").toBeTruthy();
      return devResetToken;
    };

    // A signed-in session that existed before the reset (must stop working afterwards).
    const before = await actorFor(user);
    const oldToken = await sessionToken(before.context);
    expect(oldToken).toBeTruthy();

    // 1. Request the link through the UI.
    await page.goto("/forgot-password");
    await fieldByLabel(page, "Account Email Address").fill(user.email);
    const forgotResponse = page.waitForResponse((r) => r.url().endsWith("/api/auth/forgot-password"));
    await submit(page).click();
    const forgotBody = await (await forgotResponse).json();
    await expect(page.getByRole("heading", { name: "Check Your Inbox" })).toBeVisible();
    const firstToken = forgotBody.devResetToken;
    expect(firstToken).toBeTruthy();

    // An unregistered email gets the same generic answer and no token (no account enumeration).
    const unknown = await forgot(page.request, `crp-systest-${runState.runId}-nobody@example.edu`);
    expect(unknown.status()).toBe(200);
    expect((await unknown.json()).devResetToken).toBeUndefined();

    // 2. Set a new password through the reset page.
    await page.goto(`/reset-password?token=${encodeURIComponent(firstToken)}`);
    await fieldByLabel(page, "New Password").fill(newPassword);
    await fieldByLabel(page, "Confirm New Password").fill(newPassword);
    const resetResponse = page.waitForResponse((r) => r.url().endsWith("/api/auth/reset-password"));
    await submit(page).click();
    expect((await resetResponse).status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Password Reset Complete!" })).toBeVisible();

    // 3. The new password works, the old one does not, and the old session is revoked.
    expect((await login(page.request, newPassword)).status()).toBe(200);
    expect((await login(page.request, runState.password)).status()).toBe(401);
    const replay = await playwright.request.newContext({ baseURL });
    try {
      const me = await replay.get("/api/auth/me", { headers: { Authorization: `Bearer ${oldToken}` } });
      expect(me.status(), "session from before the reset is revoked").toBe(401);
    } finally {
      await replay.dispose();
    }

    // 4. Single use: the same link cannot be used again, even with another valid password.
    const reuse = await reset(page.request, firstToken, "Sys-Reset#2026Other1");
    expect(reuse.status()).toBe(400);
    expect((await reuse.json()).error).toMatch(/already been used/i);
    expect((await login(page.request, newPassword)).status(), "password unchanged by the reuse").toBe(200);

    // 5. Requesting a newer link invalidates the older unused one.
    const superseded = await issueToken();
    const current = await issueToken();
    const stale = await reset(page.request, superseded, "Sys-Reset#2026Other2");
    expect(stale.status()).toBe(400);

    // 6. Expiry: the 15-minute window is enforced. The test moves this user's
    //    unused token back by an hour instead of waiting.
    expect(await expireUnusedResetTokens(db, { runId: runState.runId, userId: user.id })).toBe(1);
    const expired = await reset(page.request, current, "Sys-Reset#2026Other3");
    expect(expired.status()).toBe(400);
    expect((await expired.json()).error).toMatch(/expired/i);
    expect((await login(page.request, newPassword)).status(), "password unchanged by the expired link").toBe(200);
  });
});
