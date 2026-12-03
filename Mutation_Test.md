# Mutation Testing Report — Collaborative Research Paper Explorer

## 1. Purpose

Conventional line and branch coverage only tell us whether a line of code was executed during a test run—they do not check whether the assertions actually verify the result. I ran mutation testing on **Collaborative Research Paper Explorer** to measure how effective the test suite is at catching small, realistic faults (mutants) injected into the production code, and to add targeted unit tests where surviving mutants exposed weak or missing assertions.

---

## 2. Technologies and Tools Used

- **Runtime:** Node.js `v22.23.5` (ES Modules)
- **Test Runner & Assertions:** Node.js built-in `node:test` and `node:assert/strict` (plus `supertest` for HTTP integration tests)
- **Code Coverage:** Node.js built-in `--experimental-test-coverage`
- **Mutation Testing Framework:** Stryker Mutator (`@stryker-mutator/core` `^10.0.0`, `@stryker-mutator/tap-runner` `^10.0.0`)
- **Frontend Build / Lint:** Vite `8.3.4`, ESLint `10.10.0`, React `19.2.8`
- **Database (Integration Tests):** Local PostgreSQL (`research_explorer_test` allowlisted in `backend/src/test/safetyCheck.js`)

---

## 3. Types of Mutations Applied

Stryker's JavaScript instrumenter injected mutants across the following categories:

- **Arithmetic & Assignment Operators:** `+` / `-` / `*` / `/`, `+=` / `-=`, `++` / `--`
- **Relational & Equality Operators:** `<` / `<=` / `>` / `>=`, `===` / `!==`
- **Logical Operators:** `&&` / `||` / `??`, negation removal (`!x` -> `x`)
- **Boolean & Conditional Modifications:** forcing `if (...)` / ternary conditions to `true` or `false`
- **Block Statement Removal:** replacing function/if/catch bodies with `{}`
- **String & Array/Object Literals:** replacing strings with `""` or `"Stryker was here!"`, arrays with `[]`, objects with `{}`
- **Method & Regex Mutations:** removing `.trim()`, `.toLowerCase()`, swapping `Math.max` / `Math.min`, removing regex anchors (`^`, `$`) or quantifiers (`+`)
- **Optional Chaining:** removing `?.` (e.g., `req.cookies?.token` -> `req.cookies.token`)

---

## 4. How to Install and Run

### Install Dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### Run Backend Test Suite & Coverage

```bash
cd backend
npm test
# With conventional code coverage:
node --import ./src/test/setup.js --test --test-concurrency=1 --experimental-test-coverage
```

### Run Frontend Checks & Utility Unit Tests

```bash
cd frontend
npm run lint
npm run build
node --test --experimental-test-coverage src/test/utils.test.js
```

### Run Mutation Testing

**Backend (40 modules):**

```bash
cd backend
npx stryker run
```

**Frontend (3 pure utility modules):**

```bash
cd frontend
node ../backend/node_modules/@stryker-mutator/core/bin/stryker.js run
```

---

## 5. Initial vs. Final Results

### 5.1 Full Backend Test Suite & Coverage

| Metric | Baseline | Final |
|---|---:|---:|
| Total Tests | 1,683 (294 suites) | **1,707** (303 suites) |
| Passed | 1,670 | **1,694** |
| Failed | 0 | **0** |
| Skipped | 13 | **13** |
| Line Coverage | 89.08% | **88.73%** |
| Branch Coverage | 82.15% | **82.56%** |
| Function Coverage | 92.17% | **91.82%** |

*Note:* All 13 skipped tests are optional local-PDF regression tests in `fr09RealPdfRegression.test.js` that require sample PDFs not checked into the repository.

### 5.2 Backend Mutation Testing (40 Modules, 8,160 Mutants)

Stryker computes total mutation score as:

$$\text{Mutation Score} = \frac{\text{Killed} + \text{Timed Out}}{\text{Total Mutants} - \text{Errors}} \times 100$$

| Metric | Initial (40 Modules) | Final (40 Modules) | Change |
|---|---:|---:|---:|
| Mutation Score (total) | 68.87% | **71.28%** | +2.41% |
| Mutation Score (covered) | 75.32% | **77.51%** | +2.19% |
| Killed | 5,519 | **5,714** | +195 |
| Timed Out | 100 | **101** | +1 |
| Survived | 1,841 | **1,687** | -154 |
| No Coverage | 699 | **656** | -43 |
| Errors | 1 | **2** | +1 |

### 5.3 Frontend Utility Mutation Testing (3 Modules, 363 Mutants)

| Metric | Initial | Final | Change |
|---|---:|---:|---:|
| Mutation Score (total) | 64.74% | **94.77%** | +30.03% |
| Mutation Score (covered) | 67.72% | **96.90%** | +29.18% |
| Killed | 235 | **344** | +109 |
| Timed Out | 0 | **0** | 0 |
| Survived | 112 | **11** | -101 |
| No Coverage | 16 | **8** | -8 |
| Errors | 0 | **0** | 0 |

