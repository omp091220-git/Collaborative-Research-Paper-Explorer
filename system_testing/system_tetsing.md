# System Testing -- Collaborative Research Paper Explorer

## 1. Purpose

This document describes the black-box system-testing setup for the
Collaborative Research Paper Explorer (CRP), the test coverage currently
available, execution results, and the next testing activities.

The scope documented here is **System Testing**: - Black-box testing of
complete application workflows. - Acceptance-level testing against the
Software Requirements Specification (SRS). - Verification of role-based
access, permissions, validation, and user-visible behaviour.

Unit testing, white-box testing, code coverage targets, mutation
testing, and separate GUI-testing activities are outside the scope of
this document.

## 2. Technology and test environment

The system-test harness uses:

-   React and Vite for the frontend.
-   Express for the backend.
-   PostgreSQL/Neon for persistent data.
-   Playwright with Chromium for browser-based system tests.
-   Desktop and mobile browser projects.

The harness is located in `system-tests/` and starts the application
locally for testing. The configured test ports are:

  Component              Port
  ------------------ --------
  Backend              `5057`
  Frontend preview     `5177`

Tests use a dedicated Neon system-testing database. They must not run
against the main development or production database.

### Safety configuration

The harness includes safeguards intended to ensure that:

-   A dedicated `TEST_DATABASE_URL` is provided.
-   The test database is distinguishable from the main database.
-   The database host is checked against
    `TEST_DATABASE_ALLOWED_TARGETS`.
-   Production database targets are rejected.
-   Test email is written to the console rather than sent externally.
-   Local storage is used for test uploads.
-   External services such as Google SSO, Gemini, and ImageKit are
    disabled for the system-test environment.
-   Test-created accounts are marked so teardown can identify and remove
    them.

Never commit database credentials, tokens, or other secrets to Git.

## 3. Test organization

The system-test catalogue is maintained in:

-   `system-tests/test-cases/test-cases.json`
-   `system-tests/test-cases/CRP_System_Test_Cases.xlsx`

The catalogue contains 42 test cases with unique IDs. It distinguishes
automated cases from planned/manual cases and records requirement
mappings and expected behaviour.

The Playwright tests are organized into spec files under
`system-tests/tests/`. Shared setup, fixtures, database helpers, and
teardown logic are maintained under `system-tests/support/`.

## 4. Baseline execution results

The initial automated system-test suite was executed against the
dedicated system-testing database on 3 December 2026.

  Metric                               Result
  ---------------------------------- --------
  Test-case catalogue entries              42
  Automated test cases in baseline         26
  Desktop executions                       26
  Mobile executions                        26
  Total executions                         52
  Passed                                   52
  Failed                                    0
  Flaky                                     0
  Skipped                                   0

**Baseline result: 52 of 52 executions passed.**

The 26 automated cases were run in both desktop and mobile Chromium
projects. The run covered authentication, role-based access control, and
navigation/page-load checks.

The result applies only to the cases that were executed. It does not
establish that all SRS functional requirements are covered. In
particular, some navigation cases verify that a page loads; they do not
prove that every feature on that page works correctly.

### Baseline report files

The execution reports were generated under `system-tests/reports/`:

-   `reports/html/index.html`
-   `reports/results.json`
-   `reports/excel/CRP_System_Test_Results_2026-12-03T15-51-21.xlsx`
-   `reports/excel/execution-data-2026-12-03T15-51-21.json`

The reports directory is ignored by Git in the current harness
configuration. Preserve the generated reports separately if they are
required for submission or evidence.

## 5. Additional system tests prepared

After the baseline run, six additional test cases were added to the
Playwright suite:

  -----------------------------------------------------------------------
  Test ID                 Area                    Intended coverage
  ----------------------- ----------------------- -----------------------
  PAP-001                 Paper upload            Upload a valid PDF and
                                                  verify the paper and
                                                  PDF are available

  PAP-002                 Upload validation       Reject invalid PDF
                                                  content, invalid MIME
                                                  type, oversized files,
                                                  missing metadata, and
                                                  unauthorized upload
                                                  attempts

  PAP-004                 Paper permissions       Verify private-paper
                                                  visibility and prevent
                                                  unauthorized access
                                                  through UI and direct
                                                  API requests

  PST-003                 Private posts           Verify read-only and
                                                  write permissions,
                                                  outsider denial, and
                                                  access revocation

  COL-001                 Collaborations          Verify View, Comment,
                                                  and Edit collaborator
                                                  permissions and student
                                                  restrictions

  AUTH-008                Password reset          Verify password reset,
                                                  token expiry,
                                                  single-use behaviour,
                                                  and invalidation of
                                                  superseded tokens
  -----------------------------------------------------------------------

These cases are present in the test suite, but **they have not yet been
executed**. Their implementation and discovery by Playwright must not be
reported as a passing test result.

The updated catalogue contains 42 cases, of which 32 are marked
automated. The remaining 10 are still planned/manual. The six new cases
remain unverified until they are executed against the dedicated test
database.

### Static verification performed

