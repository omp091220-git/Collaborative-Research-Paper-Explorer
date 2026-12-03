// System tests: paper upload, upload validation and private-paper access.
// SRS: FR-06 (upload), FR-07 (provisional), FR-13 private-library boundary and
// the SRS cross-cutting paper-permission rule.
// Test titles start with the test-case ID from test-cases/test-cases.json.

import crypto from "node:crypto";
import { test, expect, expectNoErrorBoundary } from "../support/fixtures.mjs";
import { countPapersByTitle } from "../support/db.mjs";
import {
  MAX_UPLOAD_BYTES,
  createPrivatePost,
  fakePdf,
  makePdf,
  paperIdsIn,
  postUpload,
  uniqueTitle,
  uploadPaper,
} from "../support/data.mjs";

// Upload modal (frontend/src/components/papers/PaperUploadModal.jsx). The
// title/authors <label>s are not associated with their inputs (no htmlFor),
// so these two fields can only be found by placeholder.
const openUploadModal = async (page) => {
  await page.goto("/my-papers");
  // Navbar renders an icon button on mobile and a text button on sm+; both are "Upload Paper".
  await page.getByRole("button", { name: "Upload Paper" }).filter({ visible: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add Research Paper" });
  await expect(dialog).toBeVisible();
  return dialog;
};

const fillUploadForm = async (dialog, { file, fileName, title, authors }) => {
  await dialog.locator("#modal-pdf-file").setInputFiles({
    name: fileName,
    mimeType: "application/pdf",
    buffer: file,
  });
  await dialog.getByPlaceholder(/^e\.g\. Deep Residual Learning/).fill(title);
  await dialog.getByPlaceholder(/^e\.g\. Kaiming He/).fill(authors);
};

const submitUpload = async (page, dialog) => {
  const responsePromise = page.waitForResponse(
    (r) => r.url().endsWith("/api/papers/upload") && r.request().method() === "POST",
  );
  await dialog.getByRole("button", { name: "Upload Paper" }).click();
  return responsePromise;
};

const toast = (page, title) => page.getByRole("status").filter({ hasText: title });

test.describe("Papers", () => {
  test("SYS-PAP-001 Researcher uploads a valid PDF with metadata", async ({ page, loginAs, runState, db, pageErrors }) => {
    const title = uniqueTitle(runState.runId, "Upload");
    await loginAs("researcher");

    const dialog = await openUploadModal(page);
    await fillUploadForm(dialog, {
      file: makePdf(title),
      fileName: "systest-upload.pdf",
      title,
      authors: "Ada Lovelace, Alan Turing",
    });
    const response = await submitUpload(page, dialog);

    expect(response.status()).toBe(201);
    const { paper } = await response.json();
    expect(paper.title).toBe(title);
    expect(paper.authors).toEqual(["Ada Lovelace", "Alan Turing"]);
    expect(paper.mime_type).toBe("application/pdf");
    expect(Number(paper.file_size_bytes)).toBeGreaterThan(0);
    expect(Number(paper.file_size_bytes)).toBeLessThanOrEqual(MAX_UPLOAD_BYTES);
    await expect(toast(page, "Paper Uploaded")).toBeVisible();
    await expect(dialog).toBeHidden();
    expect(await countPapersByTitle(db, title)).toBe(1);

    // Appears in My papers.
    await page.goto("/my-papers");
    await expect(page.getByRole("heading", { name: title })).toBeVisible();

    // Opens in the paper view, and the stored file is served back as a PDF.
    await page.goto(`/papers/${paper.id}`);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expectNoErrorBoundary(page);
    const pdf = await page.request.get(`/api/papers/${paper.id}/pdf`);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toContain("application/pdf");
    expect((await pdf.body()).subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pageErrors).toEqual([]);

    // FR-07 is provisional (SRS requires automatic extraction; code keeps
    // client-supplied metadata). Record what this run observed; do not pass FR-07.
    test.info().annotations.push({
      type: "FR-07 (provisional, not verified)",
      description:
        "Title and authors were entered by the user in the upload form and stored as entered. " +
        "Automatic metadata extraction was not exercised or verified by this test.",
    });
  });

  test("SYS-PAP-002 Upload rejects invalid files, oversize files, missing metadata and non-uploader roles", async ({ page, loginAs, actorFor, runState, db }) => {
    await loginAs("researcher");

    // 1. UI: text renamed to .pdf. The browser reports application/pdf, so the
    //    client-side check passes and the server must reject it by content.
    const fakeTitle = uniqueTitle(runState.runId, "FakePdf");
    const dialog = await openUploadModal(page);
    await fillUploadForm(dialog, {
      file: fakePdf(),
      fileName: "not-really-a-pdf.pdf",
      title: fakeTitle,
      authors: "System Tester",
    });
    const response = await submitUpload(page, dialog);
    expect(response.status()).toBe(415);
    expect((await response.json()).error).toMatch(/not a valid PDF/i);
    await expect(toast(page, "Upload Failed")).toBeVisible();
    expect(await countPapersByTitle(db, fakeTitle), "nothing saved for the fake PDF").toBe(0);

    // 2. API: server-side checks that the browser would otherwise stop first.
    const cases = [
      {
        label: "Oversize",
        // %PDF- header so only the size can be the reason for rejection.
        request: { file: Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(MAX_UPLOAD_BYTES)]) },
        status: 413,
        error: /30 MB/,
      },
      {
        label: "WrongMime",
        request: { file: makePdf("wrong mime"), fileName: "paper.txt", mimeType: "text/plain" },
        status: 415,
        error: /Only PDF files/i,
      },
      {
        label: "NoTitle",
        request: { file: makePdf("no title"), title: "" },
        status: 400,
        error: /title is required/i,
        noTitle: true,
      },
      {
        label: "NoAuthors",
        request: { file: makePdf("no authors"), authors: [] },
        status: 400,
        error: /author/i,
      },
    ];
    for (const item of cases) {
      const title = item.noTitle ? "" : uniqueTitle(runState.runId, item.label);
      const result = await postUpload(page.request, { title, ...item.request });
      expect(result.status(), `${item.label} upload status`).toBe(item.status);
      expect((await result.json()).error, `${item.label} error message`).toMatch(item.error);
      if (title) expect(await countPapersByTitle(db, title), `${item.label}: nothing saved`).toBe(0);
    }

    // 3. Students cannot upload (FR-04/FR-06: upload is a researcher/admin action).
    const student = await actorFor("student");
    const studentTitle = uniqueTitle(runState.runId, "StudentUpload");
    const denied = await postUpload(student.api, { title: studentTitle, file: makePdf(studentTitle) });
    expect(denied.status()).toBe(403);
    expect(await countPapersByTitle(db, studentTitle)).toBe(0);
  });

  test("SYS-PAP-004 Private paper is hidden from other users (search and direct access)", async ({ page, loginAs, actorFor, runState }) => {
    const owner = await actorFor("researcher");
    const title = uniqueTitle(runState.runId, "Private");
    const paper = await uploadPaper(owner.api, { title, visibility: "PUBLIC" });
    await loginAs("student");

    // Control: while public, the second user can open it.
    expect((await page.request.get(`/api/papers/${paper.id}`)).status()).toBe(200);

    // 1. Owner sets the paper private.
    const toPrivate = await owner.api.patch(`/api/papers/${paper.id}/visibility`, {
      data: { visibility: "PRIVATE" },
    });
    expect(toPrivate.status()).toBe(200);
    expect((await toPrivate.json()).visibility).toBe("PRIVATE");

    // 2. Second user searches and filters for it: the explorer UI and both search APIs exclude it.
    const explorerSearch = page.waitForResponse((r) => {
      const url = new URL(r.url());
      return url.pathname === "/api/papers" && url.searchParams.get("search") === title;
    });
    await page.goto(`/explore?q=${encodeURIComponent(title)}`);
    const explorerBody = await (await explorerSearch).json();
    expect(paperIdsIn(explorerBody)).not.toContain(paper.id);
    await expect(page.getByText(title)).toHaveCount(0);

    const list = await page.request.get("/api/papers", { params: { search: title, visibility: "all" } });
    expect(list.status()).toBe(200);
    expect(paperIdsIn(await list.json())).not.toContain(paper.id);
    const search = await page.request.get("/api/papers/search", { params: { q: title } });
    expect(search.status()).toBe(200);
    expect(paperIdsIn(await search.json())).not.toContain(paper.id);

    // 3. Second user opens the paper URL directly: restricted screen, no title.
    await page.goto(`/papers/${paper.id}`);
    await expect(page.getByRole("heading", { name: "Private Research Paper" })).toBeVisible();
    await expect(page.getByText(title)).toHaveCount(0);

    // 4. Second user calls the paper APIs directly: the server denies each one.
    const direct = await page.request.get(`/api/papers/${paper.id}`);
    expect(direct.status()).toBe(403);
    const directBody = await direct.json();
    expect(directBody.is_private).toBe(true);
    expect(JSON.stringify(directBody)).not.toContain(title);
    for (const path of [
      `/api/papers/${paper.id}/pdf`,
      `/api/papers/${paper.id}/discussions`,
      `/api/papers/${paper.id}/collaborators`,
      `/api/annotations?paper_id=${paper.id}`,
    ]) {
      expect((await page.request.get(path)).status(), `GET ${path}`).toBe(403);
    }

    // 5. SRS cross-cutting rule: read access to a private post ABOUT the paper
    //    must not grant access to the paper itself.
    const post = await createPrivatePost(owner.api, {
      title: `Notes on ${title}`,
      content: "Private discussion of a private paper (system test).",
      paperId: paper.id,
    });
    const grant = await owner.api.put(`/api/posts/${post.id}/permissions`, {
      data: { email: runState.users.student.email, permission_level: "READ" },
    });
    expect(grant.status()).toBe(200);
    const postView = await page.request.get(`/api/posts/workspace/${post.id}`);
    expect(postView.status(), "student can read the post").toBe(200);
    expect((await postView.json()).post.paper_id).toBe(paper.id);
    expect((await page.request.get(`/api/papers/${paper.id}`)).status(), "but not the paper").toBe(403);
    expect((await page.request.get(`/api/papers/${paper.id}/pdf`)).status()).toBe(403);

    // Controls: owner and admin keep access; an unknown id is 404, not 403.
    expect((await owner.api.get(`/api/papers/${paper.id}`)).status()).toBe(200);
    const admin = await actorFor("systemadmin");
    expect((await admin.api.get(`/api/papers/${paper.id}`)).status()).toBe(200);
    expect((await page.request.get(`/api/papers/${crypto.randomUUID()}`)).status()).toBe(404);
  });
});
