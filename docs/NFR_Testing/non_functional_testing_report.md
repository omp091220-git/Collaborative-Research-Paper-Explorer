# Non-Functional Testing — ScholarSphere

The full test matrix is in [non_functional_test_results.csv](./non_functional_test_results.csv).

---

## 1. Environment & Honest Scope Note

- **OS / Runtime:** Windows, Node.js `v24.18.0`
- **Frontend:** React `19.2.8`, Vite `8.3.0` (`8.3.4` build), Tailwind CSS `4.3.3`
- **Backend:** Express `5.3.0`, PostgreSQL (`pg 8.23.1`)
- **What could and could not run live:**
  - `backend/src/test/safetyCheck.js` blocks the full DB-backed `npm test` run when `TEST_DATABASE_URL` is not configured (so it never touches `DATABASE_URL`). Because of that, I ran the **non-DB / mocked unit, controller, middleware, validation, summary, and tag-intelligence suites** directly, plus **live in-process HTTP benchmarks** against `backend/src/app.js`, `npm audit`, `eslint .`, and `vite build`.
  - Requirements that depend on external live infrastructure (100k-row Neon DB queries, live Gemini API latency for 20-page PDFs, 10 Mbps browser network throttling, 250-node WebGL/Canvas FPS in a live browser, and production TLS/AES-256/uptime SLA) are clearly marked as **verified via code/mocked tests + architectural inspection** rather than faked.

---

## 2. Summary Against NFR-01 to NFR-13

### NFR-01 — Auth Latency (`<= 500 ms round-trip time`, HIGH)
- **What I tested:** Ran `sessionExpiration.test.js` (all assertions passed in `1096.05 ms`, verifying JWT/session cookie & idle-window handling) and tested `GET /api/auth/me` with a signed Bearer JWT at concurrency `10`.
- **What I observed:** Without a live PostgreSQL instance (`DATABASE_URL` placeholder), `/api/auth/me` reached the DB lookup and returned `500` in `p50: 225.88 ms` (baseline `/api/health` Express round-trip was `7.20 ms` p50). Full login + OAuth/JWT round-trip under `500 ms` depends on Neon Postgres region latency and cold starts and needs a live staging run to sign off completely.

### NFR-02 — PDF Rendering (`<= 1.5s on 10 Mbps connection`, HIGH)
- **What I tested:** Ran `npm --prefix frontend run build` (`vite build`, completed in `1.13s` across `2,363` modules).
- **What I observed:** `PaperDetailsPage-*.js` is `914.20 kB` (`267.11 kB` gzip) and `pdf.worker.min-*.mjs` is `1,271.91 kB`. Vite itself warns that `PaperDetailsPage` exceeds `500 kB`. On a `10 Mbps` (`~1.25 MB/s`) connection, transferring the uncompressed/worker assets plus fetching a 50-page PDF can push initial viewport render close to or past `1.5s` on a cold cache.
- **Next fix:** Code-split the PDF viewer/annotation canvas out of `PaperDetailsPage` so the page shell loads immediately.

### NFR-03 — Throughput (`<= 30s for a 20-page PDF, 90% of requests`, HIGH)
- **What I tested:** Ran `summaryService.test.js`, `summaryWorker.test.js`, and `summaryRoutes.test.js`.
- **What I observed:** The background worker + bounded request processing + PDF coordinate extraction tests all passed (`62/64` across the summary + tag run; the `2` failures were only the two live-localhost-Postgres checks in `summaryConnectionErrors.test.js`). End-to-end `<= 30s` wall-clock timing on a real 20-page PDF requires a live `GEMINI_API_KEY` + Neon DB run.

### NFR-04 — Tag Search Latency (`<= 300 ms across 100,000 indexed records`, HIGH)
- **What I tested:** Ran `tagIntelligence.test.js` (specifically test `3.9`: `GET /api/tags/search/papers` against NFR-04 `<= 300ms`).
- **What I observed:** Passed in `16.03 ms` under the mocked repository. On the schema side, hierarchical tags and paper-tag assignments use PostgreSQL B-tree/GIN indexes in `backend/migrations/20261024_topic_tags.sql` and `20261026_paper_tags_and_search.sql`, though true 100,000-row query timing still needs a seeded Postgres benchmark.

### NFR-05 — Tag Deduplication Latency (`<= 1.2s per tag evaluation call`, HIGH)
- **What I tested:** Ran `tagDeduplication.test.js` (`19.67 ms` total) and `tagIntelligence.test.js` (test `3.3`: `POST /api/tags/check-duplicate`).
- **What I observed:** Lexical fast-path scoring (Levenshtein, Jaro-Winkler, token-sort ratio, Jaccard token stemming + acronym expansion) and duplicate evaluation passed in `15.66 ms` (`<= 1.2s` target).

### NFR-06 — Concurrency (`>= 500 active users; degradation <= 2x baseline`, MEDIUM)
- **What I tested:** Benchmarked `backend/src/app.js` on `127.0.0.1` at `10` concurrent requests (baseline, `200` total) vs `500` simultaneous connections (`500` total) on `GET /api/health`.
- **What I observed:**
  - **Baseline (10 concurrent):** `200/200` HTTP `200`, `1,234.4 req/s`, `p50: 7.20 ms`, `p95: 13.94 ms`, `max: 15.68 ms`, `0` errors.
  - **Load (500 concurrent):** `244` HTTP `200` (`1,499.3 req/s`, `p50: 164.38 ms`, `p95: 304.79 ms`, `max: 309.40 ms`), and **`256` client socket errors (`ECONNRESET`)**.
