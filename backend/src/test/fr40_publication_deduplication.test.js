import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = process.env.JWT_SECRET || "fr40_test_secret_key";
process.env.NODE_ENV = "test";

import {
  DUPLICATE_CLASSIFICATION,
  normalizeDoi,
  normalizeArxivId,
  normalizeTitle,
  extractAuthorLastNames,
  classifyPublicationPair,
  checkPublicationDuplicates,
  _setDedupRepoForTesting,
  _resetDedupRepoForTesting,
} from "../services/publicationDeduplication.service.js";
import paperRoutes from "../routes/paper.routes.js";

const USER_ID = "11111111-1111-4111-8111-111111111111";

function makeToken(userId = USER_ID) {
  return jwt.sign({ id: userId, role: "RESEARCHER" }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });
}

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/papers", paperRoutes);
  app.use((err, _req, res, _next) => {
    res.status(err.statusCode || 500).json({ error: err.message });
  });
  return app;
}

async function request(app, method, path, { body, token } = {}) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, body: json };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("FR-40: normalizeDoi handles case, URLs, prefixes, and trailing punctuation", () => {
  assert.equal(normalizeDoi("https://doi.org/10.1000/XYZ.123."), "10.1000/xyz.123");
  assert.equal(normalizeDoi("doi: 10.1000/XYZ.123;"), "10.1000/xyz.123");
  assert.equal(normalizeDoi("http://dx.doi.org/10.1000/xyz.123,"), "10.1000/xyz.123");
  assert.equal(normalizeDoi(""), null);
});

test("FR-40: normalizeArxivId extracts base and version from URLs and IDs", () => {
  assert.deepEqual(normalizeArxivId("https://arxiv.org/abs/2301.00001v2"), {
    baseId: "2301.00001",
    version: "v2",
    fullId: "2301.00001v2",
  });
  assert.deepEqual(normalizeArxivId("arXiv:1706.03762"), {
    baseId: "1706.03762",
    version: null,
    fullId: "1706.03762",
  });
  assert.equal(normalizeArxivId(""), null);
});

test("FR-40: classifyPublicationPair returns CONFIRMED_DUPLICATE for matching normalized DOIs", () => {
  const res = classifyPublicationPair(
    { doi: "https://doi.org/10.1145/12345.67890", title: "Paper A" },
    { doi: "10.1145/12345.67890", title: "Paper A (Preprint)" }
  );
  assert.equal(res.classification, DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE);
});

test("FR-40: classifyPublicationPair returns CONFIRMED_DUPLICATE for identical arXiv version and PROBABLE_DUPLICATE for different versions", () => {
  const sameVer = classifyPublicationPair(
    { arxiv_id: "2301.00001v2" },
    { arxiv_id: "https://arxiv.org/abs/2301.00001v2" }
  );
  assert.equal(sameVer.classification, DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE);

  const diffVer = classifyPublicationPair(
    { arxiv_id: "2301.00001v1" },
    { arxiv_id: "2301.00001v2" }
  );
  assert.equal(diffVer.classification, DUPLICATE_CLASSIFICATION.PROBABLE_DUPLICATE);
});

test("FR-40: classifyPublicationPair returns NOT_DUPLICATE when DOIs explicitly conflict", () => {
  const res = classifyPublicationPair(
    {
      doi: "10.1000/111",
      title: "Attention Is All You Need",
      authors: ["Ashish Vaswani"],
      publication_year: 2017,
    },
    {
      doi: "10.1000/222",
      title: "Attention Is All You Need",
      authors: ["Ashish Vaswani"],
      publication_year: 2017,
    }
  );
  assert.equal(res.classification, DUPLICATE_CLASSIFICATION.NOT_DUPLICATE);
});