The implementation work was checked using syntax validation and
Playwright test discovery. Playwright listed 64 test executions across
the six spec files and the desktop/mobile projects.

Test discovery does not start the application or connect to the
database. It confirms that Playwright can find the tests; it does not
confirm that the tests pass.

## 6. Harness support added for the expanded tests

The additional cases require shared test support:

-   **Additional test users:** create verified, run-marked accounts with
    the roles needed by the tests.
-   **Multiple authenticated actors:** use separate browser contexts or
    API sessions to represent different users within one test.
-   **PDF fixtures:** generate or provide a valid PDF and an invalid
    file disguised with a `.pdf` extension.
-   **Upload cleanup:** track files created by the current test run and
    remove only those files during teardown.
-   **Password-reset support:** configure a test-only rate-limit
    allowance and provide a narrowly scoped helper for testing token
    expiry.

These support features must be reviewed for safety before the expanded
suite is executed.

### Outstanding safety checks before execution

1.  Upload teardown must delete only files explicitly tracked as
    belonging to the current test run. It must never empty the entire
    uploads directory or remove unrelated files.
2.  Password-reset tokens must not be exposed in traces, screenshots,
    console output, error messages, or test reports.
3.  Database helpers must operate only on run-marked test accounts and
    must continue to use the existing database safety guard.
4.  No test may use the main or production database.

Until these checks are confirmed, the expanded suite must not be run.

## 7. SRS traceability and known gaps

The catalogue has been corrected against the available SRS mapping.
Important clarifications include:

-   AUTH-004 and AUTH-009 map to FR-01.
-   AUTH-008 maps to FR-03 and includes the 15-minute expiry and
    single-use expectations.
-   ANN-001 maps to FR-15.
-   NOT-001 covers notifications caused by an @mention or by a note/tag
    added to a followed paper.
-   PAP-001 maps to FR-06 and provisionally references FR-07.
-   PAP-004 maps to FR-13 and the SRS cross-cutting paper-permission
    rule.
-   EXP-001 remains mapped to FR-20; FR-35 and FR-36 are separate
    requirements.
-   NAV-008 and NAV-010 are smoke-test references for FR-26 and FR-37,
    not functional coverage.

The following implementation/specification discrepancies or ambiguities
remain to be resolved by the project team:

1.  **FR-07 metadata extraction:** the SRS describes automatic
    extraction of title, authors, abstract, year, and DOI, while the
    current upload flow appears to store title and author values entered
    by the user. Do not claim FR-07 automatic extraction is verified.
2.  **FR-01 institutional email:** the SRS appears to require
    institutional email for all users, while the inspected
    implementation enforces it only for researchers.
3.  **FR-02 SAML:** Google SSO was found, but SAML support was not
    confirmed.
4.  **FR-19 notifications:** the note/tag notification behaviour for
    followed papers requires execution-based verification.
5.  **Collaborator Edit permission:** the meaning of Edit is ambiguous.
    The inspected implementation allows certain collaboration actions
    but keeps paper metadata editing owner-only. The expected SRS
    interpretation should be confirmed.
6.  **Paper permissions:** PAP-004 uses FR-13 plus the cross-cutting
    permission rule because no dedicated functional requirement ID was
    identified for the complete access-control rule.

## 8. Running the system tests

Run commands from the `system-tests/` directory.

Build the test-case workbook:

``` bash
npm run cases:build
```

List discovered Playwright tests without executing them:

``` bash
npx playwright test --list
```

Run the suite:

``` bash
npm test
```

Open the HTML report:

``` bash
npm run report
```

Rebuild the Excel execution report from saved execution data without
rerunning tests:

``` bash
npm run report:excel
```

**Before running tests**, verify the dedicated test database environment
and the safety guard. Never place production credentials in the test
environment. Do not run the suite against the main database.

## 9. Current status and next steps

  Activity                                          Status
  ------------------------------------------------- -----------------------
  Initial catalogue of 42 cases                     Complete
  SRS mapping corrections                           Complete
  Baseline execution of 26 automated cases          52/52 passed
  Six additional cases implemented                  Written; not executed
  Static syntax checks and test discovery           Completed
  Review of upload cleanup safety                   Must be confirmed
  Review of password-reset token exposure           Must be confirmed
  Execution of the six additional cases             Pending
  Verification of final database and file cleanup   Pending

### Next steps

1.  Complete the safety review of upload-file cleanup and password-reset
    token handling.
2.  Review the new test helpers and assertions before database
    execution.
3.  Execute the new cases against the dedicated system-testing database
    only.
4.  Investigate genuine failures without weakening expected results.
5.  Verify that test-created database records and uploaded files are
    cleaned up.
6.  Regenerate and preserve the final execution reports.
7.  Update this document with actual results after execution.

## 10. Reporting rule

A test is considered passed only after it has been executed and its
actual result has been verified. A test being present in the catalogue,
implemented in a spec file, or listed by Playwright is not evidence that
it passed.

The current verified baseline remains **52/52 passing executions**. The
six additional cases are prepared but remain unverified.