---

## 6. Module-by-Module Mutation Results

### 6.1 Backend (40 Modules)

| Module | Initial Score | Final Score | Killed | Timeout | Survived | No Cov | Errors |
|---|---:|---:|---:|---:|---:|---:|---:|
| `middleware/errorHandler.js` | 68.42% | **100.00%** | 19 | 0 | 0 | 0 | 0 |
| `utils/pgClientErrors.js` | 46.67% | **100.00%** | 30 | 0 | 0 | 0 | 0 |
| `utils/paperTagAssignmentValidation.js` | 100.00% | **100.00%** | 106 | 0 | 0 | 0 | 0 |
| `utils/postValidation.js` | 100.00% | **100.00%** | 331 | 0 | 0 | 0 | 0 |
| `utils/validation.js` | 99.33% | **99.33%** | 442 | 0 | 3 | 0 | 0 |
| `utils/tagValidation.js` | 99.02% | **99.02%** | 303 | 0 | 3 | 0 | 0 |
| `middleware/rateLimiter.js` | 98.68% | **98.68%** | 75 | 0 | 1 | 0 | 0 |
| `services/paperPermission.service.js` | 98.67% | **98.67%** | 148 | 0 | 2 | 0 | 0 |
| `utils/directMessageValidation.js` | 98.61% | **98.61%** | 142 | 0 | 2 | 0 | 0 |
| `utils/groupValidation.js` | 97.79% | **97.79%** | 177 | 0 | 4 | 0 | 0 |
| `utils/retry.js` | 97.67% | **97.67%** | 168 | 0 | 2 | 2 | 0 |
| `utils/roles.js` | 96.55% | **96.55%** | 84 | 0 | 2 | 1 | 0 |
| `middleware/authorize.js` | 96.25% | **96.25%** | 77 | 0 | 3 | 0 | 0 |
| `utils/jobPresentation.js` | 77.36% | **96.23%** | 51 | 0 | 2 | 0 | 0 |
| `utils/tagIntelligenceValidation.js` | 96.14% | **96.14%** | 249 | 0 | 10 | 0 | 0 |
| `utils/pdfValidator.js` | 91.43% | **94.29%** | 33 | 0 | 2 | 0 | 0 |
| `utils/summaryRetry.js` | 93.55% | **93.55%** | 29 | 0 | 2 | 0 | 0 |
| `utils/jwt.js` | 85.71% | **92.86%** | 26 | 0 | 2 | 0 | 0 |
| `middleware/authenticate.js` | 40.00% | **91.82%** | 101 | 0 | 7 | 2 | 0 |
| `services/tagDeduplication.service.js` | 91.10% | **91.10%** | 297 | 0 | 28 | 1 | 0 |
| `utils/embedding.js` | 67.51% | **90.85%** | 246 | 42 | 29 | 0 | 0 |
| `utils/mentionHelper.js` | 82.28% | **89.87%** | 71 | 0 | 8 | 0 | 0 |
| `utils/imageDeduplicator.js` | 71.88% | **71.88%** | 69 | 0 | 18 | 9 | 0 |
| `utils/stringSimilarity.js` | 61.76% | **70.22%** | 183 | 8 | 81 | 0 | 0 |
| `controllers/directMessage.controller.js` | 69.49% | **69.49%** | 41 | 0 | 8 | 10 | 0 |
| `utils/regionCropper.js` | 66.81% | **67.24%** | 156 | 0 | 68 | 8 | 0 |
| `workers/leaseHeartbeat.js` | 65.31% | **65.31%** | 60 | 4 | 32 | 2 | 0 |
| `controllers/paperAsset.controller.js` | 63.38% | **63.38%** | 45 | 0 | 11 | 15 | 1 |
| `services/directMessage.service.js` | 63.33% | **63.33%** | 76 | 0 | 28 | 16 | 0 |
| `utils/assetStagingManager.js` | 63.33% | **63.33%** | 228 | 0 | 80 | 52 | 0 |
| `scripts/productionMigrationGuard.js` | 62.81% | **62.81%** | 76 | 0 | 41 | 4 | 0 |
| `utils/pixelDecoder.js` | 61.54% | **61.73%** | 197 | 3 | 75 | 49 | 1 |
| `utils/pageGeometryExtractor.js` | 57.46% | **57.46%** | 440 | 3 | 225 | 103 | 0 |
| `workers/orphanRecoveryManager.js` | 56.13% | **56.13%** | 87 | 0 | 55 | 13 | 0 |
| `utils/captionDetector.js` | 55.53% | **55.53%** | 285 | 6 | 220 | 13 | 0 |
| `workers/summaryWorker.js` | 51.43% | **51.43%** | 36 | 0 | 17 | 17 | 0 |
| `workers/extractionSupervisor.js` | 45.63% | **45.63%** | 41 | 32 | 70 | 17 | 0 |
| `utils/figureTableRegionDetector.js` | 42.78% | **42.78%** | 397 | 3 | 472 | 63 | 0 |
| `controllers/group.controller.js` | 34.74% | **34.74%** | 33 | 0 | 12 | 50 | 0 |
| `services/group.service.js` | 17.88% | **17.88%** | 59 | 0 | 62 | 209 | 0 |