test("FR-40: classifyPublicationPair matches normalized title + author last-name + year", () => {
  const res = classifyPublicationPair(
    {
      title: "Deep Residual Learning for Image Recognition!",
      authors: ["Kaiming He", "Xiangyu Zhang"],
      publication_year: 2016,
    },
    {
      title: "deep residual learning for image recognition",
      authors: ["Kaiming He", "Shaoqing Ren"],
      publication_year: 2016,
    }
  );
  assert.equal(res.classification, DUPLICATE_CLASSIFICATION.PROBABLE_DUPLICATE);
});

test("FR-40: classifyPublicationPair rejects similar title with different authors or lowers confidence for conflicting years", () => {
  const diffAuthors = classifyPublicationPair(
    { title: "Survey on Graph Neural Networks", authors: ["Alice Smith"], publication_year: 2022 },
    { title: "Survey on Graph Neural Networks", authors: ["Bob Jones"], publication_year: 2022 }
  );
  assert.equal(diffAuthors.classification, DUPLICATE_CLASSIFICATION.NOT_DUPLICATE);

  const diffYears = classifyPublicationPair(
    { title: "Survey on Graph Neural Networks", authors: ["Alice Smith"], publication_year: 2018 },
    { title: "Survey on Graph Neural Networks", authors: ["Alice Smith"], publication_year: 2024 }
  );
  assert.equal(diffYears.classification, DUPLICATE_CLASSIFICATION.POSSIBLE_DUPLICATE);
});

test("FR-40: checkPublicationDuplicates handles missing metadata, multiple candidates, and is non-destructive", async () => {
  _setDedupRepoForTesting({
    findAccessiblePlatformPapers: async () => [
      {
        id: "paper-1",
        title: "Attention Is All You Need",
        authors: ["Ashish Vaswani"],
        publication_year: 2017,
        doi: "10.5555/3295222.3295349",
        arxiv_id: "1706.03762",
        visibility: "PUBLIC",
      },
      {
        id: "paper-2",
        title: "Attention Is All You Need",
        authors: ["Ashish Vaswani"],
        publication_year: 2017,
        doi: null,
        arxiv_id: null,
        visibility: "PUBLIC",
      },
    ],
    findUserExternalPublications: async () => [],
  });

  try {
    const emptyRes = await checkPublicationDuplicates({});
    assert.equal(emptyRes.classification, DUPLICATE_CLASSIFICATION.NOT_DUPLICATE);
    assert.deepEqual(emptyRes.matches, []);

    const multiRes = await checkPublicationDuplicates({
      doi: "https://doi.org/10.5555/3295222.3295349",
      title: "Attention Is All You Need",
      authors: ["Ashish Vaswani"],
      publication_year: 2017,
    });
    assert.equal(multiRes.classification, DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE);
    assert.equal(multiRes.has_confirmed_duplicate, true);
    assert.equal(multiRes.matches.length, 2);
    assert.equal(multiRes.matches[0].classification, DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE);
  } finally {
    _resetDedupRepoForTesting();
  }
});

test("FR-40: POST /api/papers/check-duplicates requires auth and returns 200 with matches", async () => {
  const app = makeApp();

  const unauth = await request(app, "POST", "/api/papers/check-duplicates", {
    body: { doi: "10.1000/test" },
  });
  assert.equal(unauth.status, 401);

  _setDedupRepoForTesting({
    findAccessiblePlatformPapers: async () => [
      {
        id: "paper-1",
        title: "Test Paper",
        authors: ["Jane Doe"],
        publication_year: 2024,
        doi: "10.1000/test",
        arxiv_id: null,
        visibility: "PUBLIC",
      },
    ],
    findUserExternalPublications: async () => [],
  });

  try {
    const res = await request(app, "POST", "/api/papers/check-duplicates", {
      token: makeToken(),
      body: { doi: "https://doi.org/10.1000/TEST" },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.classification, DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE);
    assert.equal(res.body.has_confirmed_duplicate, true);
    assert.equal(res.body.matches.length, 1);
  } finally {
    _resetDedupRepoForTesting();
  }
});
