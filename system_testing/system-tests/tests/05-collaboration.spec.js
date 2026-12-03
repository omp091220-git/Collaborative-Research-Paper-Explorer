// System tests: paper collaborator permission tiers (SRS FR-18: View, Comment, Edit).
// Test titles start with the test-case ID from test-cases/test-cases.json.

import { test, expect } from "../support/fixtures.mjs";
import { findCollaborator } from "../support/db.mjs";
import { uniqueTitle, uploadPaper } from "../support/data.mjs";

const invite = (api, paperId, email, role) =>
  api.post(`/api/papers/${paperId}/collaborators/invite`, { data: { email, role } });

test.describe("Collaboration", () => {
  test("SYS-COL-001 Invite collaborators at View, Comment and Edit levels; each level gets exactly its access", async ({
    actorFor, newUser, runState, db,
  }) => {
    const [viewer, commenter, editor, outsider] = await Promise.all([
      newUser("RESEARCHER", "viewer"),
      newUser("RESEARCHER", "commenter"),
      newUser("RESEARCHER", "editor"),
      newUser("RESEARCHER", "outsider"),
    ]);
    const student = await newUser("STUDENT", "invitedstudent");

    const owner = await actorFor("researcher");
    const actors = {
      viewer: await actorFor(viewer),
      commenter: await actorFor(commenter),
      editor: await actorFor(editor),
      student: await actorFor(student),
      outsider: await actorFor(outsider),
    };

    const title = uniqueTitle(runState.runId, "Collab");
    const paper = await uploadPaper(owner.api, { title, visibility: "PRIVATE" });
    const paperPath = `/api/papers/${paper.id}`;

    // Before an invitation nobody has access to the private paper.
    for (const actor of Object.values(actors)) {
      expect((await actor.api.get(paperPath)).status()).toBe(403);
    }

    // 1. Owner invites each person at a different level (View / Comment / Edit).
    const invitations = {};
    for (const [key, user, role] of [
      ["viewer", viewer, "VIEW"],
      ["commenter", commenter, "COMMENT"],
      ["editor", editor, "EDIT"],
      ["student", student, "EDIT"], // a student is capped at read-only whatever the invitation says
    ]) {
      const response = await invite(owner.api, paper.id, user.email, role);
      expect(response.status(), `invite ${key} as ${role}`).toBe(201);
      invitations[key] = (await response.json()).invitation;
    }

    // An invitation alone grants nothing.
    expect((await actors.viewer.api.get(paperPath)).status()).toBe(403);
    expect(await findCollaborator(db, paper.id, viewer.id)).toBeNull();

    // Invalid and duplicate invitations are refused; non-owners cannot invite.
    expect((await invite(owner.api, paper.id, outsider.email, "SUPERUSER")).status()).toBe(400);
    expect((await invite(owner.api, paper.id, viewer.email, "VIEW")).status()).toBe(409);
    expect((await invite(owner.api, paper.id, "not-an-email", "VIEW")).status()).toBe(400);
    expect((await invite(actors.outsider.api, paper.id, outsider.email, "VIEW")).status()).toBe(403);

    // An invitation can only be accepted by the invited address.
    expect(
      (await actors.outsider.api.post(`/api/invitations/${invitations.viewer.id}/accept`)).status(),
    ).toBe(403);

    // 2. Each invitee accepts through the Collaborations page.
    for (const key of ["viewer", "commenter", "editor", "student"]) {
      const { page } = actors[key];
      await page.goto("/collaborations");
      const card = page.locator("div.p-5").filter({ hasText: title });
      await expect(card).toContainText("Invited by");
      await card.getByRole("button", { name: "Accept Invitation" }).click();
      await expect(page.getByText("No pending invitations")).toBeVisible();
    }

    expect((await findCollaborator(db, paper.id, viewer.id)).status).toBe("ACTIVE");
    expect((await findCollaborator(db, paper.id, editor.id)).permission).toBe("EDIT");
    // The outsider was never invited and still has nothing.
    expect((await actors.outsider.api.get(paperPath)).status()).toBe(403);

    // 3. The paper opens for every accepted invitee.
    for (const key of ["viewer", "commenter", "editor", "student"]) {
      const response = await actors[key].api.get(paperPath);
      expect(response.status(), `${key} can read the paper`).toBe(200);
      expect((await response.json()).paper.title).toBe(title);
    }
    await actors.viewer.page.goto(`/papers/${paper.id}`);
    await expect(actors.viewer.page.getByRole("heading", { level: 1, name: title })).toBeVisible();

    // 4. What each level may do.
    const discussion = (api) =>
      api.post(`${paperPath}/discussions`, { data: { title: "System test thread", content: "Level check." } });
    const annotation = (api) =>
      api.post("/api/annotations", { data: { paper_id: paper.id, page_number: 1, content: "Level check." } });
    const tagSync = (api) => api.put(`/api/paper-tags/paper/${paper.id}`, { data: { tag_ids: [] } });

    // VIEW: read only.
    expect((await actors.viewer.api.get(`${paperPath}/discussions`)).status()).toBe(200);
    expect((await discussion(actors.viewer.api)).status()).toBe(403);
    expect((await annotation(actors.viewer.api)).status()).toBe(403);
    expect((await tagSync(actors.viewer.api)).status()).toBe(403);
    expect((await actors.viewer.api.get(`${paperPath}/collaborators`)).status()).toBe(200);

    // COMMENT: can discuss and annotate, cannot edit.
    expect((await discussion(actors.commenter.api)).status()).toBe(201);
    expect((await annotation(actors.commenter.api)).status()).toBe(201);
    expect((await tagSync(actors.commenter.api)).status()).toBe(403);

    // EDIT: everything above, plus tag changes.
    expect((await discussion(actors.editor.api)).status()).toBe(201);
    expect((await annotation(actors.editor.api)).status()).toBe(201);
    expect((await tagSync(actors.editor.api)).status()).toBe(200);

    // No collaborator level lets anyone but the owner manage the paper or its collaborators.
    for (const key of ["viewer", "commenter", "editor"]) {
      const api = actors[key].api;
      expect((await invite(api, paper.id, outsider.email, "VIEW")).status(), `${key} cannot invite`).toBe(403);
      expect(
        (await api.patch(`${paperPath}/visibility`, { data: { visibility: "PUBLIC" } })).status(),
        `${key} cannot change visibility`,
      ).toBe(403);
      expect((await api.delete(paperPath)).status(), `${key} cannot delete the paper`).toBe(403);
    }

    // Students stay read-only even when invited with EDIT (SRS role rules).
    expect((await actors.student.api.get(paperPath)).status()).toBe(200);
    expect((await discussion(actors.student.api)).status()).toBe(403);
    expect((await tagSync(actors.student.api)).status()).toBe(403);

    // 5. Owner removes the commenter: access ends immediately.
    const removed = await owner.api.delete(`${paperPath}/collaborators/${commenter.id}`);
    expect(removed.status()).toBe(200);
    expect((await actors.commenter.api.get(paperPath)).status()).toBe(403);
    expect((await discussion(actors.commenter.api)).status()).toBe(403);
    // The other collaborators are unaffected.
    expect((await actors.viewer.api.get(paperPath)).status()).toBe(200);
  });
});
