import test, { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import jwt from "jsonwebtoken";
import request from "supertest";

import {
  LocalStorageDriver,
  S3StorageDriver,
  StorageService,
  normalizeStorageKey,
} from "../services/storage.service.js";
import { UPLOADS_DIR, storageConfig, buildStorageConfig, validateStorageConfig } from "../config/storage.js";
import app from "../app.js";
import pool from "../config/database.js";

const TEST_SECRET = process.env.JWT_SECRET || "super_secure_test_jwt_secret_with_32_characters_12345";
const OWNER_ID = "11111111-2222-4333-8444-555555555555";
const COLLABORATOR_ID = "22222222-3333-4444-8555-666666666666";
const STRANGER_ID = "33333333-4444-4555-8666-777777777777";

function tokenFor(userId, role = "researcher") {
  return jwt.sign({ id: userId, role }, TEST_SECRET, { expiresIn: "1h" });
}

describe("Production Storage Architecture Suite", () => {
  const testTmpDir = path.join(UPLOADS_DIR, "_test_storage_dir");

  before(() => {
    if (!fs.existsSync(testTmpDir)) {
      fs.mkdirSync(testTmpDir, { recursive: true });
    }
  });

  after(() => {
    if (fs.existsSync(testTmpDir)) {
      fs.rmSync(testTmpDir, { recursive: true, force: true });
    }
  });

  describe("1. Key Normalization", () => {
    it("should standardize arbitrary relative and absolute paths to uploads/<filename>", () => {
      assert.equal(normalizeStorageKey("sample.pdf"), "uploads/sample.pdf");
      assert.equal(normalizeStorageKey("./uploads/sample.pdf"), "uploads/sample.pdf");
      assert.equal(normalizeStorageKey("/uploads/sample.pdf"), "uploads/sample.pdf");
      assert.equal(normalizeStorageKey("uploads\\sub\\paper.pdf"), "uploads/sub/paper.pdf");
      assert.equal(normalizeStorageKey("assets/fig1.png"), "uploads/assets/fig1.png");
    });

    it("should reject path traversal segments", () => {
      assert.throws(() => normalizeStorageKey("../../etc/passwd"), /path traversal/i);
      assert.throws(() => normalizeStorageKey("uploads/../../secret.pdf"), /path traversal/i);
    });
  });

  describe("2. Local Storage Driver", () => {
    const driver = new LocalStorageDriver(testTmpDir);

    it("should upload a buffer and report size and metadata", async () => {
      const buffer = Buffer.from("%PDF-1.4 mock content");
      const result = await driver.uploadFile(
        { buffer, originalname: "test-doc.pdf", contentType: "application/pdf" },
        "test-doc.pdf"
      );

      assert.equal(result.provider, "local");
      assert.equal(result.size, buffer.length);
      assert.equal(result.key, "uploads/test-doc.pdf");
      assert.equal(await driver.fileExists("test-doc.pdf"), true);
    });

    it("should retrieve a readable file stream for existing file", async () => {
      const streamRes = await driver.getFileStream("test-doc.pdf");
      assert.ok(streamRes);
      assert.equal(streamRes.provider, "local");
      assert.ok(streamRes.stream instanceof Readable);
      assert.equal(streamRes.contentLength, Buffer.from("%PDF-1.4 mock content").length);

      // Drain stream
      const chunks = [];
      for await (const chunk of streamRes.stream) {
        chunks.push(chunk);
      }
      assert.equal(Buffer.concat(chunks).toString(), "%PDF-1.4 mock content");
    });

    it("should return null when reading non-existent file", async () => {
      const streamRes = await driver.getFileStream("does-not-exist.pdf");
      assert.equal(streamRes, null);
    });

    it("should fetch file metadata correctly", async () => {
      const meta = await driver.getFileMetadata("test-doc.pdf");
      assert.ok(meta);
      assert.equal(meta.size, Buffer.from("%PDF-1.4 mock content").length);
    });

    it("should delete existing file successfully and handle repeated deletion safely", async () => {
      const deleted = await driver.deleteFile("test-doc.pdf");
      assert.equal(deleted, true);
      assert.equal(await driver.fileExists("test-doc.pdf"), false);

      // Repeated delete returns false (safe non-throw)
      const repeatDelete = await driver.deleteFile("test-doc.pdf");
      assert.equal(repeatDelete, false);
    });
  });

  describe("3. S3 Cloud Storage Driver (Mocked SDK)", () => {
    let mockCommandsCalled = [];
    const mockS3Client = {
      async send(command) {
        mockCommandsCalled.push(command);
        const cmdName = command.constructor.name;
        if (cmdName === "HeadObjectCommand") {
          if (command.input.Key.includes("missing")) {
            const err = new Error("Not Found");
            err.name = "NotFound";
            err.$metadata = { httpStatusCode: 404 };
            throw err;
          }
          return { ContentLength: 2048, ContentType: "application/pdf" };
        }
        if (cmdName === "GetObjectCommand") {
          if (command.input.Key.includes("missing")) {
            const err = new Error("The specified key does not exist.");
            err.name = "NoSuchKey";
            err.$metadata = { httpStatusCode: 404 };
            throw err;
          }
          const s = new Readable();
          s.push("%PDF-1.4 S3 STREAM");
          s.push(null);
          return { Body: s, ContentLength: 19, ContentType: "application/pdf" };
        }
        if (cmdName === "PutObjectCommand") {
          return { ETag: '"mock-etag"' };
        }
        if (cmdName === "DeleteObjectCommand" || cmdName === "DeleteObjectsCommand") {
          return { Deleted: [{ Key: command.input?.Key }] };
        }
        return {};
      },
    };

    const s3Driver = new S3StorageDriver(
      {
        bucket: "test-research-bucket",
        signedUrlGenerator: async (_client, cmd, opts) => {
          return `https://test-research-bucket.s3.amazonaws.com/${cmd.input.Key}?token=mock-presigned&expiresIn=${opts.expiresIn}`;
        },
      },
      mockS3Client
    );

    beforeEach(() => {
      mockCommandsCalled = [];
    });

    it("should upload file buffer to S3 with correct PutObjectCommand parameters", async () => {
      const buffer = Buffer.from("%PDF-1.4 cloud test");
      const res = await s3Driver.uploadFile(
        { buffer, originalname: "cloud-paper.pdf", contentType: "application/pdf" },
        "papers/cloud-paper.pdf"
      );

      assert.equal(res.provider, "s3");
      assert.equal(res.key, "uploads/papers/cloud-paper.pdf");
      assert.equal(mockCommandsCalled.length, 1);
      assert.equal(mockCommandsCalled[0].constructor.name, "PutObjectCommand");
      assert.equal(mockCommandsCalled[0].input.Bucket, "test-research-bucket");
      assert.equal(mockCommandsCalled[0].input.Key, "uploads/papers/cloud-paper.pdf");
      assert.equal(mockCommandsCalled[0].input.ContentType, "application/pdf");
    });

    it("should get file stream from S3 with GetObjectCommand", async () => {
      const streamRes = await s3Driver.getFileStream("papers/cloud-paper.pdf");
      assert.ok(streamRes);
      assert.equal(streamRes.provider, "s3");
      assert.equal(mockCommandsCalled[0].constructor.name, "GetObjectCommand");

      const chunks = [];
      for await (const chunk of streamRes.stream) {
        chunks.push(chunk);
      }
      assert.equal(Buffer.concat(chunks).toString(), "%PDF-1.4 S3 STREAM");
    });

    it("should check file existence using HeadObjectCommand", async () => {
      const exists = await s3Driver.fileExists("papers/cloud-paper.pdf");
      assert.equal(exists, true);

      const notFound = await s3Driver.fileExists("missing-file.pdf");
      assert.equal(notFound, false);
    });

    it("should generate presigned download URL with expiry", async () => {
      const signedUrl = await s3Driver.getSignedDownloadUrl("papers/cloud-paper.pdf", 600);
      assert.ok(signedUrl.includes("https://test-research-bucket.s3.amazonaws.com/uploads/papers/cloud-paper.pdf"));
      assert.ok(signedUrl.includes("expiresIn=600"));
    });

    it("should delete object from S3 using DeleteObjectCommand", async () => {
      const deleted = await s3Driver.deleteFile("papers/cloud-paper.pdf");
      assert.equal(deleted, true);
      assert.equal(mockCommandsCalled[0].constructor.name, "DeleteObjectCommand");
      assert.equal(mockCommandsCalled[0].input.Key, "uploads/papers/cloud-paper.pdf");
    });

    it("should return null for missing object on getFileStream and getFileMetadata", async () => {
      const streamRes = await s3Driver.getFileStream("missing-file.pdf");
      assert.equal(streamRes, null);

      const metaRes = await s3Driver.getFileMetadata("missing-file.pdf");
      assert.equal(metaRes, null);
    });

    it("should reject on S3 upload failure and return false on S3 delete failure", async () => {
      const failingDriver = new S3StorageDriver(
        { bucket: "test-research-bucket" },
        {
          send: async () => {
            throw new Error("Simulated S3 network failure");
          },
        }
      );

      await assert.rejects(
        () => failingDriver.uploadFile({ buffer: Buffer.from("%PDF-1.4"), contentType: "application/pdf" }, "fail.pdf"),
        /Simulated S3 network failure/
      );

      const deleted = await failingDriver.deleteFile("fail.pdf");
      assert.equal(deleted, false);
    });

    it("should fail clearly when STORAGE_PROVIDER=s3 is missing bucket, credentials, or has invalid config", () => {
      assert.throws(
        () =>
          new StorageService(
            buildStorageConfig({
              STORAGE_PROVIDER: "s3",
              S3_BUCKET: "",
              S3_ACCESS_KEY_ID: "",
              S3_SECRET_ACCESS_KEY: "",
            })
          ),
        /missing required environment variable\(s\): S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY/
      );

      assert.throws(
        () =>
          validateStorageConfig(
            buildStorageConfig({
              STORAGE_PROVIDER: "s3",
              S3_BUCKET: "r2-bucket",
              S3_ACCESS_KEY_ID: "key",
              S3_SECRET_ACCESS_KEY: "",
            })
          ),
        /S3_SECRET_ACCESS_KEY/
      );

      assert.throws(
        () =>
          validateStorageConfig(
            buildStorageConfig({
              STORAGE_PROVIDER: "s3",
              S3_BUCKET: "r2-bucket",
              S3_ACCESS_KEY_ID: "key",
              S3_SECRET_ACCESS_KEY: "secret",
              S3_ENDPOINT: "not-a-valid-url",
            })
          ),
        /Invalid S3_ENDPOINT URL/
      );

      assert.throws(
        () =>
          validateStorageConfig(
            buildStorageConfig({
              STORAGE_PROVIDER: "azure",
            })
          ),
        /Unsupported STORAGE_PROVIDER/
      );
    });
  });

  describe("4. StorageService Unified Facade", () => {
    it("should switch between drivers dynamically for testing", async () => {
      const mockCustomDriver = {
        getProviderName: () => "custom-test",
        uploadFile: async () => ({ provider: "custom-test", key: "uploads/test.pdf" }),
        getFileStream: async () => null,
        getSignedDownloadUrl: async () => "https://custom.storage/test.pdf",
        deleteFile: async () => true,
        deleteFiles: async () => true,
        fileExists: async () => true,
        getFileMetadata: async () => ({ size: 500 }),
      };

      const unified = new StorageService();
      unified.setDriverForTesting(mockCustomDriver);

      assert.equal(unified.getProvider(), "custom-test");
      const signed = await unified.getSignedDownloadUrl("test.pdf");
      assert.equal(signed, "https://custom.storage/test.pdf");
    });
  });

  describe("5. PDF Retrieval & Authorization Integration", () => {
    const PUBLIC_PAPER_ID = "a1111111-1111-4111-8111-111111111111";
    const PRIVATE_PAPER_ID = "b2222222-2222-4222-8222-222222222222";
    const originalQuery = pool.query;

    before(() => {
      // Create temporary valid physical file for public paper
      const publicFilePath = path.join(UPLOADS_DIR, "test_public_paper.pdf");
      fs.writeFileSync(publicFilePath, "%PDF-1.4 PUBLIC CONTENT");

      pool.query = async (sql, params) => {
        const text = String(sql);

        // User lookup for authentication
        if (text.includes("FROM users") && text.includes("WHERE id = $1")) {
          const uid = params[0];
          return {
            rows: [
              {
                id: uid,
                role: "researcher",
                email: "test@institution.edu",
                is_active: true,
              },
            ],
          };
        }

        // Paper access check & details query
        if (text.includes("FROM papers WHERE id = $1") || text.includes("FROM papers p") && text.includes("WHERE p.id = $1")) {
          const pid = params[0];
          if (pid === PUBLIC_PAPER_ID) {
            return {
              rows: [
                {
                  id: PUBLIC_PAPER_ID,
                  title: "Public Deep Learning Research",
                  abstract: "Public abstract",
                  authors: ["Alice"],
                  publication_year: 2025,
                  arxiv_id: null,
                  file_path: "uploads/test_public_paper.pdf",
                  file_size_bytes: 23,
                  mime_type: "application/pdf",
                  is_private: false,
                  visibility: "PUBLIC",
                  uploader_id: OWNER_ID,
                },
              ],
            };
          }
          if (pid === PRIVATE_PAPER_ID) {
            return {
              rows: [
                {
                  id: PRIVATE_PAPER_ID,
                  title: "Confidential Private Patent Paper",
                  abstract: "Private abstract",
                  authors: ["Bob"],
                  publication_year: 2026,
                  arxiv_id: null,
                  file_path: "uploads/test_private_paper.pdf",
                  file_size_bytes: 24,
                  mime_type: "application/pdf",
                  is_private: true,
                  visibility: "PRIVATE",
                  uploader_id: OWNER_ID,
                },
              ],
            };
          }
          return { rows: [] };
        }

        // Collaborators check
        if (text.includes("paper_collaborators") && text.includes("paper_id = $1")) {
          const pid = params[0];
          const uid = params[1];
          if (pid === PRIVATE_PAPER_ID && uid === COLLABORATOR_ID) {
            return { rows: [{ role: "ANNOTATE" }] };
          }
          return { rows: [] };
        }

        // Default query fallback
        return originalQuery.call(pool, sql, params);
      };
    });

    after(() => {
      pool.query = originalQuery;
      const publicFilePath = path.join(UPLOADS_DIR, "test_public_paper.pdf");
      if (fs.existsSync(publicFilePath)) fs.unlinkSync(publicFilePath);
    });

    it("should reject unauthenticated request with 401", async () => {
      const res = await request(app).get(`/api/papers/${PUBLIC_PAPER_ID}/pdf`);
      assert.equal(res.status, 401);
    });

    it("should allow any authenticated user to stream public paper PDF", async () => {
      const token = tokenFor(STRANGER_ID);
      const res = await request(app)
        .get(`/api/papers/${PUBLIC_PAPER_ID}/pdf`)
        .set("Authorization", `Bearer ${token}`);

      assert.equal(res.status, 200);
      assert.equal(res.headers["content-type"], "application/pdf");
      assert.ok(res.headers["content-disposition"].includes("Public%20Deep%20Learning%20Research"));
      const content = Buffer.isBuffer(res.body) ? res.body.toString() : (res.text || "");
      assert.ok(content.includes("%PDF-1.4 PUBLIC CONTENT"));
    });

    it("should allow request with ?signed=true to receive signed URL or direct stream URL", async () => {
      const token = tokenFor(STRANGER_ID);
      const res = await request(app)
        .get(`/api/papers/${PUBLIC_PAPER_ID}/pdf?signed=true`)
        .set("Authorization", `Bearer ${token}`);

      assert.equal(res.status, 200);
      assert.ok(res.body.url);
      assert.ok(res.body.provider);
      assert.equal(res.body.key, "uploads/test_public_paper.pdf");
    });

    it("should reject unauthorized user (stranger) accessing private paper with 403", async () => {
      const token = tokenFor(STRANGER_ID);
      const res = await request(app)
        .get(`/api/papers/${PRIVATE_PAPER_ID}/pdf`)
        .set("Authorization", `Bearer ${token}`);

      assert.equal(res.status, 403);
      assert.ok(res.body.error.includes("private"));
    });

    it("should allow paper owner to access private paper PDF", async () => {
      const token = tokenFor(OWNER_ID);
      const res = await request(app)
        .get(`/api/papers/${PRIVATE_PAPER_ID}/pdf`)
        .set("Authorization", `Bearer ${token}`);

      // Paper synthesized or served
      assert.equal(res.status, 200);
      assert.equal(res.headers["content-type"], "application/pdf");
    });

    it("should allow approved collaborator to access private paper PDF", async () => {
      const token = tokenFor(COLLABORATOR_ID);
      const res = await request(app)
        .get(`/api/papers/${PRIVATE_PAPER_ID}/pdf`)
        .set("Authorization", `Bearer ${token}`);

      assert.equal(res.status, 200);
      assert.equal(res.headers["content-type"], "application/pdf");
    });

    it("should return 404 for non-existent paper ID", async () => {
      const token = tokenFor(OWNER_ID);
      const res = await request(app)
        .get("/api/papers/99999999-9999-4999-8999-999999999999/pdf")
        .set("Authorization", `Bearer ${token}`);

      assert.equal(res.status, 404);
    });
  });

  describe("6. Paper Deletion Post-Commit Storage Cleanup", () => {
    const DELETE_PAPER_ID = "c3333333-3333-4333-8333-333333333333";
    const deletePdfPath = path.join(UPLOADS_DIR, "delete_test_paper.pdf");
    const deleteAssetDir = path.join(UPLOADS_DIR, "assets", DELETE_PAPER_ID);
    const deleteAssetFile = path.join(deleteAssetDir, "figure_1.png");
    const originalQuery = pool.query;

    before(() => {
      // Create test files
      fs.writeFileSync(deletePdfPath, "%PDF-1.4 TO BE DELETED");
      if (!fs.existsSync(deleteAssetDir)) {
        fs.mkdirSync(deleteAssetDir, { recursive: true });
      }
      fs.writeFileSync(deleteAssetFile, "PNG MOCK DATA");

      pool.query = async (sql, params) => {
        const text = String(sql);

        // User lookup
        if (text.includes("FROM users") && text.includes("WHERE id = $1")) {
          return {
            rows: [
              {
                id: params[0],
                role: "researcher",
                email: "owner@institution.edu",
                is_active: true,
              },
            ],
          };
        }

        // Paper lookup for delete
        if (text.includes("SELECT id, title, uploader_id, file_path") && text.includes("FROM papers WHERE id = $1")) {
          return {
            rows: [
              {
                id: DELETE_PAPER_ID,
                title: "Paper To Delete",
                uploader_id: OWNER_ID,
                file_path: "uploads/delete_test_paper.pdf",
                is_archived: false,
              },
            ],
          };
        }

        // Paper assets lookup
        if (text.includes("FROM paper_assets WHERE paper_id = $1")) {
          return {
            rows: [
              {
                id: "asset-1",
                file_path: `uploads/assets/${DELETE_PAPER_ID}/figure_1.png`,
              },
            ],
          };
        }

        // Delete paper / audit event
        if (text.includes("DELETE FROM papers") || text.includes("INSERT INTO paper_audit_log")) {
          return { rowCount: 1, rows: [] };
        }

        return originalQuery.call(pool, sql, params);
      };
    });

    after(() => {
      pool.query = originalQuery;
      if (fs.existsSync(deletePdfPath)) fs.unlinkSync(deletePdfPath);
      if (fs.existsSync(deleteAssetDir)) fs.rmSync(deleteAssetDir, { recursive: true, force: true });
    });

    it("should delete paper record from database and safely unlink physical PDF and asset files", async () => {
      assert.equal(fs.existsSync(deletePdfPath), true);
      assert.equal(fs.existsSync(deleteAssetFile), true);

      const token = tokenFor(OWNER_ID);
      const res = await request(app)
        .delete(`/api/papers/${DELETE_PAPER_ID}`)
        .set("Authorization", `Bearer ${token}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.message, "Paper deleted successfully.");

      // Verify physical disk cleanup
      assert.equal(fs.existsSync(deletePdfPath), false);
      assert.equal(fs.existsSync(deleteAssetFile), false);
      assert.equal(fs.existsSync(deleteAssetDir), false);
    });

    it("should reject non-owner / unauthorized user from deleting paper with 403", async () => {
      const token = tokenFor(STRANGER_ID);
      const res = await request(app)
        .delete(`/api/papers/${DELETE_PAPER_ID}`)
        .set("Authorization", `Bearer ${token}`);

      assert.equal(res.status, 403);
    });
  });

  describe("7. Storage Migration CLI Parser & Dry-Run Logic", () => {
    it("should parse CLI flags correctly for safe execution", async () => {
      const { parseArgs } = await import("../scripts/migrateStorage.js");
      const defaultOptions = parseArgs();
      assert.equal(defaultOptions.dryRun, true);
    });
  });
});
