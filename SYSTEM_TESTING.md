# System Testing Report: Collaborative Research Paper Explorer (CRP)

| | |
|---|---|
| **Test level** | System testing (black-box and acceptance-level) |
| **Date of verified runs** | 3 December 2026 |
| **Test catalogue** | 42 cases (catalogue version 1.3) |
| **Test framework** | Playwright, Chromium (desktop and mobile projects) |
| **Test database** | Dedicated Neon PostgreSQL project, separate from the application database |
| **Latest result** | **60 of 64 executions passed; 4 failed** |
| **Initial baseline** | 52 of 52 executions passed (earlier, smaller run) |

> **Summary.** 32 of the 42 catalogue cases are automated and were executed in the latest run: 30 passed and 2 did not. The two failing cases, `SYS-COL-001` (collaborator permission levels) and `SYS-PST-003` (private-post permissions), failed on both desktop and mobile and are **unresolved**. The remaining 10 cases are planned but not automated and have **not** been executed. This report does not claim complete coverage of the Software Requirements Specification (SRS).

## 1. Purpose and scope

This document describes the system-testing approach for CRP, what has been covered, the results of the executions that have been verified, and what remains to be done.

**In scope**

- Black-box testing of complete user workflows through the real user interface and the public HTTP API.
- Acceptance-level checks against the SRS functional requirements (FR-01 to FR-41).
- Role-based access control, paper and post permissions, input validation, and session behaviour.
- Desktop and mobile browser viewports.

**Out of scope**

- Unit testing, white-box testing, mutation testing and code-coverage targets.
- Performance, load, stress and security-scanning tests.
- Accessibility auditing and visual-regression testing.
- Cross-browser testing (Chromium only).
- Third-party integrations: Google SSO, Gemini AI features, ImageKit storage, and real email delivery are disabled in the test environment.

## 2. Method

The tests treat CRP as a black box. A test signs in as a real user, performs actions through the browser (or the same HTTP API a client would call), and checks only observable outcomes: what the page shows, HTTP status codes, and the contents of responses. Where a case needs a precondition (for example, an existing paper), the test creates it through the API. Where a case needs to confirm a side effect (for example, that a rejected upload saved nothing), the test reads the test database. The behaviour under test is never set up by writing directly to the database, with one narrow exception described in Section 5.

Each test case has a unique ID (`SYS-<MODULE>-NNN`), a requirement mapping, preconditions, steps, expected result, priority and an automation status. The catalogue is kept in `system-tests/test-cases/test-cases.json` and published as `CRP_System_Test_Cases.xlsx`. Each Playwright test title begins with its catalogue ID, which is how execution results are mapped back to cases.

**Reporting rule.** A case counts as passed only after it has been executed and its actual result verified. Being in the catalogue, being implemented in a spec file, or being listed by Playwright is not evidence that a case passed. *Automated* in this report means *implemented*, not *passing*.

## 3. Test environment

| Item | Setting |
|---|---|
| Backend | The real Express application (`backend/src/app.js`) on 127.0.0.1:5057 |
| Frontend | Production build served by `vite preview` on 127.0.0.1:5177, proxying `/api` to the backend |
| Database | Dedicated Neon test project; all 35 registered migrations applied |
| Browser projects | `desktop-chromium` (1440x900) and `mobile-chromium` (Pixel 7 emulation) |
| Workers | 1 (sequential), because tests share one database |
| Per-test timeout | 45 seconds |
| Email | Console mode; nothing is sent |
| File storage | Local disk inside `system-tests/.runtime/uploads` |
| External services | Blocked: every browser request to a non-local host is aborted |
| Test users | Verified accounts with emails `crp-systest-<runId>-…@example.edu`, created per run and removed at teardown |
| Test-only settings | Reset tokens are returned in API responses (`EXPOSE_DEV_RESET_TOKEN=true`); login, forgot-password and reset-password rate limits are raised |

### Database safety

Tests must never run against the main or production database. The harness enforces this before any server or test starts:

- `TEST_DATABASE_URL` must be set and must differ from `DATABASE_URL` in host, port and database name.
- The database host must be on the explicit allow-list `TEST_DATABASE_ALLOWED_TARGETS`.
- `NODE_ENV` must not be `production`.
- The backend server, global setup, global teardown, the test database fixture and the pre-flight check all run this guard.
- Cleanup deletes only users whose email carries this run's marker, validates the IDs again inside each delete transaction, and removes leftovers from other runs only when they are older than 6 hours.

Credentials are never committed. These controls reduce risk but cannot prove isolation: if the production host were placed in both settings, the guard would pass. Only the dedicated test project should be allow-listed.

## 4. Test case summary