- **Takeaway:** A single Node process on localhost with default TCP `backlog` drops connections at 500 simultaneous sockets and `p50` degrades well over `2x` (`7.20 ms -> 164.38 ms`). Production relies on serverless horizontal scaling (Vercel) + connection pooling, or needs clustering/higher `backlog` if self-hosted.

### NFR-07 — Fault Tolerance (`Retries up to 2 times; >= 99.5% error handling`, HIGH)
- **What I tested:** Ran `summaryWorker.test.js`, `summaryService.test.js`, and `summaryConnectionErrors.test.js` (unit checks), and inspected `backend/src/services/summary.service.js`.
- **What I observed:** Retryable Gemini/network/PG errors (`429`, `500`, `503`, `TimeoutError`, `AbortError`) are classified safely, exponential backoff + `Retry-After` hints are bounded, and the UI surfaces `"Summary queued — attempt 1 of 3"` (up to 2 retries after the initial attempt) without deleting the uploaded PDF.

### NFR-08 — Visualization (`>= 45 FPS with up to 250 connected nodes`, MEDIUM)
- **What I tested:** Inspected `frontend/package.json` (`d3: ^7.9.2`) and the citation graph usage in the frontend.
- **What I observed:** Built with D3 (`d3` force layout), but **not runtime-measured** in this pass because capturing actual FPS with 250 connected nodes requires a headless Chromium/Playwright frame-timing trace against a seeded 250-node graph.

### NFR-09 — Data Integrity (`ACID compliant; zero orphaned tags/anchors`, HIGH)
- **What I tested:** Inspected `backend/migrations/*.sql` and ran `productionMigrationGuard.test.js` (`6/6`) + `testDatabaseSafety.test.js` (`9/9`).
- **What I observed:** PostgreSQL migrations enforce `REFERENCES ... ON DELETE CASCADE` across `papers`, `annotations`, `paper_tag_assignments`, `paper_summary_cache`, `discussion_threads`, and `paper_collaborators`, and `topic_tags.parent_id` uses `ON DELETE RESTRICT` to prevent orphaned child tags.

### NFR-10 — Cost Efficiency (`100% cache hit on identical SHA-256 hashes`, MEDIUM)
- **What I tested:** Inspected `backend/src/services/summary.service.js` (line `198`: `createHash('sha256').update(buffer).digest('hex')`) and ran `summaryWorker.test.js` and `tagIntelligence.test.js` (test `3.4`).
- **What I observed:** Both `duplicate PDFs bypass extraction and AI using cached sections` (`1.15 ms`) and repeat tag deduplication cache hits (`15.38 ms`) passed.

### NFR-11 — Security (`TLS 1.3 in transit; AES-256 at rest`, HIGH)
- **What I tested:** Tested auth guards (`401`), `1 MB` JSON body limit (`413`), CORS headers, `rateLimiter.test.js` (`5/5`), `studentAuthorization.test.js` (`16/16`), `validation.test.js`, HTTP response headers on `app.js`, and `npm audit` on both `backend` and `frontend`.
- **What I observed (Gaps Found):**
  - Auth, RBAC, rate limiting, strong password policy, and payload limits all passed.
  - **Missing HTTP security headers in Express:** `app.js` sends `x-powered-by: Express` and does not set `x-content-type-options`, `x-frame-options`, or `strict-transport-security` itself (needs `helmet()`).
  - **`npm audit` findings:** Backend has `6` vulnerabilities (`5` moderate, `1` high in `body-parser`); Frontend has `7` vulnerabilities (`3` moderate, `3` high in `react-router` / `react-router-dom` / `follow-redirects`, `1` critical in `cross-spawn`).
  - TLS 1.3 in transit and AES-256 at rest are provided by the hosting/storage providers (Vercel, Neon PostgreSQL, S3/ImageKit), not enforced by Express locally.

### NFR-12 — Availability (`>= 99.0% uptime, excluding maintenance`, MEDIUM)
- **What I tested:** Verified `/health` & `/api/health` endpoints (`300/300` HTTP `200`), unknown route `404` JSON fallback, and DB connection error recovery tests (`summaryConnectionErrors.test.js` unit tests).
- **What I observed:** Health checks and graceful error handlers work cleanly; actual `>= 99.0%` uptime can only be measured over time via external uptime monitoring in production.

### NFR-13 — Data Governance (`Complete purge from S3/DB within 24 hours`, HIGH)
- **What I tested:** Searched all `router.delete` endpoints across `backend/src/routes/*.js`.
- **What I observed (Gap Found):** Users **can** delete uploaded papers (`paper.routes.js`), posts (`post.routes.js`), annotations, and tags (`ON DELETE CASCADE`), **but there is no `DELETE /api/users/me` or account deletion endpoint** in `auth.routes.js` or `userAccount.routes.js`. Permanent self-service account purge is currently missing and needs to be implemented.

---

## 3. Additional Code Quality & Reliability Checks

- **Frontend ESLint (`npm --prefix frontend run lint`):** Passed (`0` errors).
- **Non-DB Backend Suite (`10` test files):** `138 / 138` tests passed across `31` suites in `4.47s`.