### 6.2 Frontend (3 Pure Utility Modules)

| Module | Initial Score | Final Score | Killed | Survived | No Cov |
|---|---:|---:|---:|---:|---:|
| `utils/constants.js` | 38.18% | **100.00%** | 55 | 0 | 0 |
| `utils/formatters.js` | 84.68% | **94.59%** | 105 | 3 | 3 |
| `utils/permissionHelpers.js` | 60.91% | **93.40%** | 184 | 8 | 5 |

---

## 7. Improvements Made to the Test Suite

No production source files were modified. All improvements were made in test and configuration files:

1. **Added `backend/src/test/pureUtilsUnit.test.js` (21 unit tests across 9 suites):**
   - Tested `embedding.js` (`stemWord` suffix rules, `cosineSimilarity` bounds and calibration, `generateTextEmbedding` normalization and all 79 `STOP_WORDS`).
   - Tested `stringSimilarity.js` (`calculateLevenshtein`, `calculateJaroWinkler` exact floating-point outputs, `calculateTokenSortRatio`, `computeLexicalScore` exact/synonym/stem/lexical branches).
   - Tested `jobPresentation.js` (`sanitizeErrorMessage` URL/path/stack-trace stripping and 1500-char cap, `toPublicStatus` mapping).
   - Tested `pgClientErrors.js` (all 18 transient/PG connection error codes and `observePgClient` single-listener state).
   - Tested `summaryRetry.js` (`parseSummaryRetryAfter` numeric/date/clamping, `summaryRetryDelay` backoff + jitter).
   - Tested `mentionHelper.js` (`extractMentions`, `computeMentionDiff`, `resolveMentionedUsers` with stubbed DB client, `formatSnippet`).
   - Tested `pdfValidator.js` (`isValidPdf` for Buffers, Uint8Arrays, valid/invalid/missing file paths).
   - Tested `errorHandler.js` (`headersSent` delegation, 500 masking + `console.error`, 4xx message passthrough).
   - Tested `jwt.js` (`getValidatedJwtSecret` missing/blank/test/production-length validation).
2. **Extended `backend/src/test/authMiddleware.test.js`:**
   - Added tests for non-Bearer `Authorization` headers, whitespace trimming, missing `req.cookies`/`req.headers`, `_id` <-> `id` normalization, rolling `res.cookie` refresh (dev vs. production `secure` flag), `SESSION_REVOKED`, and `SESSION_IDLE_TIMEOUT` with `res.clearCookie` verification. This raised `authenticate.js` from **40.00% to 91.82%**.
3. **Added `frontend/src/test/utils.test.js` (10 unit tests across 3 suites):**
   - Full object assertions for `constants.js`, boundary checks for `formatters.js`, and role/permission matrix checks for `permissionHelpers.js`.
4. **Updated `backend/stryker.config.mjs` and created `frontend/stryker.config.mjs`:**
   - Expanded backend Stryker scope from 13 files to 40 files across 30 unit test files, with JSON and HTML reporters enabled.

---

## 8. Equivalent Mutants, Findings, and Limitations

- **Frontend Equivalent / Unreachable Mutants:** In `formatters.js`, `if (!bytes || bytes === 0)` -> `if (!bytes || false)`, `decimals < 0 ? 0 : decimals` -> `decimals <= 0 ? 0 : decimals`, and `split(/\s+/)` -> `split(/\s/)` (when followed by `parts[0][0] + parts[parts.length - 1][0]`) are equivalent, and the `catch {}` blocks around `new Date()` are unreachable in standard JS. In `permissionHelpers.js`, `isPrivate && isRestrictedPrivate` -> `false` is equivalent because `currentPermission` remains `undefined` either way before the `isPrivate && !currentPermission` check.
- **Excluded Backend Modules:**
  - `src/services/summary.service.js` was excluded from the Stryker sandbox run because `summaryService.test.js` resolves relative paths against `../uploads/` outside `backend/.stryker-tmp/`.
  - Database-coupled repositories, Express route wiring, and `pg` integration tests (e.g., `src/repositories/*`, `src/routes/*`, and DB-backed controllers/services) were not run inside Stryker because Stryker's sandboxed `tap-runner` executes tests in isolated temp copies where running full sequential PostgreSQL integration suites per mutant (170s+ per mutant) is impractical.
- **Excluded Frontend Modules:**
  - React JSX components, contexts, hooks, and pages (`frontend/src/components/**`, `frontend/src/pages/**`) have no unit test harness (e.g., Vitest + React Testing Library) in this repository. Playwright E2E tests (`test:fr26`, `test:fr30`) could not be run because `@playwright/test` is not installed in `frontend/node_modules/`. Frontend ESLint (`npm run lint`) and production build (`npm run build`) both passed with exit code 0.
