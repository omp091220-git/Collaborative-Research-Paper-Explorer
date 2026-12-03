/**
 * extractionRegression.test.js
 *
 * Regression tests for the "every uploaded paper fails extraction after 3 attempts" bug
 * and the surrounding retry / storage behaviour.
 *
 *  1. atomicPersistence must call storageService.uploadFile(options, key) with an options
 *     OBJECT (it used to pass a bare path string, which made every cloud upload throw).
 *  2. A single failing image upload must not discard the whole extraction (partial result).
 *  3. If every upload fails the job fails with a retryable error and cloud objects are rolled back.
 *  4. withRetry: transient vs permanent errors, Retry-After, attempt history.
 *  5. ImageKit driver: extracted assets are uploaded into a per-paper folder (no collisions).
 *  6. Job-processor source regression: `tempCloudPdfPath` must be visible to `finally`.
 */

import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { commitExtractionJobTransaction } from "../workers/atomicPersistence.js";
import { storageService, ImageKitStorageDriver } from "../services/storage.service.js";
import { withRetry, isTransientError, parseRetryAfterMs } from "../utils/retry.js";
import { toPublicStatus, sanitizeErrorMessage } from "../utils/jobPresentation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const IDS = {
  job: "11111111-1111-4111-8111-111111111111",
  paper: "22222222-2222-4222-8222-222222222222",
  lease: "33333333-3333-4333-8333-333333333333",
};

function makeStagedAssets(count) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "regress-"));
  const staging = path.join(dir, "staging", IDS.job, "att-1");
  fs.mkdirSync(staging, { recursive: true });
  const assets = [];
  for (let i = 1; i <= count; i += 1) {
    const filename = `figure_p1_${i}.png`;
    const stagedFilePath = path.join(staging, filename);
    fs.writeFileSync(stagedFilePath, `png-${i}`);
    assets.push({
      filename,
      stagedFilePath,
      assetType: "figure",
      pageNumber: 1,
      assetOrder: i,
      fileSizeBytes: 5,
      mimeType: "image/png",
    });
  }
  return { dir, assets, canonicalBaseDir: path.join(dir, "canonical"), stagingBaseDir: path.join(dir, "staging") };
}

function makeClient(log) {
  return {
    query: async (sql, params) => {
      log.push({ sql: sql.trim(), params });
      if (/^(BEGIN|COMMIT|ROLLBACK)/.test(sql.trim())) return { rowCount: 1, rows: [] };
      if (sql.includes("SELECT id FROM paper_extraction_jobs")) return { rowCount: 1, rows: [{ id: IDS.job }] };
      if (sql.includes("INSERT INTO paper_assets")) return { rowCount: 1, rows: [{ id: `asset-${params[5]}`, file_path: params[5] }] };
      if (sql.includes("UPDATE paper_extraction_jobs")) return { rowCount: 1, rows: [{ id: IDS.job }] };
      return { rowCount: 0, rows: [] };
    },
  };
}

function makeFakeDriver({ failFor = () => false } = {}) {
  const calls = { upload: [], deleted: [] };
  return {
    calls,
    getProviderName: () => "imagekit",
    async uploadFile(options, key) {
      // The contract that was violated: options must be an object carrying the source.
      assert.equal(typeof options, "object", "uploadFile first argument must be an options object");
      assert.ok(options.localFilePath || options.buffer || options.stream, "options must carry a data source");
      assert.equal(typeof key, "string");
      if (failFor(key)) {
        const e = new Error("ImageKit exploded");
        e.status = 400; // permanent -> no inner retry delay in the test
        throw e;
      }
      calls.upload.push({ options, key });
      return { key: `/papers/${key}`, fileId: `fid-${calls.upload.length}`, url: "https://ik.example/x" };
    },
    async deleteFiles(items) {
      calls.deleted.push(...items);
      return true;
    },
    async deleteFile() {
      return true;
    },
  };
}

