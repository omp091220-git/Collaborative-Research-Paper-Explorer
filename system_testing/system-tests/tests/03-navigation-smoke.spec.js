// System tests: cross-module smoke. Each main page must render its own heading
// for a logged-in researcher, with no redirect to login, no error-boundary
// fallback, no uncaught browser error and no /api response >= 500.

import { test, expect, expectNoErrorBoundary } from "../support/fixtures.mjs";

// [id, route, page name, expected level-1 heading]
const protectedPages = [
  ["SYS-NAV-001", "/dashboard", "Dashboard", /System Test RESEARCHER/],
  ["SYS-NAV-002", "/explore", "Explore papers", "ScholarSphere Research Explorer"],
  ["SYS-NAV-003", "/my-papers", "My papers", "My Papers"],
  ["SYS-NAV-004", "/library", "Library", "My Research Library"],
  ["SYS-NAV-005", "/collections", "Collections", "Research Collections"],
  ["SYS-NAV-006", "/collaborations", "Collaborations", "Collaborations & Invitations"],
  ["SYS-NAV-007", "/discussions", "Discussions", "Discussions & Peer Feedback"],
  ["SYS-NAV-009", "/posts", "My & shared posts", "My & shared posts"],
  ["SYS-NAV-010", "/researchers", "Researcher search", "Researcher Search"],
  ["SYS-NAV-011", "/taxonomy", "Topic taxonomy", "Hierarchical Topic Taxonomy"],
  ["SYS-NAV-012", "/profile", "Profile", "Scholar Profile"],
  ["SYS-NAV-013", "/settings", "Settings", "Settings & Preferences"],
];

const expectHealthyPage = async (page, heading, pageErrors, apiFailures) => {
  await expect(page.getByRole("heading", { level: 1, name: heading }).first()).toBeVisible();
  await expectNoErrorBoundary(page);
  expect(pageErrors, "uncaught browser errors").toEqual([]);
  expect(apiFailures, "API responses with status >= 500").toEqual([]);
};

test.describe("Authenticated navigation smoke", () => {
  for (const [id, route, name, heading] of protectedPages) {
    test(`${id} ${name} page (${route}) loads for a researcher`, async ({ page, loginAs, pageErrors, apiFailures }) => {
      await loginAs("researcher");
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(`${route}$`));
      await expectHealthyPage(page, heading, pageErrors, apiFailures);
    });
  }

  test("SYS-NAV-008 Public feed (/feed) loads without logging in", async ({ page, pageErrors, apiFailures }) => {
    await page.goto("/feed");
    await expect(page).toHaveURL(/\/feed$/);
    await expectHealthyPage(page, "Public feed", pageErrors, apiFailures);
  });

  test("SYS-NAV-014 Unknown route shows the not-found page to a logged-in user", async ({ page, loginAs }) => {
    await loginAs("researcher");
    await page.goto("/this-route-does-not-exist");
    await expect(page.getByText("404 — Page Not Found")).toBeVisible();
  });
});