The catalogue holds **42 cases: 32 automated and 10 planned**. The 32 automated cases run on two browser projects, giving **64 executions** per full run.

| Module | Automated | Planned | Total |
|---|---:|---:|---:|
| Authentication | 8 | 1 | 9 |
| Access control (RBAC) | 5 | 0 | 5 |
| Navigation (smoke) | 14 | 0 | 14 |
| Papers | 3 | 1 | 4 |
| Annotations | 0 | 1 | 1 |
| Tagging | 0 | 1 | 1 |
| Discussions | 0 | 1 | 1 |
| Collaboration | 1 | 0 | 1 |
| Messaging | 0 | 1 | 1 |
| Posts | 1 | 2 | 3 |
| Notifications | 0 | 1 | 1 |
| Export | 0 | 1 | 1 |
| **Total** | **32** | **10** | **42** |

### 4.1 Automated cases and latest result

| ID | Requirement | Case | Latest result |
|---|---|---|---|
| `SYS-AUTH-001` | FR-02 | Login page renders email, password and submit controls | Passed |
| `SYS-AUTH-002` | FR-02 | Login with a wrong password is rejected | Passed |
| `SYS-AUTH-003` | FR-02 | Verified student logs in through the UI | Passed |
| `SYS-AUTH-004` | FR-01 | Registration creates an unverified account that cannot log in | Passed |
| `SYS-AUTH-005` | FR-01 | Registration rejects mismatched password confirmation | Passed |
| `SYS-AUTH-006` | FR-04 | Unauthenticated access to a protected page redirects to login | Passed |
| `SYS-AUTH-007` | FR-04 | Sign Out ends the session on the server | Passed |
| `SYS-AUTH-008` | FR-03 | Password reset link is single-use and expires after 15 minutes | Passed |
| `SYS-RBAC-001` to `SYS-RBAC-005` | FR-04, FR-05 | Admin console and admin API are restricted by role; protected APIs reject requests without a session | Passed (5 cases) |
| `SYS-NAV-001` to `SYS-NAV-014` | Smoke | 14 pages load without error for the expected user | Passed (14 cases) |
| `SYS-PAP-001` | FR-06; FR-07 provisional | Researcher uploads a valid PDF | Passed |
| `SYS-PAP-002` | FR-06 | Upload rejects fake PDFs, wrong types, oversize files, missing metadata, and non-uploader roles | Passed |
| `SYS-PAP-004` | FR-13 + SRS paper-permission rule | Private paper is hidden from other users (search and direct access) | Passed |
| `SYS-COL-001` | FR-18 | Collaborator levels (View, Comment, Edit) | **Failed** |
| `SYS-PST-003` | FR-30 | Private-post read/write grants, outsider denial, revocation | **Failed** |

The 14 navigation cases are **smoke tests**: they prove a page loads, not that its features work. `SYS-NAV-008` (FR-26) and `SYS-NAV-010` (FR-37) are smoke references only, not functional coverage of those requirements.

### 4.2 Planned cases (not automated, not executed)

| ID | Requirement | Case |
|---|---|---|
| `SYS-AUTH-009` | FR-01 | Email verification with token activates the account |
| `SYS-PAP-003` | FR-13 | Search and filter papers on Explore |
| `SYS-ANN-001` | FR-15 | Create, edit and delete an annotation |
| `SYS-TAG-001` | FR-11 | Assign and remove a topic tag on a paper |
| `SYS-DIS-001` | FR-17 | Start a discussion thread and reply |
| `SYS-MSG-001` | FR-31 | Send and receive a direct message |
| `SYS-PST-001` | FR-25, FR-26 | Create a public post and see it on the feed |
| `SYS-PST-002` | FR-27, FR-28 | Like and comment on a post |
| `SYS-NOT-001` | FR-19 | Notification on @mention or on a note/tag added to a followed paper |
| `SYS-EXP-001` | FR-20 | Export annotations, summaries, section tags and citations |

## 5. Test data and cleanup

Setup seeds one verified student, researcher and system administrator. Tests that need more people create additional verified students or researchers, and use a separate signed-in browser context per person. PDFs are generated in memory, so no binary fixtures are stored.

- **Administrator account.** The database blocks inserting a `SYSTEM_ADMIN` directly and defines no provisioning function. The test admin is inserted as a student and promoted in the same transaction, limited to this run's marked account. The trigger is never disabled.
- **Password-reset expiry.** To test the 15-minute expiry without waiting, one helper moves a marked test user's unused reset tokens back by an hour in the test database. The SQL re-checks the marker, so it cannot touch a real account. This is the only place a test writes state directly to bypass the application.
- **Uploaded files.** Teardown empties the harness-only folder `.runtime/uploads`.

