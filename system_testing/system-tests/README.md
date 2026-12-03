# CRP System Testing

This folder contains the automated **System Testing (Black-Box Testing)** framework for the Collaborative Research Paper Explorer (CRP) project.

The framework uses Playwright to test the application through its user interface and API, simulating real user interactions across desktop and mobile Chromium environments. The real backend (`backend/src/app.js`) and the built frontend run together and are exercised end to end. The database is a **separate Neon test database**, never the application database.

This folder is self-contained. It does not change application code, and it reuses the backend's own safety guard (`backend/src/test/safetyCheck.js`) and dependencies (`pg`, `bcryptjs`, `dotenv`, `express` from `backend/node_modules`).

> **Latest verified result (3 December 2026): 60 of 64 executions passed, 4 failed.**
> The 4 failures are `SYS-COL-001` and `SYS-PST-003`, each on desktop and mobile. They are **unresolved**. See [Section 12](#12-current-testing-status).
> The earlier baseline of 52 of 52 passing executions is a separate, smaller, earlier run and is kept as historical evidence.

## 1. Testing Scope

The system tests focus on:

- Functional testing of application features
- Black-box testing based on expected inputs and outputs
- Acceptance-level testing against the Software Requirements Specification (SRS)
- Authentication and authorization
- Paper upload and access permissions
- Collaboration and private-post permissions
- Password reset functionality
- Desktop and mobile browser execution

This folder covers system testing. Unit testing, white-box testing, mutation testing, and code coverage are separate testing activities. Performance, load and accessibility auditing are not covered.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Testing framework | Playwright (`@playwright/test`) |
| Browser | Chromium (desktop 1440x900 and Pixel 7 mobile projects) |
| Frontend | React + Vite (production build served by `vite preview`) |
| Backend | Node.js + Express |
| Database | PostgreSQL (dedicated Neon test database) |
| Excel reports | ExcelJS |
| Test execution | Node.js |

## 3. Folder Structure

```text
system-tests/
├── playwright.config.js        # projects, web servers, reporters
├── package.json
├── README.md
├── support/
│   ├── env.mjs                 # loads backend/.env, runs the guard, builds a safe backend env
│   ├── start-backend.mjs       # starts the real Express app on 127.0.0.1:5057
│   ├── db.mjs                  # guarded seed / cleanup / lookup helpers
│   ├── data.mjs                # PDF builders, unique titles, API shortcuts for preconditions
│   ├── global-setup.mjs        # verify schema, clear stale leftovers, seed users per role
│   ├── global-teardown.mjs     # delete this run's users and uploaded files
│   └── fixtures.mjs            # runState, loginAs, loginViaUi, newUser, actorFor, db, ...
├── tests/                      # *.spec.js, titles start with the test-case ID
│   ├── 01-authentication.spec.js      # SYS-AUTH-001..008
│   ├── 02-access-control.spec.js      # SYS-RBAC-001..005
│   ├── 03-navigation-smoke.spec.js    # SYS-NAV-001..014
│   ├── 04-papers.spec.js              # SYS-PAP-001, 002, 004
│   ├── 05-collaboration.spec.js       # SYS-COL-001
│   └── 06-private-posts.spec.js       # SYS-PST-003
├── test-cases/
│   ├── test-cases.json         # test-case catalogue (source of truth for the workbook)
│   └── CRP_System_Test_Cases.xlsx
├── tools/                      # workbook builders, DB pre-flight check
├── reporters/excel-reporter.mjs
└── reports/                    # generated, git-ignored
    ├── html/
    ├── excel/
    └── results.json
```

Generated reports (`reports/`), runtime data (`.runtime/`) and `node_modules/` are excluded from Git.

### Location note

The harness locates `backend/` and `frontend/` relative to this folder (`support/env.mjs` resolves them two levels up from `support/`, `playwright.config.js` builds the frontend into `../system-tests/.runtime/frontend-dist`, and `npm run db:migrate` runs `cd ../backend`). **All results in this document were produced with this folder at the repository root, as `system-tests/`.** If the folder is moved elsewhere, for example into `system_testing/system-tests/`, those relative paths no longer resolve. This was determined by reading the configuration, not by running the tests from the new location. Move the folder back, or update those paths, before running.

## 4. Test Case Catalogue

The test case catalogue is maintained in:

- `test-cases/test-cases.json` (catalogue version 1.3)
- `test-cases/CRP_System_Test_Cases.xlsx` (regenerate with `npm run cases:build`)

The catalogue contains **42 system test cases** with unique IDs.

| Status | Number of Cases |
|---|---:|
| Automated | 32 |
| Planned / Not Yet Automated | 10 |
| Total | 42 |

The 32 automated cases run on two Chromium projects (desktop and mobile), giving **64 test executions** per full run.

**The 10 planned cases are documented but not automated, and have not been executed:** `SYS-AUTH-009` (FR-01), `SYS-PAP-003` (FR-13), `SYS-ANN-001` (FR-15), `SYS-TAG-001` (FR-11), `SYS-DIS-001` (FR-17), `SYS-MSG-001` (FR-31), `SYS-PST-001` (FR-25, FR-26), `SYS-PST-002` (FR-27/FR-28), `SYS-NOT-001` (FR-19), `SYS-EXP-001` (FR-20).

| Module | Automated | Planned |
|---|---:|---:|
| Authentication | 8 | 1 |
| Access control | 5 | 0 |
| Navigation (smoke) | 14 | 0 |
| Papers | 3 | 1 |
| Collaboration | 1 | 0 |
| Posts | 1 | 2 |
| Annotations, Tagging, Discussions, Messaging, Notifications, Export | 0 | 6 |

**Note:** *Automated* means implemented in the test framework. It does not mean the case has passed. Of the 32 automated cases, 30 passed in the latest run and 2 failed (see Section 12).

## 5. Test Coverage

| Test Area | Coverage |
|---|---|
| Authentication | Login page, wrong-password rejection, UI login, registration, password-confirmation mismatch, protected-route redirect, sign-out and session revocation, password reset |
| Access control | Role-based redirects and 401/403 responses for student, researcher and admin |
| Navigation | Page-load smoke checks for 14 pages. These prove a page loads, **not** that its features work |
| Paper management | Valid PDF upload, upload validation, private paper access |
| Collaboration | Collaborator permission levels (**failing**, see Section 12) |
| Private posts | Reader, writer, outsider and owner permissions (**failing**, see Section 12) |

### The six cases added after the baseline

| ID | Area | What it verifies | Latest result |
|---|---|---|---|
| `SYS-PAP-001` | Paper upload (FR-06; FR-07 provisional) | A researcher uploads a valid PDF through the UI. The paper is stored, appears in My papers, opens, and its PDF is served as `application/pdf`. Title and authors are stored as entered; **automatic metadata extraction (FR-07) is not verified** | Passed (desktop, mobile) |
| `SYS-PAP-002` | Upload validation (FR-06) | A fake PDF (text renamed `.pdf`) gets 415. A file of 30 MiB + 1 byte gets 413. A wrong MIME type gets 415. A missing title or authors gets 400. A student upload gets 403. No row is saved in any case | Passed (desktop, mobile) |
| `SYS-PAP-004` | Private paper access (FR-13 + SRS paper-permission rule) | A private paper is absent from the explorer and both search APIs, shows a restricted page, and its paper, PDF, discussion, collaborator and annotation APIs return 403. READ access to a private post about the paper does **not** grant access to the paper. Owner and admin keep access | Passed (desktop, mobile) |
| `SYS-AUTH-008` | Password reset (FR-03) | Reset through the UI, old password and old session rejected, the same token cannot be reused, a superseded token is rejected, a token moved past the 15-minute window is rejected, unknown emails get a generic answer | Passed (desktop, mobile) |
| `SYS-COL-001` | Collaborator levels (FR-18) | Invite at View, Comment and Edit, accept through the UI, check what each level can and cannot do, students stay read-only, removal ends access | **Failed (desktop, mobile)** |
| `SYS-PST-003` | Private-post permissions (FR-30) | Read and write grants, read-only user cannot edit, writer cannot change visibility or manage access, outsider and signed-out visitor denied, revocation removes access | **Failed (desktop, mobile)** |

Four of these six cases passed in the latest run. `SYS-COL-001` and `SYS-PST-003` did not, and no claim is made that they work.

## 6. Prerequisites and One-Time Setup

Before running the tests, ensure the following are installed: Node.js, npm, Git, a PostgreSQL-compatible dedicated test database, and the project dependencies.

1. **Allow-list the test database.** Add this line to `backend/.env`, using the host and database name from your `TEST_DATABASE_URL`. The host must match exactly, including the `-pooler` suffix. Use port `5432` when the URL has no port.

   ```
   TEST_DATABASE_ALLOWED_TARGETS='[{"host":"<test-neon-host>","port":5432,"database":"<test-db-name>"}]'
   ```

2. **Install dependencies** (backend for the harness, frontend for the build, system-tests for Playwright and Excel):

   ```powershell
   cd backend; npm ci; cd ..
   ```
   ```powershell
   cd frontend; npm ci; cd ..
   ```
   ```powershell
   cd system-tests; npm install; npx playwright install chromium
   ```

3. **Migrate the test database.** This goes through the backend guard, so only the allow-listed test database can be targeted. It runs the 35 files registered in `backend/src/scripts/migrate.js`, from `backend/migrations/`, in that file's order.

   ```powershell
   cd system-tests; npm run db:migrate
   ```

   - The test database must be **empty** (or already tracked in `schema_migrations`): `schema.sql` uses plain `CREATE TABLE`/`CREATE TYPE` and fails if tables were created by hand.
   - The root `database/` folder is **not** used by the runner and has drifted from `backend/migrations/`. Fixing that drift is a project decision outside `system-tests/`.

4. **Pre-flight check** (read-only; confirms all registered migrations are applied):

   ```powershell
   cd system-tests; npm run db:check
   ```

## 7. Database Safety

**System tests must run only against the dedicated test database.**

| Risk | Control |
| --- | --- |
| Hitting the production database | `assertSafeTestDatabase` must pass: `TEST_DATABASE_URL` is required, must not equal `DATABASE_URL` (host, port and database), must be listed in `TEST_DATABASE_ALLOWED_TARGETS`, and `NODE_ENV` must not be `production`. The backend server, setup, teardown, the spec `db` fixture, `db:check` and `db:migrate` all run it. The Playwright config passes **no** database variables to the server; the server switches `DATABASE_URL` to the test URL only after the guard passes, then checks that the switch happened. |
| Real emails | `EMAIL_SERVICE_MODE=console`, Gmail credentials blanked. |
| Uploading to ImageKit | `STORAGE_PROVIDER=local`, `UPLOADS_DIR=system-tests/.runtime/uploads`, ImageKit keys blanked. |
| Google SSO / Gemini | Client IDs and `GEMINI_API_KEY` blanked; every Gemini code path checks for a non-empty key. |
| Browser contacting real services | Every browser request to a host other than `127.0.0.1`/`localhost` is aborted by an automatic fixture, including in the extra browser contexts created by `actorFor`. |
| Deleting someone else's data | The suite only creates users with emails `crp-systest-<runId>-…@example.edu`. Teardown deletes only **this run's** users. Setup deletes leftovers only when they are older than `SYSTEM_TEST_STALE_HOURS` (default 6), so a teammate's live run is never touched. IDs are validated by `assertTestOwnedIds`, re-checked inside each delete transaction, and `LIKE` wildcards are escaped. |
| Partial seeding | Seed users are inserted in one transaction (all or nothing). |
| Admin account creation | `trg_block_public_admin_insert` rejects any INSERT with role `SYSTEM_ADMIN`, and the migrations define no provisioning function. The test admin is inserted as `STUDENT` and then promoted with a privileged `UPDATE` in the same transaction, the same pattern the project's own fixtures use. The trigger is never disabled; the UPDATE only matches this run's marked account while it is still a `STUDENT`. |
| Password-reset expiry helper | `expireUnusedResetTokens` (`support/db.mjs`) moves the unused reset tokens of one marked user of this run back by an hour. The SQL re-checks the marker email, so it cannot touch a real account. |

Never put database credentials, passwords, API keys, or other secrets in Git.

### Known limits, read before running

- **The guard cannot prove isolation.** If the production host were put into both `TEST_DATABASE_URL` and `TEST_DATABASE_ALLOWED_TARGETS`, it would pass. Only allow-list the dedicated test project.
- **Cleanup cascades.** Deleting a test user also removes rows that hang off that user's papers, threads, messages and collections, including other users' annotations, collaborators or replies *on those test-owned items*. That is fine on a dedicated test database. Do not point the suite at a database holding manual test data you want to keep.
- **Backend calls to Crossref / arXiv are not blocked.** No current test uses them. When adding such tests, expect real network calls and non-deterministic results.
- **Failure artifacts can contain credentials.** Traces and videos of failed tests include login requests (with the per-run test password), session cookies, and, for password-reset tests, the reset token returned by the test-only `EXPOSE_DEV_RESET_TOKEN` setting. They are short-lived (the users are deleted at teardown) and `reports/` is git-ignored, but do not share failing traces publicly.
- **Do not set `DATABASE_URL` in the terminal.** With it set to the test URL, the guard sees identical URLs and refuses to start (fail-safe). Open a fresh terminal instead.
- **Raised rate limits.** The in-memory login, forgot-password and reset-password limiters are keyed by IP and every test runs from 127.0.0.1, so they are raised in `support/env.mjs`. This means rate limiting itself is not tested.

## 8. Running the Tests

Run the commands from the `system-tests/` directory (at the repository root; see the location note in Section 3).

| Command | Purpose |
| --- | --- |
| `npm test` | All specs on desktop and mobile Chromium |
| `npm run test:desktop` / `npm run test:mobile` | One project only |
| `npm run test:headed` | Watch the browser (desktop) |
| `npm run report` | Open the HTML report |
| `npm run report:excel` | Rebuild the Excel execution report from the newest saved execution data |
| `npm run cases:build` | Regenerate `test-cases/CRP_System_Test_Cases.xlsx` from the JSON catalogue |
| `npm run db:check` | Read-only pre-flight check of the test database |

Playwright starts the backend on **127.0.0.1:5057** and a production build of the frontend (`vite preview`) on **127.0.0.1:5177**, proxying `/api` to the backend. Override them with `SYSTEM_TEST_API_PORT` / `SYSTEM_TEST_WEB_PORT`.

Optional environment variables:

- `SYSTEM_TEST_START_WORKERS=1` starts the PDF-extraction and summary workers (off by default for deterministic runs).
- `SYSTEM_TEST_KEEP_DATA=1` skips teardown so you can inspect the seeded data. A later run removes it once it is older than the stale threshold.
- `SYSTEM_TEST_STALE_HOURS` sets the age (default `6`) after which leftover system-test users from interrupted runs are removed at setup.
- `PLAYWRIGHT_CHROMIUM_EXECUTABLE` uses an already installed Chromium.

**Note:** `npx playwright test --list` only lists tests, but it still triggers the Excel reporter and writes an empty execution file to `reports/excel/`. One such file (`…T16-30-42`, 0 executions) exists from the 3 December session. Ignore it.

## 9. Test Execution Reports

| Report | Purpose |
|---|---|
| `reports/html/index.html` | Interactive HTML execution report (screenshots, traces, video on failure) |
| `reports/results.json` | Machine-readable Playwright results |
| `reports/excel/CRP_System_Test_Results_<timestamp>.xlsx` | Excel summary, per-case results and per-project executions |
| `reports/excel/execution-data-<timestamp>.json` | Data used to generate the Excel report |

The Excel reporter does not load ExcelJS inside Playwright. Through `unzipper`, ExcelJS pulls in `generator-function@2`, whose `module-sync` export fails under Playwright's module loader with `ERR_VM_MODULE_LINK_FAILURE`. The reporter saves the run as JSON and builds the workbook in a separate Node process.

In the Excel results, a catalogue case with no executed test, or one stopped by an interrupted run, is **Not run**.

**Report files from the two verified runs:**

| Run | Excel report | Execution data |
|---|---|---|
| Baseline (52 executions) | `CRP_System_Test_Results_2026-12-03T15-51-21.xlsx` | `execution-data-2026-12-03T15-51-21.json` |
| Latest (64 executions) | `CRP_System_Test_Results_2026-12-03T16-50-51.xlsx` | `execution-data-2026-12-03T16-50-51.json` |

`reports/html/index.html` and `reports/results.json` are overwritten by each run, so they now describe the **latest** run only. Preserve the generated reports separately if they are needed for submission, and review them before sharing or committing.

## 10. Test Data and Cleanup

The framework creates dedicated test users and test data for execution.

- Test users are marked (`crp-systest-<runId>-…@example.edu`) so they can be identified as test-owned records.
- Setup seeds one verified student, researcher and admin. The `newUser` fixture creates additional verified students and researchers for multi-user tests.
- `actorFor` creates a separate signed-in browser context (with the same device emulation) per person for tests that need several users at once.
- Database cleanup is restricted to this run's marked users. Papers, posts, collaborators and invitations are removed through the existing foreign-key cascades.
- Uploaded PDFs are written to `system-tests/.runtime/uploads`, a folder used only by the test backend. At the end of a run, teardown empties that folder. It refuses to run unless the folder is inside `.runtime/`.
- Existing application data and user-uploaded files outside `.runtime/` are never touched.

**Open review item:** teardown clears the test-only `.runtime/uploads` folder as a whole. It does not track and delete each file individually. This is safe only because that folder is private to the harness. If the uploads folder were ever shared with real data, this approach would not be acceptable. Per-file tracking has not been implemented.

**Observed in the latest run:** teardown removed 23 users (3 seeded plus 20 created by the tests), cleared 7 items from `.runtime/uploads`, and a read-only check afterwards (`npm run db:check`) reported 0 system-test users and all 35 migrations applied.

## 11. Important Notes

- Run tests only against the dedicated test database.
- Do not use production or main database credentials for test execution.
- Do not commit `.env` files, passwords, tokens, or other secrets.
- Review screenshots, traces, and other failure artifacts before sharing them because they may contain sensitive test information.
- Password reset tokens are returned in API responses only because the test environment sets `EXPOSE_DEV_RESET_TOKEN=true`. The test keeps them in variables and does not log them, but they can appear in Playwright traces of failed password-reset tests. They expire within 15 minutes and are single-use.
- A test case should be marked as passed only after successful execution and verification.

## 12. Current Testing Status

### Latest verified run (expanded suite)

Executed on 3 December 2026 against the dedicated Neon test database, catalogue version 1.3, desktop and mobile Chromium.

| Result | Count |
|---|---:|
| Total executions | 64 |
| Passed | 60 |
| Failed (timed out) | 4 |
| Skipped | 0 |
| Flaky | 0 |
| Automated cases executed | 32 |
| Automated cases that passed on both projects | 30 |
| Automated cases that failed on both projects | 2 |
| Planned cases not run | 10 |
| Duration | about 8.7 minutes |

- 35 of 35 registered migrations were applied to the test database.
- 0 leftover system-test users remained after teardown.
- The 30 passing cases are `SYS-AUTH-001` to `SYS-AUTH-008`, `SYS-RBAC-001` to `SYS-RBAC-005`, `SYS-NAV-001` to `SYS-NAV-014`, `SYS-PAP-001`, `SYS-PAP-002` and `SYS-PAP-004`.

**This does not mean all 32 automated cases passed.** Two did not.

### Unresolved failures

| Case | Project | Result | Where it stopped |
|---|---|---|---|
| `SYS-COL-001` | desktop-chromium, mobile-chromium | Timed out (45 s limit) | `tests/05-collaboration.spec.js:86`, while reading the paper as each accepted invitee |
| `SYS-PST-003` | desktop-chromium, mobile-chromium | Timed out (45 s limit) | `tests/06-private-posts.spec.js:77`, waiting for the "Post saved." message after the writer saves an edit |

**Status: unresolved.** The two tests were not fixed, their assertions were not changed, and the traces have not yet been analysed, so the root causes are **not confirmed**. Two hypotheses, both unverified:

- `SYS-COL-001` sets up five extra users and accepts four invitations through the UI. It may simply not fit in the 45-second per-test limit.
- `SYS-PST-003` may assume the "Post saved." message stays visible after the page reloads the post, which the page may not do. It could also be a real slowness problem.

Either could also be a genuine application defect. The failures must be investigated from the traces without weakening the expected results. Until then, the permission levels of collaborators (FR-18) and private-post read/write/revocation behaviour (FR-30) have **no passing automated evidence**.

### Initial baseline run (historical)

The first system testing baseline was executed earlier the same day, with catalogue version 1.1 and only the 26 original automated cases:

| Result | Count |
|---|---:|
| Executions | 52 |
| Passed | 52 |
| Failed | 0 |
| Skipped | 0 |
| Flaky | 0 |

That run covered authentication, role-based access control and navigation across desktop and mobile Chromium, and took about 2.2 minutes. It is **not** the current result. The same 26 cases all passed again in the latest run (52 of the 60 passing executions), so the baseline was not contradicted.

## 13. Writing New Tests

1. Add the case to `test-cases/test-cases.json` with a new ID (`SYS-<MODULE>-NNN`), set `"automation": "Automated"` and `"spec"`, and fill in `requirementSource`.
2. Start the Playwright test title with that ID, e.g. `test("SYS-PAP-001 Researcher uploads a valid PDF", ...)`.
3. Import `test`/`expect` from `../support/fixtures.mjs`. Use `loginAs("student" | "researcher" | "systemadmin")` for a fast real-API login, or `loginViaUi` when the login form itself is under test. Use the `db` fixture with the helpers in `support/db.mjs` to verify database side effects.
4. Any user the test creates must use `uniqueEmail()` or the `newUser` fixture so teardown removes it. For tests involving several people, use `actorFor`.
5. Use `support/data.mjs` for PDFs, unique titles and API shortcuts that set up preconditions. The behaviour under test must still be driven or checked through the UI or public API.

## 14. Purpose

This system testing framework helps verify that the CRP application behaves correctly from the user's perspective and that important functional and access-control requirements are satisfied.

It also provides structured test case documentation and execution reports that can be used during project evaluation. See the repository-level `SYSTEM_TESTING.md` for the overall methodology, coverage analysis and limitations.
