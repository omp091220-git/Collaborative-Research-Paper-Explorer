// System tests: private-post permissions (SRS FR-30).
// Test titles start with the test-case ID from test-cases/test-cases.json.

import { test, expect } from "../support/fixtures.mjs";
import { createPrivatePost, uniqueTitle } from "../support/data.mjs";

const status = (page, text) => page.getByRole("status").filter({ hasText: text });

test.describe("Private posts", () => {
  test("SYS-PST-003 Private post is visible only to granted users; read-only cannot edit; revoked access is removed", async ({ actorFor, newUser, runState, playwright, baseURL }) => {
    const [reader, writer, outsider] = await Promise.all([
      newUser("STUDENT", "reader"),
      newUser("RESEARCHER", "writer"),
      newUser("STUDENT", "outsider"),
    ]);
    const owner = await actorFor("researcher");
    const readerActor = await actorFor(reader);
    const writerActor = await actorFor(writer);
    const outsiderActor = await actorFor(outsider);

    const title = uniqueTitle(runState.runId, "PrivatePost");
    const original = "Original private content written by the owner.";
    const post = await createPrivatePost(owner.api, { title, content: original });
    expect(post.visibility).toBe("PRIVATE");

    // Before any grant nobody else can see it (guessed id, workspace and public endpoints).
    for (const actor of [readerActor, outsiderActor]) {
      expect((await actor.api.get(`/api/posts/workspace/${post.id}`)).status()).toBe(404);
      const direct = await actor.api.get(`/api/posts/${post.id}`);
      expect(direct.status()).toBe(403);
      expect(JSON.stringify(await direct.json())).not.toContain(title);
    }

    // 1. Owner grants READ to the reader and WRITE to the writer through the UI.
    await owner.page.goto(`/posts/${post.id}`);
    await expect(owner.page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await owner.page.getByRole("button", { name: "Manage access" }).click();
    const grantForm = owner.page.getByRole("form", { name: "Grant post access" });
    for (const [user, permission, label] of [
      [reader, "READ", "Read only"],
      [writer, "WRITE", "Read and write"],
    ]) {
      await grantForm.getByLabel("Registered user's email").fill(user.email);
      await grantForm.getByLabel("Permission").selectOption(permission);
      await grantForm.getByRole("button", { name: "Save access" }).click();
      await expect(status(owner.page, "Access saved.")).toBeVisible();
      const row = owner.page.getByRole("listitem").filter({ hasText: user.email });
      await expect(row).toContainText(label);
    }

    // 2. Reader sees the post, is told it is read-only, and the server refuses edits.
    await readerActor.page.goto(`/posts/${post.id}`);
    await expect(readerActor.page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(readerActor.page.getByText(original)).toBeVisible();
    await expect(readerActor.page.getByText(/Read-only access/)).toBeVisible();
    await expect(readerActor.page.getByRole("button", { name: "Edit post" })).toHaveCount(0);
    await expect(readerActor.page.getByRole("button", { name: "Manage access" })).toHaveCount(0);

    const readerEdit = await readerActor.api.patch(`/api/posts/workspace/${post.id}`, {
      data: { title, content: "Tampered by a read-only user." },
    });
    expect(readerEdit.status()).toBe(403);
    expect((await readerEdit.json()).error).toMatch(/read-only/i);
    // Also not through the generic post endpoint, nor by managing permissions or deleting.
    expect((await readerActor.api.patch(`/api/posts/${post.id}`, { data: { title, content: "Tampered content here." } })).status()).toBeGreaterThanOrEqual(403);
    expect((await readerActor.api.put(`/api/posts/${post.id}/permissions`, {
      data: { email: outsider.email, permission_level: "READ" },
    })).status()).toBe(403);
    expect((await readerActor.api.delete(`/api/posts/${post.id}`)).status()).toBeGreaterThanOrEqual(403);

    // 3. Writer edits content through the UI; owner sees the change; visibility stays owner-only.
    const edited = "Edited by the writer through the UI.";
    await writerActor.page.goto(`/posts/${post.id}`);
    await writerActor.page.getByRole("button", { name: "Edit post" }).click();
    await writerActor.page.getByLabel("Post content").fill(edited);
    await writerActor.page.getByRole("button", { name: "Save changes" }).click();
    await expect(status(writerActor.page, "Post saved.")).toBeVisible();
    await expect(writerActor.page.getByText(edited)).toBeVisible();

    const ownerView = await owner.api.get(`/api/posts/workspace/${post.id}`);
    expect((await ownerView.json()).post.content).toBe(edited);

    const visibilityChange = await writerActor.api.patch(`/api/posts/workspace/${post.id}`, {
      data: { visibility: "PUBLIC" },
    });
    expect(visibilityChange.status()).toBe(400);
    expect((await owner.api.get(`/api/posts/workspace/${post.id}`).then((r) => r.json())).post.visibility).toBe("PRIVATE");
    expect((await writerActor.api.put(`/api/posts/${post.id}/permissions`, {
      data: { email: outsider.email, permission_level: "READ" },
    })).status()).toBe(403);

    // 4. Outsider is denied everywhere: UI, API, and the share link.
    await outsiderActor.page.goto(`/posts/${post.id}`);
    await expect(outsiderActor.page.getByRole("heading", { name: "Post unavailable" })).toBeVisible();
    await expect(outsiderActor.page.getByText(title)).toHaveCount(0);
    const shareResponse = await owner.api.get(`/api/posts/${post.id}/share`);
    expect(shareResponse.status()).toBe(200);
    const { share_token: token } = await shareResponse.json();
    const shared = await outsiderActor.api.get(`/api/posts/share/${token}`);
    expect(shared.status()).toBe(403);
    expect(JSON.stringify(await shared.json())).not.toContain(title);
    // Signed-out visitor with the same link: no content either.
    const anonymousApi = await playwright.request.newContext({ baseURL });
    try {
      const anonymous = await anonymousApi.get(`/api/posts/share/${token}`);
      expect(anonymous.status()).toBe(403);
      expect(JSON.stringify(await anonymous.json())).not.toContain(title);
      expect((await anonymousApi.get(`/api/posts/${post.id}`)).status()).toBe(401);
    } finally {
      await anonymousApi.dispose();
    }
    expect((await outsiderActor.api.get(`/api/posts/${post.id}/comments`)).status()).not.toBe(200);

    // 5. Owner revokes the reader's access in the UI; the reader loses access immediately.
    await owner.page.reload();
    await owner.page.getByRole("button", { name: "Manage access" }).click();
    await owner.page.getByRole("button", { name: `Remove access for ${reader.email}` }).click();
    await expect(status(owner.page, "Access removed.")).toBeVisible();
    await expect(owner.page.getByRole("listitem").filter({ hasText: reader.email })).toHaveCount(0);

    expect((await readerActor.api.get(`/api/posts/workspace/${post.id}`)).status()).toBe(404);
    expect((await readerActor.api.get(`/api/posts/${post.id}`)).status()).toBe(403);
    await readerActor.page.reload();
    await expect(readerActor.page.getByRole("heading", { name: "Post unavailable" })).toBeVisible();

    // The writer, whose grant was not revoked, is unaffected.
    expect((await writerActor.api.get(`/api/posts/workspace/${post.id}`)).status()).toBe(200);
  });
});