**Observed in the latest run:** teardown removed 23 test users (3 seeded plus 20 created by tests) and cleared 7 items from the uploads folder. A read-only check afterwards reported **0** system-test users and all 35 migrations applied.

## 6. Execution results

### 6.1 Latest run: expanded suite (64 executions)

Executed on 3 December 2026 against the dedicated test database, catalogue version 1.3.

| Metric | Result |
|---|---:|
| Catalogue cases | 42 |
| Automated cases executed | 32 |
| Planned cases (not executed) | 10 |
| Total executions (cases x projects) | 64 |
| **Passed** | **60** |
| **Failed (timed out)** | **4** |
| Skipped | 0 |
| Flaky | 0 |
| Cases passed on both projects | 30 |
| Cases failed on both projects | 2 |
| Pass rate of executed cases | 93.8% (30 of 32) |
| Duration | about 8.7 minutes |

| Project | Passed | Failed |
|---|---:|---:|
| desktop-chromium | 30 | 2 |
| mobile-chromium | 30 | 2 |

The two failing cases failed on both projects, so the failures are not specific to the mobile viewport.

### 6.2 Initial baseline: 52 executions (historical)

The first verified run, earlier on the same day, used catalogue version 1.1 and only the 26 original automated cases (authentication, access control, navigation).

| Metric | Result |
|---|---:|
| Automated cases executed | 26 |
| Total executions | 52 |
| Passed | 52 |
| Failed | 0 |
| Skipped / Flaky | 0 / 0 |
| Duration | about 2.2 minutes |

**This is historical evidence, not the current result.** It predates the six new cases. The same 26 cases passed again in the latest run (52 of the 60 passing executions), so the expansion did not break them. The other 8 passing executions are the four new passing cases (`SYS-PAP-001`, `SYS-PAP-002`, `SYS-PAP-004`, `SYS-AUTH-008`) on two projects.

### 6.3 How the two runs differ

| | Baseline | Latest |
|---|---:|---:|
| Automated cases | 26 | 32 |
| Executions | 52 | 64 |
| Passed | 52 | 60 |
| Failed | 0 | 4 |
| Planned, not executed | 16 | 10 |

## 7. Failed cases and current status

| Case | Requirement | Projects | Result | Stopped at |
|---|---|---|---|---|
| `SYS-COL-001` | FR-18 | desktop, mobile | Timed out at 45 s | `05-collaboration.spec.js:86`, reading the paper as each accepted invitee |
| `SYS-PST-003` | FR-30 | desktop, mobile | Timed out at 45 s | `06-private-posts.spec.js:77`, waiting for the "Post saved." message after the writer saves an edit |

**Status: unresolved, not yet investigated in depth.** The tests were not fixed, no assertion or timeout was changed, and the Playwright traces have not yet been analysed. The root cause of each failure is therefore **not established**. Candidate explanations, none confirmed:

1. `SYS-COL-001` creates five extra users and accepts four invitations through the UI, followed by many API checks. It may exceed the 45-second per-test limit even if every check would pass.
2. `SYS-PST-003` may rely on a success message that the page removes when it reloads the post after saving.
3. In either case there may be a real application defect or performance problem that the tests correctly expose.

Because of these two failures there is currently **no passing automated evidence** for the collaborator permission tiers (FR-18) or for private-post read/write/revocation behaviour (FR-30). Any statement that those requirements are verified would be unsupported.

## 8. Requirements coverage

**Functional behaviour verified by a passing automated case:**

- FR-01 registration: unverified account creation and password-confirmation validation (email verification itself, `SYS-AUTH-009`, is planned).
- FR-02 login: UI rendering, wrong-password rejection, successful login.
- FR-03 password reset: 15-minute expiry, single use, superseded-token rejection, session revocation.
- FR-04 session handling: protected-route redirect and server-side sign-out.
- FR-05 role-based access: admin console and API restricted by role.
- FR-06 paper upload: valid upload and server-side validation of type, content, size, missing metadata and uploader role.
- FR-13 (private-library boundary only) and the SRS paper-permission rule: private papers are hidden from search and denied on direct access, and read access to a post about a paper does not grant access to the paper. Search and filtering as a feature (`SYS-PAP-003`) is planned.

**Smoke coverage only:** the 14 navigation pages, including references to FR-26 and FR-37.

**Covered by a case that currently fails:** FR-18, FR-30.

**No automated case executed:** FR-11, FR-15, FR-17, FR-19, FR-20, FR-25 to FR-28, FR-31 (planned), and the requirements with no catalogue case at all. An earlier read-only audit of the SRS, made before the six new cases were added, found 21 of the 41 functional requirements had no catalogue case. That count has not been recomputed since, and a full traceability matrix has not been produced.

**No claim is made that the SRS is fully covered.**

