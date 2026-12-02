import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { PDFDocument } from "pdf-lib";

import { processExtractionJob } from "../workers/extractionJobProcessor.js";
import { ImageKitStorageDriver, storageService } from "../services/storage.service.js";

function createMockDbClient() {
  const queries = [];
  return {
    queries,
    async query(sql, params) {
      const text = String(sql);
      queries.push({ sql: text, params });
      if (text.includes("UPDATE paper_extraction_jobs") && text.includes("lease_expires_at")) {
        return { rowCount: 1, rows: [{ id: params?.[0] || "job-1" }] };
      }
      if (text.includes("SELECT id FROM paper_extraction_jobs")) {
        return { rowCount: 1, rows: [{ id: params?.[0] || "job-1" }] };
      }
      if (text.includes("SET status = 'completed'")) {
        return { rowCount: 1, rows: [{ id: params?.[0] || "job-1", status: "completed", assets_count: 0 }] };
      }
      if (text.includes("SET status = 'failed'") || text.includes("SET status = 'pending'")) {
        return { rowCount: 1, rows: [{ id: params?.[0] || "job-1" }] };
      }
      return { rowCount: 0, rows: [] };
    },
    release() {},
  };
}

describe("ImageKit Extraction & Retry Integration", () => {
  it("retrieves PDF from ImageKit when local file does not exist and completes extraction", async () => {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.addPage([200, 200]);
    const pdfBytes = Buffer.from(await pdfDoc.save());

    const originalDriver = storageService.driver;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ik-extract-test-"));
    const stagingDir = path.join(tmpRoot, "staging");
    const canonicalDir = path.join(tmpRoot, "canonical");
    const mockClient = createMockDbClient();

    const mockDriver = {
      getProviderName: () => "imagekit",
      getFileStream: async (_key, opts) => {
        assert.equal(opts.fileId, "ik_file_123");
        assert.equal(opts.url, "https://ik.imagekit.io/demo/papers/sample.pdf");
        return {
          stream: Readable.from(pdfBytes),
          contentType: "application/pdf",
          provider: "imagekit",
        };
      },
    };

    storageService.driver = mockDriver;
    storageService.provider = "imagekit";

    try {
      const result = await processExtractionJob({
        job: {
          id: "job-ik-1",
          paper_id: "paper-ik-1",
          lease_token: "lease-ik-1",
          attempts: 1,
          max_attempts: 3,
          paper_file_path: "/papers/nonexistent-locally.pdf",
          paper_imagekit_file_id: "ik_file_123",
          paper_imagekit_url: "https://ik.imagekit.io/demo/papers/sample.pdf",
        },
        client: mockClient,
        stagingBaseDir: stagingDir,
        canonicalBaseDir: canonicalDir,
      });

      assert.equal(result.success, true);
      assert.equal(result.statistics.totalPages, 1);
      assert.ok(mockClient.queries.some((q) => q.sql.includes("SET status = 'completed'")));
    } finally {
      storageService.driver = originalDriver;
      storageService.provider = originalDriver.getProviderName();
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("retries transient ImageKit fetch errors and succeeds on subsequent attempt", async () => {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.addPage([200, 200]);
    const pdfBytes = Buffer.from(await pdfDoc.save());

    const originalDriver = storageService.driver;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ik-retry-test-"));
    const mockClient = createMockDbClient();
    let fetchCalls = 0;

    storageService.driver = {
      getProviderName: () => "imagekit",
      getFileStream: async () => {
        fetchCalls++;
        if (fetchCalls === 1) {
          const err = new Error("ImageKit PDF fetch failed with status 503.");
          err.status = 503;
          throw err;
        }
        return {
          stream: Readable.from(pdfBytes),
          contentType: "application/pdf",
          provider: "imagekit",
        };
      },
    };
    storageService.provider = "imagekit";

    try {
      const result = await processExtractionJob({
        job: {
          id: "job-ik-retry",
          paper_id: "paper-ik-retry",
          lease_token: "lease-ik-retry",
          attempts: 1,
          max_attempts: 3,
          paper_file_path: "/papers/retry.pdf",
          paper_imagekit_file_id: "ik_retry",
          paper_imagekit_url: "https://ik.imagekit.io/demo/papers/retry.pdf",
        },
        client: mockClient,
        stagingBaseDir: path.join(tmpRoot, "staging"),
        canonicalBaseDir: path.join(tmpRoot, "canonical"),
      });

      assert.equal(result.success, true);
      assert.equal(fetchCalls, 2);
    } finally {
      storageService.driver = originalDriver;
      storageService.provider = originalDriver.getProviderName();
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("rejects non-PDF content returned from storage with INVALID_PDF_CONTENT", async () => {
    const originalDriver = storageService.driver;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ik-badpdf-test-"));
    const mockClient = createMockDbClient();

    storageService.driver = {
      getProviderName: () => "imagekit",
      getFileStream: async () => ({
        stream: Readable.from(Buffer.from("<html>Not a PDF</html>")),
        contentType: "text/html",
        provider: "imagekit",
      }),
    };
    storageService.provider = "imagekit";

    try {
      await assert.rejects(
        () =>
          processExtractionJob({
            job: {
              id: "job-ik-bad",
              paper_id: "paper-ik-bad",
              lease_token: "lease-ik-bad",
              attempts: 1,
              max_attempts: 3,
              paper_file_path: "/papers/bad.pdf",
              paper_imagekit_file_id: "ik_bad",
              paper_imagekit_url: "https://ik.imagekit.io/demo/papers/bad.pdf",
            },
            client: mockClient,
            stagingBaseDir: path.join(tmpRoot, "staging"),
            canonicalBaseDir: path.join(tmpRoot, "canonical"),
          }),
        (err) => err.code === "INVALID_PDF_CONTENT"
      );
      assert.ok(mockClient.queries.some((q) => q.sql.includes("SET status = 'failed'")));
    } finally {
      storageService.driver = originalDriver;
      storageService.provider = originalDriver.getProviderName();
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("falls back to files.get(fileId) when stored ImageKit URL returns 404", async () => {
    const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");
    const fetchedUrls = [];
    const driver = new ImageKitStorageDriver(
      {
        publicKey: "public_test",
        privateKey: "private_test",
        urlEndpoint: "https://ik.imagekit.io/demo",
      },
      {
        files: {
          get: async (fileId) => {
            assert.equal(fileId, "ik_fallback_id");
            return { url: "https://ik.imagekit.io/demo/papers/live-path.pdf" };
          },
        },
      },
      async (url) => {
        fetchedUrls.push(url);
        if (url.includes("stale-path.pdf")) {
          return new Response(null, { status: 404 });
        }
        return new Response(pdfBytes, {
          status: 200,
          headers: { "content-type": "application/pdf" },
        });
      }
    );

    const res = await driver.getFileStream("/papers/stale-path.pdf", {
      url: "https://ik.imagekit.io/demo/papers/stale-path.pdf",
      fileId: "ik_fallback_id",
    });

    assert.ok(res?.stream);
    assert.equal(res.url, "https://ik.imagekit.io/demo/papers/live-path.pdf");
    assert.equal(fetchedUrls.length, 2);
  });
});
