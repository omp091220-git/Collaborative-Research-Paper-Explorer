// System tests: role-based access control (FR-05) across UI and API.

import { test, expect, expectNoErrorBoundary } from "../support/fixtures.mjs";

const ADMIN_HEADING = "System-Administrator Monitoring Dashboard";
const ADMIN_API = "/api/admin/monitoring/overview";

test.describe("Role-based access control", () => {
  test("SYS-RBAC-001 Student is redirected away from the admin monitoring console", async ({ page, loginAs }) => {
    await loginAs("student");
    await page.goto("/admin/monitoring");
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: ADMIN_HEADING })).toHaveCount(0);
  });

  test("SYS-RBAC-002 Researcher is redirected away from the admin monitoring console", async ({ page, loginAs }) => {
    await loginAs("researcher");
    await page.goto("/admin/monitoring");
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: ADMIN_HEADING })).toHaveCount(0);
  });

  test("SYS-RBAC-003 System admin can open the admin monitoring console", async ({ page, loginAs, pageErrors }) => {
    await loginAs("systemadmin");
    await page.goto("/admin/monitoring");
    await expect(page).toHaveURL(/\/admin\/monitoring/);
    await expect(page.getByRole("heading", { level: 1, name: ADMIN_HEADING })).toBeVisible();
    await expectNoErrorBoundary(page);
    expect(pageErrors).toEqual([]);
  });

  test("SYS-RBAC-004 Admin monitoring API returns 403 for student and researcher, 200 for admin", async ({ page, loginAs }) => {
    for (const [role, expected] of [
      ["student", 403],
      ["researcher", 403],
      ["systemadmin", 200],
    ]) {
      await loginAs(role);
      expect((await page.request.get(ADMIN_API)).status(), `${role} → ${ADMIN_API}`).toBe(expected);
      await page.request.post("/api/auth/logout");
    }
  });

  test("SYS-RBAC-005 Protected API endpoints reject requests without a session", async ({ request }) => {
    for (const endpoint of ["/api/auth/me", "/api/notifications", "/api/papers/my", ADMIN_API]) {
      expect((await request.get(endpoint)).status(), endpoint).toBe(401);
    }
  });
});