### Unresolved differences between the SRS and the implementation

1. **FR-07 metadata extraction.** The SRS requires automatic extraction of title, authors, abstract, year and DOI from an uploaded PDF. The inspected code stores the title and authors the user types and states that automatic extraction is not required. `SYS-PAP-001` therefore verifies FR-06 only. FR-07 is neither verified nor claimed.
2. **FR-01 institutional email.** The SRS asks for an institutional email for all users; the code enforces it only for researchers.
3. **FR-02 SAML.** Google SSO was found; SAML support was not confirmed, and SSO cannot be tested automatically here.
4. **FR-19 notifications.** The behaviour for notes or tags added to a followed paper has not been executed (`SYS-NOT-001` is planned).
5. **Collaborator "Edit" permission.** The SRS meaning is ambiguous. In the code, Edit allows tagging and extraction requests but paper metadata editing stays owner-only. The team should confirm the intended meaning.
6. **Paper permissions.** There is no dedicated requirement ID for the complete paper-access rule, so `SYS-PAP-004` is mapped to FR-13 plus the SRS cross-cutting rule.

## 9. Limitations

- **Two of 32 automated cases fail** and are unresolved (Section 7).
- **10 of 42 cases are not automated or executed.** Large areas of the SRS (annotations, tagging, discussions, messaging, notifications, export, public feed, likes and comments) have no executed functional test.
- **The 14 navigation tests are smoke checks** and say nothing about feature correctness.
- **Single browser engine.** Chromium only; no Firefox or Safari.
- **Rate limiting is not tested.** Limits are raised for the harness.
- **Test-only behaviour.** Reset tokens are exposed in API responses and email is written to the console, so real email delivery and the real reset-link journey are not exercised.
- **Not covered.** Performance, load, accessibility, and AI-feature behaviour.
- **Single run.** Each result comes from one execution. Repeat runs have not been used to measure flakiness.
- **Open safety review items.** Teardown empties the whole `.runtime/uploads` folder instead of deleting individually tracked files. This is safe only because that folder is private to the harness. Password-reset tokens can also appear in Playwright traces of failed password-reset tests, because they are returned in test-mode API responses. They are short-lived and single-use, and `reports/` is git-ignored. Neither item has been formally closed.
- **Folder location.** The runs were made with the framework at `system-tests/` in the repository root. The framework resolves `backend/` and `frontend/` relative to its own folder, so moving it (for example into `system_testing/`) breaks those paths until they are updated. This was found by reading the configuration, not by running tests from the new location.
- **Stray report file.** `npx playwright test --list` also triggers the Excel reporter, which wrote an empty file (`execution-data-2026-12-03T16-30-42.json`, 0 executions). It contains no results.

## 10. Remaining work

1. Investigate `SYS-COL-001` and `SYS-PST-003` from their traces and decide, for each failure, whether the cause is a test problem (timing, an unstable assertion) or an application defect. Fix without weakening the expected results, then re-run those cases.
2. Automate the 10 planned cases, starting with those on the highest-risk requirements (`SYS-PAP-003`, `SYS-AUTH-009`, `SYS-ANN-001`, `SYS-DIS-001`, `SYS-NOT-001`).
3. Produce a full SRS traceability matrix, and resolve the discrepancies in Section 8 with the team.
4. Close the two open safety review items (per-file upload cleanup and reset-token exposure in traces).
5. Repeat the full run to check stability, then regenerate and preserve the final reports.
6. Update this document with the actual results of every later run.

## 11. Evidence and how to reproduce

All paths are relative to `system-tests/`.

| Evidence | Location |
|---|---|
| Test case catalogue | `test-cases/test-cases.json`, `test-cases/CRP_System_Test_Cases.xlsx` |
| Latest run, Excel report | `reports/excel/CRP_System_Test_Results_2026-12-03T16-50-51.xlsx` |
| Latest run, execution data | `reports/excel/execution-data-2026-12-03T16-50-51.json` |
| Latest run, HTML report | `reports/html/index.html` (open with `npm run report`) |
| Latest run, machine-readable | `reports/results.json` |
| Baseline, Excel report | `reports/excel/CRP_System_Test_Results_2026-12-03T15-51-21.xlsx` |
| Baseline, execution data | `reports/excel/execution-data-2026-12-03T15-51-21.json` |

The HTML report and `results.json` are overwritten by each run and currently describe the latest run. The baseline is preserved in its Excel and execution-data files. The `reports/` folder is excluded from Git, so copy these files if they are needed for submission.

Commands (from `system-tests/`, using the dedicated test database only):

```powershell
npm run db:check
```
```powershell
npm test
```
```powershell
npm run report
```

See `system-tests/README.md` for setup, the one-time database allow-list, migrations, and the full safety model.
