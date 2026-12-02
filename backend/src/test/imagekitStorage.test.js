import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import jwt from "jsonwebtoken";
import request from "supertest";

import app from "../app.js";
import pool from "../config/database.js";
import { ROLES } from "../utils/roles.js";
import {
  ImageKitStorageDriver,
  storageService,
} from "../services/storage.service.js";
import { runImageKitMigration } from "../scripts/migrateToImageKit.js";

const TEST_SECRET =
  process.env.JWT_SECRET ||
  "super_secure_test_jwt_secret_with_32_characters_12345";
const OWNER_ID = "11111111-2222-4333-8444-555555555555";
const MINIMAL_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n%%EOF"
);

function tokenFor(userId, role = ROLES.RESEARCHER) {
  return jwt.sign({ id: userId, role }, TEST_SECRET, { expiresIn: "1h" });
}

describe("ImageKit PDF Storage Integration Suite", () => {
  afterEach(() => {
    storageService.resetDriver();
  });

  describe("1. ImageKitStorageDriver Unit Tests", () => {
    it("uploads PDF buffer and returns ImageKit fileId, url, and provider", async () => {
      let capturedUpload = null;
      const mockClient = {
        files: {
          upload: async (params) => {
            capturedUpload = params;
            return {
              fileId: "ik_file_abc123",
              url: "https://ik.imagekit.io/demo/papers/sample.pdf",
              filePath: "/papers/sample.pdf",
              size: MINIMAL_PDF.length,
            };
          },
        },
        helper: {
          buildSrc: ({ urlEndpoint, src }) => `${urlEndpoint}${src}`,
        },
      };

      const driver = new ImageKitStorageDriver(
        {
          publicKey: "public_test",
          privateKey: "private_test",
          urlEndpoint: "https://ik.imagekit.io/demo",
          folder: "/papers",
        },
        mockClient
      );

      const res = await driver.uploadFile(
        { buffer: MINIMAL_PDF, contentType: "application/pdf" },
        "uploads/sample.pdf"
      );

      assert.equal(res.provider, "imagekit");
      assert.equal(res.fileId, "ik_file_abc123");
      assert.equal(res.url, "https://ik.imagekit.io/demo/papers/sample.pdf");
      assert.equal(res.key, "/papers/sample.pdf");
      assert.equal(capturedUpload.fileName, "sample.pdf");
      assert.equal(capturedUpload.folder, "/papers");
    });

    it("retrieves PDF stream from ImageKit URL and retries with signed URL on 401/403", async () => {
      const requestedUrls = [];
      const mockClient = {
        files: {},
        helper: {
          buildSrc: ({ urlEndpoint, src, signed }) =>
            signed
              ? `${urlEndpoint}${src}?ik-t=999999&ik-s=sig123`
              : `${urlEndpoint}${src}`,
        },
      };

      const mockFetch = async (url) => {
        requestedUrls.push(url);
        if (!url.includes("ik-s=sig123")) {
          return { ok: false, status: 403, headers: new Headers() };
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers({
            "content-type": "application/pdf",
            "content-length": String(MINIMAL_PDF.length),
          }),
          arrayBuffer: async () => MINIMAL_PDF,
        };
      };

      const driver = new ImageKitStorageDriver(
        {
          publicKey: "public_test",
          privateKey: "private_test",
          urlEndpoint: "https://ik.imagekit.io/demo",
        },
        mockClient,
        mockFetch
      );

      const streamRes = await driver.getFileStream("/papers/private.pdf", {
        url: "https://ik.imagekit.io/demo/papers/private.pdf",
      });

      assert.ok(streamRes);
      assert.equal(streamRes.provider, "imagekit");
      assert.equal(requestedUrls.length, 2);
      assert.match(requestedUrls[1], /ik-s=sig123/);

      const chunks = [];
      for await (const c of streamRes.stream) chunks.push(c);
      assert.equal(Buffer.concat(chunks).toString("utf8"), MINIMAL_PDF.toString("utf8"));
    });

    it("deletes PDF from ImageKit by fileId and handles 404 safely", async () => {
      const deletedIds = [];
      const mockClient = {
        files: {
          delete: async (fileId) => {
            if (fileId === "missing_id") {
              const err = new Error("Not Found");
              err.status = 404;
              throw err;
            }
            deletedIds.push(fileId);
          },
        },
      };

      const driver = new ImageKitStorageDriver(
        {
          publicKey: "public_test",
          privateKey: "private_test",
          urlEndpoint: "https://ik.imagekit.io/demo",
        },
        mockClient
      );

      assert.equal(await driver.deleteFile("/papers/a.pdf", { fileId: "ik_123" }), true);
      assert.deepEqual(deletedIds, ["ik_123"]);
      assert.equal(await driver.deleteFile("/papers/b.pdf", { fileId: "missing_id" }), false);
    });
  });

  describe("2. End-to-End HTTP Lifecycle with ImageKit Driver", () => {
    const originalQuery = pool.query;
    const originalConnect = pool.connect;
    let storedRows;
    let deletedFileIds;

    beforeEach(() => {
      storedRows = new Map();
      deletedFileIds = [];

      storageService.setDriverForTesting("imagekit", {
        getProviderName: () => "imagekit",
        uploadFile: async ({ buffer }, key) => ({
          key: `/papers/${path.posix.basename(key)}`,
          filePath: `/papers/${path.posix.basename(key)}`,
          fileId: "ik_uploaded_001",
          url: `https://ik.imagekit.io/demo/papers/${path.posix.basename(key)}`,
          size: buffer.length,
          contentType: "application/pdf",
          provider: "imagekit",
        }),
        getFileStream: async (_key, opts) => {
          if (!opts?.url && !opts?.fileId) return null;
          return {
            stream: Readable.from(MINIMAL_PDF),
            contentType: "application/pdf",
            contentLength: MINIMAL_PDF.length,
            url: opts.url,
            provider: "imagekit",
          };
        },
        getSignedDownloadUrl: async (key, _exp, opts) =>
          `${opts?.url || `https://ik.imagekit.io/demo${key}`}?ik-s=signed`,
        deleteFile: async (_key, opts) => {
          if (opts?.fileId) deletedFileIds.push(opts.fileId);
          return true;
        },
        deleteFiles: async () => true,
      });

      const mockQuery = async (sql, params) => {
        const text = String(sql);

        if (text.includes("FROM users") && text.includes("WHERE id = $1")) {
          return {
            rows: [
              {
                id: params[0],
                email: "researcher@university.edu",
                full_name: "Dr. Researcher",
                role: ROLES.RESEARCHER,
              },
            ],
          };
        }

        if (text.includes("INSERT INTO papers")) {
          const paperId = "dddddddd-1111-4222-8333-444444444444";
          const row = {
            id: paperId,
            title: params[0],
            abstract: params[1],
            authors: params[2],
            doi: params[3],
            publication_year: params[4],
            arxiv_id: params[5],
            file_path: params[6],
            file_size_bytes: params[7],
            mime_type: params[8],
            uploader_id: params[9],
            visibility: params[10],
            imagekit_file_id: params[11],
            imagekit_url: params[12],
            storage_provider: params[13],
            is_archived: false,
          };
          storedRows.set(paperId, row);
          return { rows: [row] };
        }

        if (text.includes("INSERT INTO paper_extraction_jobs")) {
          return { rows: [{ id: "job-1", paper_id: params[0], status: "pending" }] };
        }

        if (text.includes("FROM papers WHERE id = $1")) {
          const row = storedRows.get(params[0]);
          return { rows: row ? [row] : [] };
        }

        if (text.includes("DELETE FROM papers WHERE id = $1")) {
          const existed = storedRows.delete(params[0]);
          return { rows: existed ? [{ id: params[0] }] : [] };
        }

        return { rows: [] };
      };

      pool.query = mockQuery;
      pool.connect = async () => ({
        query: mockQuery,
        release() {},
      });
    });

    afterEach(() => {
      pool.query = originalQuery;
      pool.connect = originalConnect;
    });

    it("uploads PDF to ImageKit, stores fileId/url in DB, streams PDF, and deletes from ImageKit", async () => {
      const token = tokenFor(OWNER_ID);

      // 1. Upload
      const uploadRes = await request(app)
        .post("/api/papers/upload")
        .set("Authorization", `Bearer ${token}`)
        .attach("pdf", MINIMAL_PDF, {
          filename: "paper.pdf",
          contentType: "application/pdf",
        })
        .field("title", "ImageKit Cloud Paper")
        .field("authors", JSON.stringify(["Dr. Ada"]));

      assert.equal(uploadRes.status, 201);
      assert.equal(uploadRes.body.paper.imagekit_file_id, "ik_uploaded_001");
      assert.match(uploadRes.body.paper.imagekit_url, /^https:\/\/ik\.imagekit\.io\/demo\/papers\//);
      assert.equal(uploadRes.body.paper.storage_provider, "imagekit");

      const paperId = uploadRes.body.paper.id;

      // 2. Retrieve / stream PDF
      const pdfRes = await request(app)
        .get(`/api/papers/${paperId}/pdf`)
        .set("Authorization", `Bearer ${token}`);

      assert.equal(pdfRes.status, 200);
      assert.equal(pdfRes.headers["content-type"], "application/pdf");
      assert.ok(Buffer.from(pdfRes.body).toString("utf8").includes("%PDF-1.4"));

      // 3. Delete PDF -> verifies ImageKit deletion with stored fileId
      const delRes = await request(app)
        .delete(`/api/papers/${paperId}`)
        .set("Authorization", `Bearer ${token}`);

      assert.equal(delRes.status, 200);
      assert.deepEqual(deletedFileIds, ["ik_uploaded_001"]);
    });

    it("returns error and skips DB insert when ImageKit upload fails", async () => {
      storageService.setDriverForTesting("imagekit", {
        getProviderName: () => "imagekit",
        uploadFile: async () => {
          throw new Error("ImageKit network timeout");
        },
      });

      const token = tokenFor(OWNER_ID);
      const res = await request(app)
        .post("/api/papers/upload")
        .set("Authorization", `Bearer ${token}`)
        .attach("pdf", MINIMAL_PDF, {
          filename: "fail.pdf",
          contentType: "application/pdf",
        })
        .field("title", "Failed Cloud Upload")
        .field("authors", JSON.stringify(["Dr. Ada"]));

      assert.equal(res.status, 500);
      assert.equal(storedRows.size, 0);
    });
  });

  describe("3. Idempotent ImageKit Migration Script", () => {
    it("migrates local PDFs once, verifies retrieval, and skips already-migrated rows on repeat run", async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ik-migrate-test-"));
      const localPdf = path.join(tmpDir, "local-paper.pdf");
      fs.writeFileSync(localPdf, MINIMAL_PDF);

      const dbRows = [
        {
          id: "paper-1",
          title: "Local Paper",
          file_path: localPdf,
          file_size_bytes: MINIMAL_PDF.length,
          mime_type: "application/pdf",
          arxiv_id: null,
          imagekit_file_id: null,
          imagekit_url: null,
          storage_provider: "local",
        },
      ];

      // Wait: resolveCandidateLocalPdf resolves relative to uploads/ if not matched;
      // use a filename inside UPLOADS_DIR or relative key if needed; here let's test via UPLOADS_DIR!
      const { UPLOADS_DIR } = await import("../config/storage.js");
      const tempUploadName = `_migrate_test_${Date.now()}.pdf`;
      const tempUploadPath = path.join(UPLOADS_DIR, tempUploadName);
      fs.writeFileSync(tempUploadPath, MINIMAL_PDF);
      dbRows[0].file_path = `uploads/${tempUploadName}`;

      let uploadCalls = 0;
      const mockDriver = {
        uploadFile: async () => {
          uploadCalls++;
          return {
            key: `/papers/${tempUploadName}`,
            fileId: "ik_migrated_1",
            url: `https://ik.imagekit.io/demo/papers/${tempUploadName}`,
            provider: "imagekit",
          };
        },
        getFileStream: async () => ({
          stream: Readable.from(MINIMAL_PDF),
        }),
      };

      const mockPool = {
        query: async (sql, params) => {
          const text = String(sql);
          if (text.includes("FROM papers")) {
            return { rows: dbRows };
          }
          if (text.includes("UPDATE papers")) {
            dbRows[0].file_path = params[0];
            dbRows[0].imagekit_file_id = params[1];
            dbRows[0].imagekit_url = params[2];
            dbRows[0].storage_provider = "imagekit";
            return { rows: [dbRows[0]] };
          }
          return { rows: [] };
        },
      };

      try {
        const firstRun = await runImageKitMigration({
          options: { dryRun: false, verify: true },
          pool: mockPool,
          driver: mockDriver,
        });

        assert.equal(firstRun.migratedSuccess, 1);
        assert.equal(firstRun.alreadyMigrated, 0);
        assert.equal(firstRun.failed, 0);
        assert.equal(uploadCalls, 1);
        assert.equal(dbRows[0].imagekit_file_id, "ik_migrated_1");
        assert.equal(fs.existsSync(tempUploadPath), true, "Local file must be preserved");

        // Second run must skip already-migrated paper (idempotent)
        const secondRun = await runImageKitMigration({
          options: { dryRun: false, verify: true },
          pool: mockPool,
          driver: mockDriver,
        });

        assert.equal(secondRun.alreadyMigrated, 1);
        assert.equal(secondRun.migratedSuccess, 0);
        assert.equal(uploadCalls, 1);
      } finally {
        if (fs.existsSync(tempUploadPath)) fs.unlinkSync(tempUploadPath);
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });
});
