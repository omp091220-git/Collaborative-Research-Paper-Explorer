// Test data builders and API shortcuts for system tests.
//
// The API shortcuts only set up preconditions (a paper to look at, a post to
// share). The behaviour under test is still driven through the UI or checked
// through the same public HTTP API a client would use.

import crypto from "node:crypto";
import { expect } from "@playwright/test";

/** Short random token for unique titles. */
export const shortId = () => crypto.randomBytes(4).toString("hex");

/** Title that is unique per test, project and run, and easy to spot in a shared test database. */
export const uniqueTitle = (runId, label) => `CRP SysTest ${label} ${runId}-${shortId()}`;

/**
 * A minimal, well-formed one-page PDF (correct xref offsets, Helvetica text),
 * generated in memory so no binary fixture is committed. pdf.js renders it.
 */
export function makePdf(text = "CRP system test document") {
  const safe = text.replace(/[^\x20-\x7e]/g, "?").replace(/[\()]/g, "\$&");
  const content = `BT /F1 18 Tf 72 720 Td (${safe}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] " +
      "/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(body, "latin1");
  body +=
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

/** Plain text saved under a .pdf name: the client sees application/pdf, the bytes are not a PDF. */
export const fakePdf = () =>
  Buffer.from("This is a plain text file renamed to .pdf for SYS-PAP-002.\n", "utf8");

/** Server-side upload limit (backend/src/routes/paper.routes.js MAX_FILE_SIZE, SRS FR-06: 30 MB). */
export const MAX_UPLOAD_BYTES = 31_457_280;

/** Multipart upload through POST /api/papers/upload. Returns the raw response. */
export function postUpload(api, { title, authors = ["System Tester"], visibility, file, fileName, mimeType }) {
  const multipart = {
    pdf: { name: fileName || "systest.pdf", mimeType: mimeType || "application/pdf", buffer: file },
  };
  if (title !== undefined) multipart.title = title;
  if (authors !== undefined) multipart.authors = JSON.stringify(authors);
  if (visibility) multipart.visibility = visibility;
  return api.post("/api/papers/upload", { multipart });
}

/** Uploads a valid paper (precondition helper) and returns the created paper row. */
export async function uploadPaper(api, { title, visibility = "PUBLIC", authors } = {}) {
  const response = await postUpload(api, { title, visibility, authors, file: makePdf(title) });
  expect(response.status(), `upload precondition for "${title}"`).toBe(201);
  const { paper } = await response.json();
  expect(paper.visibility).toBe(visibility);
  return paper;
}

/** Creates a private post (precondition helper) and returns it. */
export async function createPrivatePost(api, { title, content, paperId } = {}) {
  const response = await api.post("/api/posts", {
    data: { title, content, visibility: "PRIVATE", ...(paperId ? { paperId } : {}) },
  });
  expect(response.status(), `post precondition for "${title}"`).toBe(201);
  return (await response.json()).post;
}

/** Ids of the papers in a GET /api/papers or /api/papers/search response body. */
export function paperIdsIn(body) {
  const list = body?.papers || body?.results || body?.data?.papers || (Array.isArray(body) ? body : []);
  return list.map((p) => p.id);
}
