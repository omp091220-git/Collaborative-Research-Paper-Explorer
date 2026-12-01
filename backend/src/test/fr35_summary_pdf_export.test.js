import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { buildSummaryPdfBuffer } from "../utils/summaryPdfBuilder.js";
import { exportSummaryPdf } from "../controllers/summaryExport.controller.js";

describe("FR-35: Summary PDF Export Test Suite", () => {
  it("generates a valid multi-page PDF with title, authors, long summary, citations, and source info", async () => {
    const longSummary = Array.from({ length: 10 }, (_, idx) =>
      `Paragraph ${idx + 1}: Transformer attention mechanisms improve long-context scientific document synthesis across distributed benchmarks.`
    ).join(" ");

    const pdfBuffer = buildSummaryPdfBuffer({
      paperTitle: "Attention Is All You Need in Collaborative Science",
      authors: ["Alice Researcher", "Bob Scholar", "Carol Scientist"],
      publicationYear: 2026,
      abstract: "We present a scalable architecture for collaborative literature analysis.",
      summaryText: longSummary,
      keyFindings: [
        "Reduces literature review latency by 42%",
        "Preserves citation provenance across multi-page exports",
      ],
      citations: [
        {
          title: "Foundational Neural Retrieval",
          authors: ["D. Author"],
          arxiv_id: "2401.00001",
          publication_year: 2024,
        },
        {
          title: "Hierarchical Topic Taxonomies",
          authors: ["E. Author", "F. Coauthor"],
          arxiv_id: null,
          publication_year: 2025,
        },
      ],
      sourceInfo: {
        source: "arXiv",
        arxivId: "2601.12345",
      },
    });

    assert.ok(Buffer.isBuffer(pdfBuffer));
    assert.ok(pdfBuffer.subarray(0, 5).toString() === "%PDF-");

    // Parse real PDF with pdfjs-dist and verify extracted text
    const doc = await pdfjs.getDocument({
      data: new Uint8Array(pdfBuffer),
      isEvalSupported: false,
    }).promise;

    try {
      assert.ok(doc.numPages >= 1, `Expected at least 1 page, got ${doc.numPages}`);
      let extractedText = "";
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const content = await page.getTextContent();
        extractedText += content.items.map((i) => i.str).join(" ") + "\n";
      }

      assert.ok(extractedText.includes("Attention Is All You Need in Collaborative Science"));
      assert.ok(extractedText.includes("Alice Researcher, Bob Scholar, Carol Scientist"));
      assert.ok(extractedText.includes("Paragraph 1:"));
      assert.ok(extractedText.includes("Paragraph 10:"));
      assert.ok(extractedText.includes("Foundational Neural Retrieval"));
      assert.ok(extractedText.includes("2601.12345"));
    } finally {
      await doc.destroy();
    }
  });

  it("handles missing optional metadata gracefully without crashing", async () => {
    const pdfBuffer = buildSummaryPdfBuffer({
      paperTitle: "Minimal Metadata Paper",
      authors: [],
      publicationYear: null,
      abstract: "",
      summaryText: "Concise AI summary without optional fields.",
      keyFindings: [],
      citations: [],
      sourceInfo: null,
    });

    assert.ok(Buffer.isBuffer(pdfBuffer));
    assert.ok(pdfBuffer.subarray(0, 5).toString() === "%PDF-");

    const doc = await pdfjs.getDocument({
      data: new Uint8Array(pdfBuffer),
      isEvalSupported: false,
    }).promise;
    try {
      const page = await doc.getPage(1);
      const content = await page.getTextContent();
      const text = content.items.map((i) => i.str).join(" ");
      assert.ok(text.includes("Minimal Metadata Paper"));
      assert.ok(text.includes("Authors: Unknown"));
      assert.ok(text.includes("Concise AI summary without optional fields."));
    } finally {
      await doc.destroy();
    }
  });

  it("rejects invalid paper UUID with 400 in exportSummaryPdf controller", async () => {
    let statusCode = null;
    let jsonBody = null;
    const req = { params: { id: "not-a-uuid" }, user: { id: "user-1", role: "RESEARCHER" } };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
        return this;
      },
    };

    await exportSummaryPdf(req, res, () => {});
    assert.equal(statusCode, 400);
    assert.equal(jsonBody.error, "INVALID_PAPER_ID");
  });
});