describe("atomicPersistence cloud upload contract (root-cause regression)", () => {
  afterEach(() => storageService.resetDriver());

  it("uploads every extracted asset using an options object and commits", async () => {
    const { dir, assets, canonicalBaseDir, stagingBaseDir } = makeStagedAssets(2);
    const driver = makeFakeDriver();
    storageService.setDriverForTesting("imagekit", driver);
    const log = [];
    try {
      const result = await commitExtractionJobTransaction({
        client: makeClient(log),
        paperId: IDS.paper,
        jobId: IDS.job,
        leaseToken: IDS.lease,
        assets,
        attemptId: "att-1",
        stagingBaseDir,
        canonicalBaseDir,
      });
      assert.equal(result.assetsCount, 2);
      assert.equal(driver.calls.upload.length, 2);
      assert.equal(driver.calls.upload[0].options.contentType, "image/png");
      assert.ok(driver.calls.upload[0].key.startsWith(`uploads/assets/${IDS.paper}/${IDS.job}/att-1/`));
      assert.ok(log.some((q) => q.sql.startsWith("COMMIT")));
      // A fully successful job records no error note (=> reported as "completed", not "partial").
      const complete = log.find((q) => q.sql.includes("SET status = 'completed'"));
      assert.equal(complete.params[3], null);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps the extraction when ONE image fails to upload (partial result)", async () => {
    const { dir, assets, canonicalBaseDir, stagingBaseDir } = makeStagedAssets(3);
    const driver = makeFakeDriver({ failFor: (key) => key.endsWith("figure_p1_2.png") });
    storageService.setDriverForTesting("imagekit", driver);
    const log = [];
    try {
      const result = await commitExtractionJobTransaction({
        client: makeClient(log),
        paperId: IDS.paper,
        jobId: IDS.job,
        leaseToken: IDS.lease,
        assets,
        attemptId: "att-1",
        stagingBaseDir,
        canonicalBaseDir,
      });
      assert.equal(result.assetsCount, 2);
      assert.equal(result.skippedAssets.length, 1);
      const complete = log.find((q) => q.sql.includes("SET status = 'completed'"));
      assert.match(complete.params[3], /^Partial: 1 of 3/);
      assert.equal(toPublicStatus({ status: "completed", error_message: complete.params[3] }), "partial");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("fails retryably and cleans up cloud objects when ALL uploads fail", async () => {
    const { dir, assets, canonicalBaseDir, stagingBaseDir } = makeStagedAssets(2);
    // First upload succeeds, then everything fails -> still "all failed"? No: one succeeded.
    // So make every upload fail:
    const driver = makeFakeDriver({ failFor: () => true });
    storageService.setDriverForTesting("imagekit", driver);
    const log = [];
    try {
      await assert.rejects(
        commitExtractionJobTransaction({
          client: makeClient(log),
          paperId: IDS.paper,
          jobId: IDS.job,
          leaseToken: IDS.lease,
          assets,
          attemptId: "att-1",
          stagingBaseDir,
          canonicalBaseDir,
        }),
        (err) => err.code === "ASSET_UPLOAD_FAILED" && err.retryable === true
      );
      assert.ok(log.some((q) => q.sql.startsWith("ROLLBACK")));
      assert.ok(!log.some((q) => q.sql.startsWith("COMMIT")));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rolls back already-uploaded cloud objects if the transaction later fails", async () => {
    const { dir, assets, canonicalBaseDir, stagingBaseDir } = makeStagedAssets(1);
    const driver = makeFakeDriver();
    storageService.setDriverForTesting("imagekit", driver);
    const log = [];
    const client = makeClient(log);
    const base = client.query;
    client.query = async (sql, params) => {
      if (sql.includes("INSERT INTO paper_assets")) throw new Error("db down");
      return base(sql, params);
    };
    try {
      await assert.rejects(
        commitExtractionJobTransaction({
          client,
          paperId: IDS.paper,
          jobId: IDS.job,
          leaseToken: IDS.lease,
          assets,
          attemptId: "att-1",
          stagingBaseDir,
          canonicalBaseDir,
        }),
        /db down/
      );
      assert.equal(driver.calls.deleted.length, 1);
      assert.equal(driver.calls.deleted[0].fileId, "fid-1");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("withRetry", () => {
  const noSleep = async () => {};

  it("retries transient errors up to 3 attempts total", async () => {
    let calls = 0;
    const out = await withRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw Object.assign(new Error("503"), { status: 503 });
        return "done";
      },
      { sleep: noSleep }
    );
    assert.equal(out, "done");
    assert.equal(calls, 3);
  });

  it("does not retry permanent errors", async () => {
    let calls = 0;
    await assert.rejects(
      withRetry(
        async () => {
          calls += 1;
          throw Object.assign(new Error("forbidden"), { status: 403 });
        },
        { sleep: noSleep }
      ),
      (err) => err.attemptsMade === 1
    );
    assert.equal(calls, 1);
  });

  it("exposes every attempt's error and honours Retry-After", async () => {
    const delays = [];
    let calls = 0;
    await assert.rejects(
      withRetry(
        async () => {
          calls += 1;
          throw Object.assign(new Error(`fail ${calls}`), { status: 429, headers: { "retry-after": "2" } });
        },
        { sleep: async (ms) => delays.push(ms), random: () => 0 }
      ),
      (err) => err.attemptHistory.length === 3 && err.message === "fail 3"
    );
    assert.deepEqual(delays, [2000, 2000]);
  });

  it("classifies errors and parses Retry-After", () => {
    assert.equal(isTransientError(Object.assign(new Error("x"), { code: "ECONNRESET" })), true);
    assert.equal(isTransientError(Object.assign(new Error("x"), { status: 404 })), false);
    assert.equal(parseRetryAfterMs("5"), 5000);
  });
});

describe("public job presentation", () => {
  it("maps internal job state to accurate public statuses", () => {
    assert.equal(toPublicStatus({ status: "pending", attempts: 0 }), "queued");
    assert.equal(toPublicStatus({ status: "pending", attempts: 2 }), "retrying");
    assert.equal(toPublicStatus({ status: "processing", attempts: 1 }), "processing");
    assert.equal(toPublicStatus({ status: "failed", attempts: 3 }), "failed");
    assert.equal(toPublicStatus({ status: "completed", error_message: null }), "completed");
  });

  it("strips paths and URLs from error text shown to users", () => {
    const msg = sanitizeErrorMessage("ENOENT /var/task/backend/src/a.js at https://ik.io/x?sig=abc C:\\Users\\me\\f.pdf");
    assert.doesNotMatch(msg, /\/var\/task|https:|Users/);
  });
});

describe("ImageKit driver asset folder layout", () => {
  function makeDriver() {
    const uploads = [];
    const client = {
      files: {
        upload: async (params) => {
          uploads.push(params);
          return { fileId: "abc", url: "https://ik.example/f", filePath: `${params.folder}/${params.fileName}`, size: 1 };
        },
      },
    };
    const driver = new ImageKitStorageDriver(
      { publicKey: "pub", privateKey: "priv", urlEndpoint: "https://ik.example/t", folder: "/papers" },
      client
    );
    return { driver, uploads };
  }

  it("places extracted assets in a per-paper folder so same-named figures cannot collide", async () => {
    const { driver, uploads } = makeDriver();
    const key = `uploads/assets/${IDS.paper}/${IDS.job}/att-1/figure_p1_1.png`;
    await driver.uploadFile({ buffer: Buffer.from("x"), contentType: "image/png" }, key);
    assert.equal(uploads[0].folder, `/papers/assets/${IDS.paper}/${IDS.job}/att-1`);
    assert.equal(uploads[0].fileName, "figure_p1_1.png");
    // ...and later reads resolve to exactly where it was uploaded.
    assert.equal(driver._normalizeImageKitFilePath(key), `/papers/assets/${IDS.paper}/${IDS.job}/att-1/figure_p1_1.png`);
  });

  it("keeps PDFs in the configured base folder", async () => {
    const { driver, uploads } = makeDriver();
    await driver.uploadFile({ buffer: Buffer.from("%PDF-"), contentType: "application/pdf" }, "uploads/abc.pdf");
    assert.equal(uploads[0].folder, "/papers");
  });
});

describe("extractionJobProcessor source regression", () => {
  it("declares tempCloudPdfPath outside the try block so `finally` can read it", () => {
    const src = fs
      .readFileSync(path.resolve(__dirname, "../workers/extractionJobProcessor.js"), "utf8")
      .replace(/\r\n/g, "\n");
    const declIdx = src.indexOf("let tempCloudPdfPath");
    const tryIdx = src.indexOf("  try {\n    // Register cancel handler");
    assert.ok(declIdx > -1, "tempCloudPdfPath declaration missing");
    assert.ok(tryIdx > -1, "try block marker not found");
    assert.ok(declIdx < tryIdx, "tempCloudPdfPath must be declared before the try block");
  });
});
