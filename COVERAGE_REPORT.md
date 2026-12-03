# Code Coverage Report — Collaborative Research Paper Explorer

## 1. Executive Coverage Summary

This report summarizes the **initial (baseline)** and **final** V8 code coverage measurements across both parts of the repository:

- **Backend (`backend/src/**` — 172 source modules measured via `c8`)**
- **Frontend (`frontend/src/**/*.{js,jsx}` — 141 files tracked via Vitest `@vitest/coverage-v8`)**

All percentages below are generated directly from the unmanipulated V8 coverage runs saved under [reports/unit-testing/](file:///c:/Users/vikas/OneDrive/Desktop/reserch_SWE_project/reports/unit-testing/). No business logic files or complex modules were excluded from coverage configuration to inflate totals.

---

## 2. Baseline vs Final Coverage Comparison

### Backend (Isolated Hermetic Unit Suite)

| Metric | Baseline (72 Files, Pre-Additions) | Final (74 Files Incl. 8 New Hermetic Suites) | Delta |
|---|---|---|---|
| **Tests Executed** | 1,039 (1,028 pass, 0 fail, 11 skipped) | **999** (`988` pass, `0` fail, `11` skipped) | Zero failing tests |
| **Statements** | 73.14% (`26,946 / 36,841`) | **82.81%** (`30,511 / 36,841`) | **+9.67%** (`+3,565`) |
| **Lines** | 73.14% (`26,946 / 36,841`) | **82.81%** (`30,511 / 36,841`) | **+9.67%** (`+3,565`) |
| **Branches** | 69.35% (`3,906 / 5,632`) | **73.08%** (`4,709 / 6,443`) | **+3.73%** (`+803`) |
| **Functions** | 75.89% (`806 / 1,062`) | **88.62%** (`943 / 1,064`) | **+12.73%** (`+137`) |
| **100%-Covered Files** | — | **37 of 172 files** | Verified |

*(Note: A broader pre-existing `npm test` run across all 82 baseline files initially produced 1,232 tests with 1,089 passes, 11 failures, and 109 cancellations due to missing local PostgreSQL credentials (`28P01`) on DB integration tests and two PDF fixture cleanup errors on Windows. In the final hermetic suite above, the 16 DB/PDF-fixture integration files are separated so unit metrics reflect strictly isolated, reproducible runs.)*

### Frontend (`vitest run --coverage`)

| Metric | Baseline (Pre-Setup) | Final (14 Test Files, 91 Passing Tests) | Delta |
|---|---|---|---|
| **Tests Executed** | 0 (`0` Vitest unit tests configured) | **91 passed**, `0` failed (`9.52s`) | **+91 unit tests** |
| **Statements** | 0.00% | **33.77%** (`2,475 / 7,327`) | **+33.77%** |
| **Lines** | 0.00% | **34.87%** (`2,349 / 6,736`) | **+34.87%** |
| **Branches** | 0.00% | **29.23%** (`2,038 / 6,970`) | **+29.23%** |
| **Functions** | 0.00% | **29.67%** (`565 / 1,904`) | **+29.67%** |
| **100%-Covered Files** | 0 | **52 files** (+ 6 zero-line wrapper files) | Verified |

---

## 3. Module-Wise Breakdown

### Backend Directory Coverage (`reports/unit-testing/backend/coverage-summary.json`)

| Directory | Files | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|---:|
| `workers/` | 7 | 91.34% (`1,793/1,963`) | 73.87% (`277/375`) | 94.74% (`54/57`) | 91.34% |
| `middleware/` | 5 | 89.63% (`562/627`) | 86.81% (`125/144`) | 88.24% (`15/17`) | 89.63% |
| `utils/` | 30 | 88.91% (`6,042/6,796`) | 80.06% (`1,353/1,690`) | 95.67% (`199/208`) | 88.91% |
| `repositories/` | 28 | 88.34% (`5,445/6,164`) | 74.77% (`486/650`) | 84.65% (`204/241`) | 88.34% |
| `config/` | 4 | 87.17% (`360/413`) | 50.00% (`29/58`) | 90.00% (`9/10`) | 87.17% |
| `services/` | 42 | 82.36% (`9,807/11,907`) | 72.03% (`1,720/2,388`) | 86.76% (`308/355`) | 82.36% |
| `controllers/` | 27 | 81.27% (`3,737/4,598`) | 63.54% (`495/779`) | 91.28% (`136/149`) | 81.27% |
| `routes/` | 21 | 69.61% (`2,279/3,274`) | 63.10% (`171/271`) | 100.00% (`12/12`) | 69.61% |
| `(root)` (`app.js`, `server.js`) | 2 | 52.98% (`89/168`) | 50.00% (`4/8`) | 0.00% (`0/1`) | 52.98% |
| `scripts/` | 5 | 49.32% (`397/805`) | 62.03% (`49/79`) | 46.15% (`6/13`) | 49.32% |
| `modules/` | 1 | 0.00% (`0/126`) | 0.00% (`0/1`) | 0.00% (`0/1`) | 0.00% |
| **Total Backend** | **172** | **82.81%** | **73.08%** | **88.62%** | **82.81%** |

### Frontend Directory Coverage (`reports/unit-testing/frontend/coverage-summary.json`)

| Directory | Files | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|---:|
| `services/` | 19 | **100.00%** (`249/249`) | **100.00%** (`98/98`) | **100.00%** (`111/111`) | **100.00%** (`244/244`) |
| `utils/` | 3 | **100.00%** (`83/83`) | 97.35% (`110/113`) | **100.00%** (`6/6`) | **100.00%** (`70/70`) |
| `hooks/` | 2 | **100.00%** (`30/30`) | 92.65% (`63/68`) | **100.00%** (`6/6`) | **100.00%** (`29/29`) |
| `context/` | 4 | 87.38% (`270/309`) | 66.26% (`108/163`) | 90.91% (`70/77`) | 87.99% (`249/283`) |
| `pages/` | 36 | 33.02% (`712/2,156`) | 23.18% (`504/2,174`) | 23.74% (`141/594`) | 34.03% (`682/2,004`) |
| `routes/` | 3 | 20.51% (`16/78`) | 100.00% (`10/10`) | 5.88% (`2/34`) | 33.33% (`16/48`) |
| `components/` | 73 | 25.22% (`1,115/4,421`) | 26.36% (`1,145/4,344`) | 21.30% (`229/1,075`) | 26.10% (`1,059/4,057`) |
| `(root)` (`App.jsx`) | 1 | 0.00% (`0/1`) | 100.00% (`0/0`) | 0.00% (`0/1`) | 0.00% (`0/1`) |
| **Total Frontend** | **141** | **33.77%** | **29.23%** | **29.67%** | **34.87%** |

---

## 4. Technical Reasons Why Remaining Code Is <100%

### Backend Zero-Coverage Files (4 / 172 files)
1. `backend/src/server.js` (77 lines): Process bootstrap binding TCP port and OS signal handlers. Excluded from in-process `c8` test imports because importing it starts an HTTP server.
2. `backend/src/scripts/migrate.js` (122 lines) & `backend/src/scripts/migrateProduction.js` (16 lines): Direct CLI database schema migration scripts executed only against a live database.
3. `backend/src/modules/auth/auth.routes.js` (126 lines): Unused legacy module copy not mounted in `backend/src/app.js`.

### Backend Partial Coverage Areas (<100% in 131 files)
- `routes/paper.routes.js` (`48.01%` lines): Contains multi-hundred-line inline Multer file streaming, PDF byte validation, and live PostgreSQL + cloud storage calls (`ImageKit` / `S3`) where some paths depend on live multipart uploads or live database constraints.
- `services/summaryPdfExport.service.js` (`7.04%`), `utils/externalBibliographicClient.js` (`10.25%`), `controllers/postShare.controller.js` (`19.10%`), `services/postShare.service.js` (`19.76%`), `repositories/postShare.repository.js` (`27.05%`): Primarily exercised by the excluded `fr29` / `fr35` / `fr36_fr39` PostgreSQL integration suites when a local test Postgres password matches.
- `services/storage.service.js` (`67.29%`): `LocalStorageDriver` and key normalization are fully covered; live `@aws-sdk/client-s3` and `@imagekit/nodejs` cloud upload branches remain unexecuted in offline tests.

### Frontend Partial & Uncovered Areas (46 partial, 37 at 0%)
- **37 Zero-Coverage UI Modules:** Heavy PDF canvas/reader workspace files (`ResearchWorkspace.jsx` 446 lines, `PdfReader.jsx` 292 lines, `PdfToolbar.jsx` 52 lines, `RightSidebar.jsx` 148 lines, `LeftSidebar.jsx` 54 lines, `TagSelectorModal.jsx` 47 lines), D3 graph visualization (`CitationGraph.jsx` 161 lines), multi-pane SSE/chat panels (`DirectMessaging.jsx`, `GroupMessaging.jsx`, `DiscussionPanel.jsx`), and full page views (`PaperDetailsPage.jsx`, `TopicTaxonomyPage.jsx`, `AdminMonitoringDashboard.jsx`, etc.) were not mounted because full coverage of canvas PDF.js workers and D3 SVG force simulations requires dedicated canvas/PDF.js stubs or Playwright E2E runs (`npm run test:fr26`, `npm run test:fr30`).

---

## 5. Transparent List of Coverage Exclusions

Only standard infrastructure/test-harness directories are excluded from measurement:
- **Backend (`package.json` `c8` flags):** `--exclude="src/test/**"` and `--exclude="src/testSupport/**"`
- **Frontend (`vitest.config.js`):** `'src/test/**'`, `'src/main.jsx'`, `'**/*.test.{js,jsx}'`

---

## 6. Reproduction Commands

**Frontend (PowerShell):**
```powershell
cd frontend
npm run test:coverage
```

**Backend (`c8` isolated hermetic unit coverage, PowerShell):**
```powershell
cd backend
$env:TEST_DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5432/collaborative_research_test"
$env:TEST_DATABASE_ALLOWED_TARGETS = '[{"host":"127.0.0.1","port":5432,"database":"collaborative_research_test"}]'
$skip = @('captionDetector.test.js','figureTableRegionDetector.test.js','regionCropper.test.js','paperTagAssignments.test.js','researchExportDatabase.test.js','summaryConnectionErrors.test.js','summaryDatabase.test.js','topicTags.test.js','fr25_post_visibility.test.js','fr26_public_feed.test.js','fr27_likes.test.js','fr28_post_comments.test.js','fr29_post_sharing.test.js','fr30_private_permissions.test.js','fr35_summary_pdf_export.test.js','fr36_fr39.test.js')
$files = Get-ChildItem src/test/*.test.js | Where-Object { $skip -notcontains $_.Name } | ForEach-Object { "src/test/$($_.Name)" }
npx c8 --all --include="src/**" --exclude="src/test/**" --exclude="src/testSupport/**" --reporter=text-summary --reporter=json-summary --reporter=html --reporter=cobertura --reports-dir=../reports/unit-testing/backend node --import ./src/test/setup.js --test --test-concurrency=1 @files
```

Browse the generated HTML coverage viewers at:
- [reports/unit-testing/backend/index.html](file:///c:/Users/vikas/OneDrive/Desktop/reserch_SWE_project/reports/unit-testing/backend/index.html)
- [reports/unit-testing/frontend/index.html](file:///c:/Users/vikas/OneDrive/Desktop/reserch_SWE_project/reports/unit-testing/frontend/index.html)
