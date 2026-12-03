# GUI Test Report — Collaborative Research Paper Explorer (ScholarSphere)

**Date:** 3 December 2026
**Status of this report:** interim. All testing on the original code is finished. Bugs were fixed and re-tested. The final full re-run of the whole suite on the fixed code was still running when this report was written (123 of ~290 cases done, 120 passed, 0 failed, 3 blocked). The README rewrite has not been done yet.

## 1. Summary

| | Original code | After fixes |
|---|---|---|
| Test cases executed | 290 | 23 failed cases re-tested + 123 cases of the final re-run so far |
| PASS | 258 | all 23 fixed cases pass; 120 of 123 in the final re-run |
| FAIL | 27 | 4 (not fixed, see §5) |
| BLOCKED | 4 | 4 |
| NOT TESTED | 1 | 1 |

- **Bugs found:** 20 app bugs (2 High, 8 Medium, 10 Low), plus out-of-date tests and 2 setup problems. **17 bugs fixed**; 3 left open (4 failing test cases, listed in §5).
- **Existing test suites:** the old GUI suite failed 24 of 24 because its selectors were out of date. After updating them: `gui.suite` 24/24, `fr26` 48/48, `fr30` 52/52 pass.
- **Backend unit/integration tests after the fixes:** 1239 passed, 0 failed, 20 skipped.

## 2. How the testing was done

- The real stack was used: PostgreSQL 16 (all 35 migrations), Express backend (`EMAIL_SERVICE_MODE=console`, `STORAGE_PROVIDER=local`), and the Vite dev server. There were no mocks, except in the error-handling tests (ERR-*), where API failures were simulated on purpose.
- The browser was Chrome driven by Playwright 1.65. Sizes tested: desktop 1440×900, tablet 768×1024 and mobile 390×844. Light and dark themes were both tested.
- Four accounts were used: Student, Researcher (owner), a second Researcher, and System Admin. Each run started on a fresh database and seeded 5 papers + 15 bulk papers.
- On every step the suite also checked for uncaught JS errors, HTTP 5xx responses, React warnings, sideways scrolling, the error-boundary screen and broken images.
- Every case is marked PASS only after the result was checked: the DOM, the database row, the downloaded file or the clipboard.
- The new suite lives in `frontend/e2e/full/` (11 spec files) and is configured in `frontend/playwright.full.config.js`.
- Screenshots: `Screenshots/before-fixes/` (143 images, includes `bug-*.png` evidence) and `Screenshots/after-fixes/` (from the final re-run so far).

**Setup problems found**
1. The `backend/node_modules` folder in the zip was missing `@imagekit/nodejs`, so the server crashed on start. `npm ci` fixes it. `node_modules` should not be shipped in the zip.
2. The README's backend-test commands do not work as written. Setting `DATABASE_URL` equal to `TEST_DATABASE_URL` trips the safety guard, and `TEST_DATABASE_ALLOWED_TARGETS` is required but not mentioned. The working command is in §7.

**Areas covered:** landing page, register, login, e-mail verification, forgot/reset password, sidebar/header/mobile navigation, browser back/forward, direct URLs and 404s, upload (validation, size limit, fake PDF, duplicates, double-click), My Papers, all paper-details actions (save, AI dialog, collaborators, export in all formats, download, copy link/BibTeX/share, edit, visibility, tags, delete), PDF viewer, annotations, discussions, citation graph, Explore search/filters/sort/infinite scroll, Topic Explorer, taxonomy, tagging workspace, researcher search, collections, library, private posts (comments, likes, sharing, access), public feed and share links, collaboration invites, access requests, notifications, roles (student/researcher/admin), profile, settings, sessions, every page at 3 screen sizes, theme contrast, API failures, offline mode, slow/empty/invalid responses, and accessibility.

## 3. Bugs found

| # | Severity | Bug | Test(s) | Status |
|---|---|---|---|---|
| B1 | High | **Saving the profile always fails** ("Update Failed – Internal server error"). The header still shows the new value, but nothing is saved. Cause: `updateUserProfile` builds SQL with `= 1` instead of `= $1`. | PRF-02, PRF-03 | Fixed |
| B2 | High | **System admin gets HTTP 500 from `GET /api/papers`** (Explore page, monitoring). Cause: the COUNT query receives 1 parameter but uses none for admins. | ROLE-07 | Fixed |
| B3 | Medium | **Dark-mode styles follow the OS, not the app's theme toggle.** With app = dark and OS = light, "AI Summaries" is white on white and "Back" is invisible, and the comment and share dialogs are white. Cause: Tailwind v4 `dark:` needs `@custom-variant`. | THM-01 | Fixed |
| B4 | Medium | **Collections and bookmarks are stored only in the browser's localStorage.** They disappear in another browser or device, while the `collections` table stays empty. | COL-06, LIB-02 | Not fixed (needs a backend API) |
| B5 | Medium | **Explore "Reset" does not clear the topic filter.** A debounced effect put the old URL back. | SRC-14 | Fixed |
| B6 | Medium | **Settings "Save Preferences" shows "Saved" but saves nothing.** The switches reset on reload. | SET-01 | Fixed (saved per user in the browser) |
| B7 | Medium | **On a 390px phone, a researcher's profile menu is pushed off-screen** and cannot be tapped. | LAY-MOB-03 | Fixed |
| B8 | Medium | **The citation graph invents data for a real paper** (e.g. year 2021, "419 citations") when the paper has no stored citations. | PD-23 | Fixed (the focal paper now shows real data) |
| B9 | Medium | **Labels are not linked to their inputs** (upload dialog, profile form), and the settings checkboxes have no name. | A11Y-01, A11Y-02, SET-02 | Fixed |
| B10 | Medium | **Topic Explorer items and tag-picker options are mouse-only `<div>`s**, so they cannot be used with a keyboard. | A11Y-06, A11Y-07 | Fixed |
| B11 | Low | `<button>` nested inside `<a>` on the landing, dashboard, 404 and auth pages and in the navbar (invalid HTML, two Tab stops). | A11Y-03/04/05 | Fixed (`Button as={Link}`) |
| B12 | Low | Login shows "Invalid email or password" when the server cannot be reached. | ERR-07 | Fixed |
| B13 | Low | A student who opens `/admin/monitoring` is silently moved to the dashboard. | ROLE-04 | Fixed ("Admins only" message) |
| B14 | Low | An unknown URL while logged out shows the login page instead of a 404. | PUB-10 | Fixed |
| B15 | Low | `/papers/not-a-uuid` causes HTTP 500 from `/api/paper-tags/paper/:id`, because the UUID was checked after the database query. | NAV-26 | Fixed (400) |
| B16 | Low | DOI and publication year can be edited, but they are not shown anywhere. | PD-12 | Fixed |
| B17 | Low | The dashboard adds "Dr." to every researcher, so a name that already has it shows as "Dr. Dr. …". | PRF-05 | Fixed |
| B18 | Low | Collapsing the sidebar logs a React "setState while rendering" warning. | NAV-19 | Fixed |
| B19 | Low | When the session expires mid-use, the page shows "Session expired" next to misleading empty data, with no redirect to login. | ERR-13 | Not fixed |
| B20 | Low | There is no way in the UI to create a public post or set post visibility. The public feed can only be filled through the API. | FEED-02 | Not fixed (missing feature) |
| B21 | Low | Old Playwright suites were out of date (wrong labels and link names; the SSE stream was not mocked; CDN loads broke offline runs). | old suites | Fixed |

**Steps to reproduce the High bugs**
- **B1:** Log in → My Profile → change Affiliation → Save Profile Changes. *Expected:* the value is saved. *Actual:* red "Update Failed" toast, and the backend log shows `operator does not exist: uuid = integer`. Evidence: `Screenshots/before-fixes/bug-profile-save.png`.
- **B2:** Log in as SYSTEM_ADMIN → Explore Papers (or Admin Monitoring). *Expected:* the paper list loads. *Actual:* `500 GET /api/papers` (`bind message supplies 1 parameters, but prepared statement requires 0`).
- **B3:** Use a computer in light mode, switch the app to dark → open a paper. *Actual:* the "AI Summaries" button is unreadable. Evidence: `Screenshots/before-fixes/bug-theme-compare.png`.

## 4. Files changed for the fixes

Backend: `repositories/auth.repository.js`, `routes/paper.routes.js`, `controllers/paperTagAssignment.controller.js`, `services/citation.service.js`.
Frontend: `index.css`, `components/common/Button.jsx` (new `as` prop), `layout/Navbar.jsx`, `layout/Sidebar.jsx`, `papers/PaperMetadata.jsx`, `papers/PaperUploadModal.jsx`, `tags/HierarchicalTagPicker.jsx`, `routes/AdminRoute.jsx`, `routes/ProtectedRoute.jsx`, and these pages: Dashboard, ExplorePapers, Login, Profile, Settings, Landing, NotFound, ForgotPassword, ResetPassword, VerifyEmail, PaperDetails, PaperTagging, PublicFeedLayout, TopicTaxonomy (the last eight only had their link/button nesting fixed).
Tests: `frontend/e2e/full/*` (new), `frontend/playwright.full.config.js` (new), `e2e/gui.suite.spec.js` and `e2e/fr26.publicFeed.spec.js` (selectors updated), `.gitignore`.
All fixes pass ESLint and `vite build`. Line endings (CRLF) were kept.

## 5. Not fixed / not tested

- **B4 (collections and bookmarks in localStorage):** a real fix needs new backend endpoints, and the existing browser data would have to be moved over. That is too big a change to make safely here.
- **B19 (session expiry):** needs a global 401 handler in `services/api.js`. It is left for the team to decide how it should behave.
- **B20 (public posts):** this is a missing feature, not a broken one.
- **BLOCKED (4):** Google/institutional SSO (no OIDC credentials or internet), arXiv import (no internet), AI summary generation and AI tag suggestions (no `GEMINI_API_KEY`). The error handling when the key is missing *was* tested and passes.
- **NOT TESTED (1):** direct messages and groups. The components exist but are only used by the unused `pages/Dashboard.jsx`, so no page in the app reaches them.

**Observations (not counted as bugs):** every public page logs a "401 Unauthorized" console error from the session check. Researcher Search also lists students. The Recommendations empty state has a "Seed Sample Papers" button that writes sample data into the real database. A 300-character title is accepted. Search handles `%`, `'`, `<script>` and SQL-like input safely.

## 6. Test cases (290)

"Status (original code)" is the result on the code as received. "After fixes" shows one of: the re-test of a fixed bug, the result from the final re-run so far, or "not re-run yet" (the final re-run had not reached that case when this report was written).

| Test ID | Module / Feature | Test Scenario | Expected Result | Actual Result (original code) | Status (original code) | After fixes |
|---|---|---|---|---|---|---|
| PUB-01 | Landing page | Open / while logged out | Hero heading, Start Researching Free / Explore Papers / Public Feed buttons and footer render; no layout errors | Hero, 3 CTA buttons, 8 feature sections and footer rendered. | **PASS** | PASS |
| PUB-02 | Landing page | Click "Public Feed" in the header | Navigates to /feed | Opened /feed. | **PASS** | PASS |
| PUB-03 | Landing page | Click "Sign In" in the header | Navigates to /login | Opened /login. | **PASS** | PASS |
| PUB-04 | Landing page | Click "Get Started" in the header | Navigates to /register | Opened /register. | **PASS** | PASS |
| PUB-05 | Landing page | Click "Start Researching Free" in the main | Navigates to /register | Opened /register. | **PASS** | PASS |
| PUB-06 | Landing page | Click "Public Feed" in the main | Navigates to /feed | Opened /feed. | **PASS** | PASS |
| PUB-07 | Landing page | Click "Explore Papers" in the footer | Navigates to /(explore\|login) | Opened /login. | **PASS** | PASS |
| PUB-08 | Landing page | Header "Explore" while logged out | Protected page: user is sent to /login | Redirected to /login. | **PASS** | PASS |
| PUB-09 | Theme | Toggle theme on landing page and reload | html gets/loses the "dark" class and the choice survives a reload | Theme switched (dark→light) and persisted after reload. | **PASS** | PASS |
| PUB-10 | Routing | Open an unknown URL while logged out | A "page not found" screen is shown | Error: expect(locator).toBeVisible() failed Locator: getByRole('heading', { name: /Lost in the Scientific Literature\|not found/i }) | **FAIL** | PASS (re-tested) |
| PUB-11 | Routing | Open /dashboard directly while logged out | Redirect to /login | Redirected to /login. | **PASS** | PASS |
| PUB-12 | Auth pages | Links between auth pages (login ↔ register ↔ forgot ↔ verify) | Each link opens the right page | All 6 links navigated correctly. | **PASS** | PASS |
| REG-01 | Register form | Submit the empty form | Inline errors for required fields; no request sent; stays on /register | Errors shown:  Full Name* 0/150 Full name is required /  Email Address* 0/255 Email address is required /  Affiliation / Academic Institution* 0/255 Affiliation / institution is required | **PASS** | PASS |
| REG-02 | Register form | Invalid e-mail format "abc@" | A clear "valid email" error | Shows "valid email" error. | **PASS** | PASS |
| REG-03 | Register form | Password with 7 characters | Error says at least 8 characters; account not created | Error "at least 8 characters"; no DB row. | **PASS** | PASS |
| REG-04 | Register form | Password without an uppercase letter | Error about uppercase; account not created | Error about uppercase letter; no DB row. | **PASS** | PASS |
| REG-05 | Register form | Confirm password does not match | "Passwords do not match" hint; submit blocked | Hint shown, account not created. | **PASS** | PASS |
| REG-06 | Register form | Boundary: name field gets 200 characters | Field stops at 150 characters (backend limit) | Field kept 150 characters. | **PASS** | PASS |
| REG-07 | Register form | Research interests: suggested chip, custom chip, duplicate, remove | Chips toggle on/off, duplicates ignored, × removes | Suggested + custom chips added, case-insensitive duplicate ignored, removal works. | **PASS** | PASS |
| REG-08 | Register form | Role switch Student ↔ Researcher | Submit button label follows the selected role | Label changes with role. | **PASS** | PASS |
| REG-09 | Register form | Show / hide password buttons | Input type switches password ↔ text | Toggle works. | **PASS** | PASS |
| REG-10 | Register form | Valid Student registration | Success screen; DB row with role STUDENT and email_verified=false; verification mail logged | Success screen shown; DB row STUDENT / unverified; link logged by console mailer. | **PASS** | PASS |
| REG-11 | Register form | Valid Researcher registration | DB row with role RESEARCHER | Researcher account created. | **PASS** | PASS |
| REG-12 | Register form | Boundary: password of exactly 8 valid characters "Abcde1!x" | Accepted | Account created with 8-character password. | **PASS** | PASS |
| REG-13 | Register form | Register again with an existing e-mail | Error says the e-mail is already registered | Duplicate e-mail error shown. | **PASS** | PASS |
| REG-14 | Register form | Double-click the submit button | Only one account is created | Accounts created: 1. | **PASS** | PASS |
| REG-15 | Register form | Special characters in name: O'Brien-Müller <b>x</b> | Stored as typed and later shown as plain text (no HTML injection) | Name saved exactly and rendered as text on the dashboard. | **PASS** | PASS |
| LOG-01 | Login | Log in with a not-yet-verified account | Login refused with a message about verifying the e-mail | Blocked with verification message. | **PASS** | PASS |
| VER-01 | Verify e-mail | Open the verification link from the e-mail | Success message; email_verified=true | Account verified. | **PASS** | PASS |
| VER-02 | Verify e-mail | Open the same link a second time | Error or "already verified"; no crash | This verification token has already been used | **PASS** | PASS |
| VER-03 | Verify e-mail | Open /verify-email with a short garbage token and with a wrong 64-char token | Clear error messages and a resend form | Short token: "A valid 64-character verification token is required." Wrong token: "invalid or has expired". Resend form shown. | **PASS** | PASS |
| VER-04 | Verify e-mail | Resend form: empty, bad format, then valid e-mail | Validation errors first, then a neutral confirmation | Empty → required error; valid → confirmation. | **PASS** | PASS |
| LOG-02 | Login | Submit empty login form | Errors for e-mail and password | Both required errors shown. | **PASS** | PASS |
| LOG-03 | Login | Invalid e-mail format | "valid email" error | Format error shown. | **PASS** | PASS |
| LOG-04 | Login | Wrong password | Generic "invalid credentials" error, stays on /login | Invalid email or password | **PASS** | PASS |
| LOG-05 | Login | Unknown e-mail | Same generic error as a wrong password (no account enumeration) | Same generic error. | **PASS** | PASS |
| LOG-06 | Login | Show password button | Password becomes visible | Toggle works. | **PASS** | PASS |
| LOG-07 | Login | Valid login with e-mail in UPPER case + spaces | Logged in; lands on /dashboard | Logged in, dashboard shown. | **PASS** | PASS |
| LOG-08 | Login | "Remember email" checkbox | After sign-out the login form is pre-filled with the e-mail | E-mail pre-filled after sign-out. | **PASS** | PASS |
| LOG-09 | Login | Refresh the dashboard after login | Still logged in | Session kept after reload. | **PASS** | PASS |
| LOG-10 | Login | Open /login while already logged in | Sent to the dashboard (or a "you are signed in" state) | Ended on /dashboard. | **PASS** | PASS |
| LOG-11 | Login | Google / institutional SSO button | Redirects to the identity provider | OIDC_CLIENT_ID / OIDC_CLIENT_SECRET are not configured and the test machine has no internet access to Google. | **BLOCKED** | BLOCKED |
| FP-01 | Forgot password | Submit empty, then a bad format | Validation errors, nothing sent | Required and format errors shown. | **PASS** | PASS |
| FP-02 | Forgot password | Unknown e-mail | Same neutral message as for a real account | Neutral message. | **PASS** | PASS |
| RP-01 | Reset password | Open /reset-password with no token | "Invalid or Missing Link" with a way to request a new link | Message shown; link goes to /forgot-password. | **PASS** | PASS |
| RP-02 | Reset password | Full flow: request link, mismatch, weak password, valid reset, log in, reuse link | Validation errors for mismatch/weak; new password works; old one fails; link single-use | Mismatch + weak errors shown; reset succeeded; old password rejected; new accepted; reused link rejected. | **PASS** | PASS |
| NAV-01 | Sidebar navigation | Click "Dashboard" in the sidebar | Opens /dashboard, link marked active, page heading visible, no layout errors | Opened /dashboard; aria-current=null; no layout issues. | **PASS** | PASS |
| NAV-02 | Sidebar navigation | Click "My & Shared Posts" in the sidebar | Opens /posts, link marked active, page heading visible, no layout errors | Opened /posts; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-03 | Sidebar navigation | Click "Explore Papers" in the sidebar | Opens /explore, link marked active, page heading visible, no layout errors | Opened /explore; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-04 | Sidebar navigation | Click "Public Feed" in the sidebar | Opens /feed, link marked active, page heading visible, no layout errors | Opened /feed; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-05 | Sidebar navigation | Click "My Papers" in the sidebar | Opens /my-papers, link marked active, page heading visible, no layout errors | Opened /my-papers; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-06 | Sidebar navigation | Click "Access Requests" in the sidebar | Opens /access-requests, link marked active, page heading visible, no layout errors | Opened /access-requests; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-07 | Sidebar navigation | Click "Library & Bookmarks" in the sidebar | Opens /library, link marked active, page heading visible, no layout errors | Opened /library; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-08 | Sidebar navigation | Click "Collections" in the sidebar | Opens /collections, link marked active, page heading visible, no layout errors | Opened /collections; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-09 | Sidebar navigation | Click "Collaborations" in the sidebar | Opens /collaborations, link marked active, page heading visible, no layout errors | Opened /collaborations; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-10 | Sidebar navigation | Click "Discussions" in the sidebar | Opens /discussions, link marked active, page heading visible, no layout errors | Opened /discussions; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-11 | Sidebar navigation | Click "Researchers" in the sidebar | Opens /researchers, link marked active, page heading visible, no layout errors | Opened /researchers; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-12 | Sidebar navigation | Click "Topic Taxonomy" in the sidebar | Opens /taxonomy, link marked active, page heading visible, no layout errors | Opened /taxonomy; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-13 | Sidebar navigation | Click "Paper Tagging" in the sidebar | Opens /tagging, link marked active, page heading visible, no layout errors | Opened /tagging; aria-current=page; no layout issues. | **PASS** | PASS |
| NAV-14 | Header | Logo, "Explore" link and search box | Logo → /dashboard; Explore → /explore; search box → /explore | All three header controls navigate correctly. | **PASS** | PASS |
| NAV-15 | Header | Press "/" outside an input | Jumps to /explore; typing "/" inside an input does not | Shortcut works and is ignored while typing. | **PASS** | PASS |
| NAV-16 | Header | Profile menu items for a researcher | Shows name/role, My Profile, Settings, Sign Out; no Admin link; Escape closes it | Menu items correct; Escape closes; links work. | **PASS** | PASS |
| NAV-17 | Header | Notification bell | Opens a notifications panel (empty state for a new account) and closes again | Panel opened: All caught up! No notifications at this time | **PASS** | PASS |
| NAV-18 | Header | Upload Paper button in header | Opens the "Add Research Paper" dialog; Cancel closes it | Dialog opens and closes. | **PASS** | PASS |
| NAV-19 | Sidebar | Collapse and expand the sidebar; reload keeps the state | Sidebar narrows/widens with no console warnings; state saved in localStorage | Error: React warnings expect(received).toEqual(expected) // deep equality | **FAIL** | PASS (re-tested) |
| NAV-20 | Dashboard | Stat cards and quick links (Repository Papers, Saved Bookmarks, Active Collections, Pending Invites, Explore Repository, Taxonomy Explorer, View All) | Each opens its page | 7 dashboard links all navigate correctly. | **PASS** | PASS |
| NAV-21 | Dashboard | "Recently Added Literature" shows newest papers and opens one | Seeded papers listed; clicking a title opens /papers/:id | Newest seeded paper listed and opened. | **PASS** | PASS |
| NAV-22 | Browser history | Dashboard → Explore → Library, then Back, Back, Forward | Each step shows the right page without a blank screen | Back/forward restored each page correctly. | **PASS** | PASS |
| NAV-23 | Routing | Old URLs /bookmarks, /tags, /paper-tags | Redirect to /library, /taxonomy, /tagging | All 3 redirects work. | **PASS** | PASS |
| NAV-24 | Routing | Unknown URL inside the app while logged in | 404 page with a way back to the dashboard | 404 shown; link went to /dashboard. | **PASS** | PASS |
| NAV-25 | Routing | Open /papers/<valid-looking but unknown id> | A "not found" message, not a blank page or crash | Could not find paper Paper not found | **PASS** | PASS |
| NAV-26 | Routing | Open /papers/not-a-uuid | Friendly error, no crash | Error: HTTP 5xx responses expect(received).toEqual(expected) // deep equality | **FAIL** | PASS (re-tested) |
| NAV-27 | Routing | Reload on a deep page (/papers/:id) | Same paper is shown after reload, still logged in | Paper reloaded correctly. | **PASS** | PASS |
| UPL-01 | Upload paper | Open the dialog and switch tabs | "Upload PDF" and "Import from arXiv" tabs switch content; ✕ and Cancel close it | Tabs switch; Cancel closes. | **PASS** | PASS |
| UPL-02 | Upload paper | Fill title and authors but choose no file | Upload is not possible without a file; nothing uploaded | "Upload Paper" button stays disabled until a PDF is chosen. | **PASS** | PASS |
| UPL-03 | Upload paper | Choose a PDF called "my_great-paper.pdf" | Title auto-fills as "my great paper" | Title auto-filled from file name; file name and size shown. | **PASS** | PASS |
| UPL-04 | Upload paper | Leave Authors empty | Browser blocks submit ("Please fill out this field"); no request | Required-field validation stopped the submit. | **PASS** | PASS |
| UPL-05 | Upload paper | Choose a .txt file | "Invalid File Type" error; file not accepted | "Invalid File Type — Only PDF files are supported." | **PASS** | PASS |
| UPL-06 | Upload paper | Upload a text file renamed to .pdf | Server rejects it with a clear error; nothing stored | "Upload Failed" (HTTP 415) — The uploaded file is not a valid PDF. | **PASS** | PASS |
| UPL-07 | Upload paper | Boundary: choose a 31 MB PDF | "File Too Large" error before uploading (limit 30 MB) | "File exceeds maximum limit of 30 MB" shown. | **PASS** | PASS |
| UPL-08 | Upload paper | Valid upload: special characters in title, 3 authors, abstract | Success toast; dialog closes; paper on My Papers with all metadata; PDF stored | Uploaded; authors trimmed to ["Marie Curie","Pierre Curie","Niels Bohr"]; stored at uploads/1796317260128-8whlfws01pl.pdf. | **PASS** | PASS |
| UPL-09 | Upload paper | Boundary: 300-character title (database column is 255) | Either a clear validation error, or the title is accepted; never a server error | Accepted. | **PASS** | PASS |
| UPL-10 | Upload paper | Double-click "Upload Paper" | Only one paper is created | 1 paper created. | **PASS** | PASS |
| UPL-11 | Upload paper | "Check Duplicates" with the title of an existing paper | Warns that a similar paper exists | Upload PDF Import from arXiv Click to browse or drop PDF here PDF files only, up to 30 MB Paper Title * Authors * (comma | **PASS** | PASS |
| UPL-12 | Upload paper | arXiv tab: Import with empty ID, then with a bad ID | Import disabled while empty, then a clear "Import Failed" message | Empty: "Import Paper" disabled; bad ID: Invalid arXiv ID format. Expected e.g. "2301.00001" or "2301.00001v2". | **PASS** | PASS |
| UPL-13 | Upload paper | arXiv tab: import a real paper (1706.03762) | Paper metadata and PDF imported from arxiv.org | The test machine has no internet access to export.arxiv.org, so a real import cannot run. | **BLOCKED** | BLOCKED |
| MYP-01 | My Papers | Statistic cards | Total / Public / Private counts match the database | Cards show 8 total / 7 public / 1 private (DB agrees). | **PASS** | PASS |
| MYP-02 | My Papers | Filter buttons ALL / PUBLIC / PRIVATE | List shows only matching papers | Filters work. | **PASS** | PASS |
| MYP-03 | My Papers | Search box: title word, author, no match | List narrows; empty state for no match | Title and author search work; empty state shown for no match. | **PASS** | PASS |
| MYP-04 | My Papers | Sort: Title (A - Z) and (Z - A) | Cards re-order alphabetically | A–Z then Z–A order correct (8 cards). | **PASS** | PASS |
| MYP-05 | My Papers | Change visibility on a card (PUBLIC → PRIVATE → PUBLIC) | Badge and database value change each time | Visibility toggled both ways and saved. | **PASS** | PASS |
| MYP-06 | My Papers | Delete a paper from its card: Cancel, then Confirm | Cancel keeps it; Confirm removes it from the list and the database | Cancel kept the paper; Confirm deleted it. | **PASS** | PASS |
| PD-01 | Paper details | Open a paper you own | Owner box, title, authors, abstract, metadata (authors, upload date, file size, integrity check) and owner actions shown | All metadata and 9 owner actions visible. | **PASS** | PASS |
| PD-02 | Paper details | Save (bookmark) the paper, check Library, then un-save | "Saved to Library" toast, button turns "Saved", paper listed in Library; second click removes it | Save and un-save both reflected in Library. | **PASS** | PASS |
| PD-03 | Paper details | Open "AI Summaries" dialog and pick each perspective | Dialog shows Comprehensive / Brief / Technical options; Close works | Dialog and options work. | **PASS** | PASS |
| PD-04 | Paper details | Generate an AI summary | A summary is generated by Gemini and shown | GEMINI_API_KEY is not set and the test machine has no internet access, so real summary generation cannot run. | **BLOCKED** | BLOCKED |
| PD-05 | Paper details | Click "Generate Summary" without an AI key configured | A clear error, no endless spinner and no crash | AI summaries are not configured on this server | **PASS** | PASS |
| PD-06 | Paper details | Collaborators dialog: invalid e-mail, then invite a real user with ANNOTATE | Invalid e-mail refused; invite appears as pending in the dialog and in the database | Bad format blocked by the e-mail field; unknown user: "no message"; e2e.res.peer.bas2225@university.edu invited as ANNOTATE (pending). | **PASS** | PASS |
| PD-07 | Paper details | Export dialog: download "Original Paper (PDF)" and "Annotated Research Report (PDF)" | Both download as non-empty PDF files | Downloaded: Graph_Neural_Networks_for_Citation_Analysis_bas2225.pdf (652 bytes), Graph-Neural-Networks-for-Citation-Analysis-bas2225-research.pdf (12719 bytes). | **PASS** | PASS |
| PD-08 | Paper details | Export "AI Summary Report (PDF)" when no summary exists | Clear message that a summary is needed (or a report without a summary) | Downloaded Graph_Neural_Networks_for_Citation_Analy_summary.pdf. | **PASS** | PASS |
| PD-09 | Paper details | "Download PDF" button | The original PDF downloads | Graph Neural Networks for Citation Analysis bas2225.pdf (652 bytes). | **PASS** | PASS |
| PD-10 | Paper details | "Copy Link", "Share" and "BibTeX" buttons | Toast shown; clipboard holds the paper URL / a BibTeX entry with title and authors | URL copied twice; BibTeX entry copied with title and both authors. | **PASS** | PASS |
| PD-11 | Paper details | Recommendations | A "Related Literature" panel opens with results or an empty state; Close works | Empty state with "Seed Sample Papers" button shown. | **PASS** | PASS |
| PD-12 | Paper details | Edit metadata: empty title, year 3025, then a valid DOI + year | Empty title and impossible year refused; valid DOI/year saved and shown on the page | Error: DOI is saved but not shown anywhere on the paper page expect(locator).toContainText(expected) failed | **FAIL** | PASS (re-tested) |
| PD-13 | Paper details | Change visibility from the header pill | PUBLIC → PRIVATE saved, then back | Visibility changed and restored. | **PASS** | PASS |
| PD-14 | Paper details | Assign a topic tag, search the picker, then remove the tag | Tag chip appears with count 1 and is saved; removal clears it | Tag assigned (rows 1) and removed (rows 0). | **PASS** | PASS |
| PD-15 | Paper details | Content tabs: Overview, PDF Document Viewer, Annotations, Discussions, Citation Graph | Each tab shows its own content and updates ?tab= in the URL | Annotations→?tab=annotations, Discussions→?tab=discussions, Citation Graph→?tab=citations, Overview & Abstract→?tab=overview; PDF tab opens the full-screen reader. | **PASS** | PASS |
| PD-16 | PDF viewer | Read the PDF: page shows, zoom in/out, search text, Back to Papers | Page text rendered; zoom % changes; search finds the word; Back returns | Zoom 100% → 115% → 85%; search "2225 / 1 "; Back works. | **PASS** | PASS |
| PD-17 | Annotations | Add annotation: empty note, Markdown/LaTeX preview, then post | Empty note refused; preview renders; posted note appears in the list and the database | Post button disabled while empty; Markdown preview rendered bold text; annotation saved and listed. | **PASS** | PASS |
| PD-18 | Annotations | Edit and delete the annotation | Edited text saved; delete removes it | Edit saved; delete removed it. | **PASS** | PASS |
| PD-19 | Discussions | Start a discussion thread and reply | Thread and reply appear in the discussion panel and are saved | Thread created and shown. | **PASS** | PASS |
| PD-20 | Citation graph | Open the interactive graph, switch views, zoom, search a node, close | Graph modal works; all controls respond | Controls work. Note: the graph is labelled "Simulated Data" — it shows sample citations, not ones stored for this paper. | **PASS** | PASS |
| PD-23 | Citation graph | Focal-paper details in the graph for a new upload with no citations | Shows the paper's real year (or none) and no invented citation count | Error: graph shows 900 citations and year 2021 although the database has 0 citations and no year expect(received).toBeUndefined() | **FAIL** | PASS (re-tested) |
| PD-21 | Paper details | Delete from the details page: Cancel, then Confirm | Cancel keeps it; Confirm deletes and leaves the page | Deleted; moved to /my-papers. | **PASS** | PASS |
| PD-22 | Paper details | "Back" link at the top | Returns to the previous page | Back returned to /explore with the search kept. | **PASS** | PASS |
| SRC-01 | Explore search | Search a title keyword "Quantum" | Only matching papers; URL gets ?q=Quantum | Results: 1; URL ?q=Quantum. | **PASS** | PASS |
| SRC-02 | Explore search | Partial word "Protei" | Matches "Protein Folding…" | Partial match works. | **PASS** | PASS |
| SRC-03 | Explore search | Author name "Rosalind Franklin" | Finds her paper | Author search works. | **PASS** | PASS |
| SRC-04 | Explore search | Abstract words "surface codes" | Finds the quantum survey | Abstract search works. | **PASS** | PASS |
| SRC-05 | Explore search | Two keywords from different papers "Quantum Protein" | Either both papers (OR) or none (AND) — documented, no error | Phrase/AND matching: 0 result(s). | **PASS** | PASS |
| SRC-06 | Explore search | Keyword with no match "xyzzy-nothing" | Empty state with message and "Reset All Filters" that brings results back | Empty state + reset worked. | **PASS** | PASS |
| SRC-07 | Explore search | Empty / spaces-only search | Shows all papers (no error) | 12 papers shown. | **PASS** | PASS |
| SRC-08 | Explore search | Special characters: % _ ' " < > ; -- | No server error; no fake matches; page stays usable | % → 12; _ → 12; ' → 0; " → 12; <script> → 0; '; DROP TABLE papers; -- → 0; Café → 1 | **PASS** | not re-run yet |
| SRC-09 | Explore search | Very long query (500 characters) | No crash; empty state | Handled without error. | **PASS** | not re-run yet |
| SRC-10 | Explore search | Case-insensitive search "GRAPH neural" | Finds "Graph Neural Networks…" | Case-insensitive. | **PASS** | not re-run yet |
| SRC-11 | Explore filters | Sort "Title (A-Z)" and "Title (Z-A)" | Visible cards are in alphabetical / reverse order | A-Z and Z-A correct on 12 cards; sort saved in URL. | **PASS** | not re-run yet |
| SRC-12 | Explore filters | Sort "Oldest First" vs "Newest First" | Order flips | Newest first: "Bulk paper 15 bas2225…"; oldest first: "Graph Neural Networks for Cita…". | **PASS** | not re-run yet |
| SRC-13 | Explore filters | Source filter "arXiv Preprints" then "Uploaded PDFs" | arXiv shows none (none imported); Uploaded shows the uploads | arXiv: 0, uploaded: 12. | **PASS** | not re-run yet |
| SRC-14 | Explore filters | Topic filter: pick a topic with no papers, then the "Reset" button | Empty state for the topic; Reset clears search, topic and source | Error: expect(received).toBe(expected) // Object.is equality Expected: "" | **FAIL** | PASS (re-tested) |
| SRC-15 | Explore filters | Topic filter after tagging a paper with that topic | Only the tagged paper is listed | Topic "Microbiology" → 1 paper(s). | **PASS** | not re-run yet |
| SRC-16 | Explore view | Grid view / List view toggle | Layout switches and cards stay readable | Card width list 899px vs grid 310px. | **PASS** | not re-run yet |
| SRC-17 | Explore pagination | Scroll to the bottom with more than 12 results | Next batch loads automatically (infinite scroll), no duplicates | First batch 12, after scrolling 15, no duplicates. | **PASS** | not re-run yet |
| SRC-18 | Explore search | Open a result, then browser Back | Paper page opens; Back returns to the same search with the query kept | Query restored from the URL after Back. | **PASS** | not re-run yet |
| SRC-19 | Explore search | Search by year "2026" (placeholder says year is searchable) | Papers from that year are found | 1 result(s). | **PASS** | not re-run yet |
| SRC-20 | Explore search | Private paper of another user | Not visible to a student in search results | Private paper hidden (0 results for "Federated"). | **PASS** | not re-run yet |
| SRC-21 | Explore cards | "Save to library" from a card | Bookmark toggles and shows in Library | Saved from card; visible in Library. | **PASS** | not re-run yet |
| SRC-22 | Topic Explorer | Topic Explorer tab: pick a topic | Topic list loads; selecting shows its papers or an empty message | Topic selected; papers listed. | **PASS** | not re-run yet |
| FEED-01 | Public feed | Search box, tag filter and sort with no public posts | Empty state "No public posts yet"; controls work without errors | URL ?q=anything&tag=machine-learning; No public posts match your search. | **PASS** | not re-run yet |
| TAX-01 | Topic taxonomy | Search the taxonomy, Expand All / Collapse All | Tree filters to matching topics; expand/collapse change the visible rows | Rows: collapsed 6, expanded 39, after search 4. | **PASS** | not re-run yet |
| TAX-02 | Topic taxonomy | Add a root domain, add a child, edit it (researcher) | New tags appear in the tree and in the database | Root domain created. | **PASS** | not re-run yet |
| RSR-01 | Researcher search | Search by name, no match, clear, open a profile | Matching people listed; empty message; Clear resets; profile page opens | Found; no-match message "No researchers found"; profile opened. | **PASS** | not re-run yet |
| TAGW-01 | Paper tagging workspace | Search publications and select one | Selected paper shows its tag panels | Paper selected; tag panels shown. | **PASS** | not re-run yet |
| TAGW-02 | Paper tagging workspace | AI "Generate Suggestions" | Suggested tags from Gemini | Needs GEMINI_API_KEY and internet access. | **BLOCKED** | BLOCKED |
| COL-01 | Collections | New Collection with empty name | "Create Collection" stays disabled until a name is typed | Disabled while empty; spaces-only name also blocked. | **PASS** | not re-run yet |
| COL-02 | Collections | Create a private collection with name and description | Toast "Collection Created"; card with name, description and "Private" badge | Created; still there after reload (same browser). | **PASS** | not re-run yet |
| COL-03 | Collections | Open the collection and add two papers | Both papers listed; card shows "2 papers" | Two papers added; card shows "2 papers". | **PASS** | not re-run yet |
| COL-04 | Collections | Create a second collection with the same name | Refused with a message (or clearly allowed) — no error | Allowed: 2 collections now share the name "Reading list sup2301". | **PASS** | not re-run yet |
| COL-05 | Collections | Delete a collection (Cancel, then Confirm) | Cancel keeps it; Confirm removes the card | Collections named "Reading list sup2301": 2 → 1. | **PASS** | not re-run yet |
| COL-06 | Collections | Log in from a different browser (fresh profile) and open Collections | The collection created earlier is there (stored on the server) | Error: collection missing in a new browser; collections table has 0 rows — data lives only in localStorage expect(received).toBeGreaterThan(expected) | **FAIL** | FAIL (not fixed) |
| LIB-02 | Library | Bookmark a paper, then log in from a different browser | Bookmark is still in the Library | Error: bookmark only exists in the first browser (localStorage) expect(received).toBeGreaterThan(expected) | **FAIL** | FAIL (not fixed) |
| POST-01 | Posts | New private post with empty title/content | Create is blocked with a message | Empty post not created. | **PASS** | not re-run yet |
| POST-02 | Posts | Create a post with Markdown and <script> in the content | Post saved; opening it shows text (HTML not executed) | Post created; script tag not executed. | **PASS** | not re-run yet |
| POST-03 | Posts | Like, comment (empty then valid) on own post | Like count goes to 1; Post Comment disabled while empty; valid comment shown and saved | Liked (1 like); comments 0 → 1. | **PASS** | not re-run yet |
| POST-04 | Posts | Edit post, then Cancel an edit | Saved edit persists after reload; cancelled edit keeps old text | Edit saved; cancel kept text. | **PASS** | not re-run yet |
| POST-05 | Posts | Manage access: grant a student READ access | Student sees the post in "My & shared posts" and can open it without edit controls | Student can read the shared post; no edit button. | **PASS** | not re-run yet |
| POST-06 | Posts | "Share post" button | Share link created / copied with a confirmation | / Explore Upload Paper 🔔 R Riya owner sup2301 Researcher ScholarSphere WORKSPACE Dashboard My & Sh | **PASS** | not re-run yet |
| POST-07 | Posts | Pagination buttons on "My & shared posts" | Previous disabled on page 1; Next disabled when there is no next page | Previous disabled; Next disabled with 1 post(s). | **PASS** | not re-run yet |
| CLB-01 | Collaborations | Invited researcher accepts the invitation from the Collaborations page | Invitation listed with Accept/Decline; after Accept the user becomes a collaborator | Invite accepted; collaborator row created. | **PASS** | not re-run yet |
| CLB-02 | Collaborations | Invited user declines an invitation | Invitation disappears; no access granted | Declined; no collaborator row. | **PASS** | not re-run yet |
| CLB-03 | Notifications | Owner gets a notification when the invite is accepted | Bell shows the new notification | 1 notification(s) in DB; shown in the bell panel. | **PASS** | not re-run yet |
| ACC-01 | Access requests | Student opens a private paper and requests VIEW access | Paper content hidden; "Request Access" sends a request; shows as pending | Request created (PENDING) and listed on the student's "My Requests" page. | **PASS** | not re-run yet |
| ACC-02 | Access requests | Owner filters received requests and approves | Request visible under PENDING; Approve gives the student access; abstract becomes visible to the student | Approved; student can now read the abstract; APPROVED filter lists it. | **PASS** | not re-run yet |
| ACC-03 | Access requests | Permission filter (VIEW / ANNOTATE / EDIT) and REJECTED / CANCELLED tabs | Lists filter without errors; empty states shown | REJECTED: 0, CANCELLED: 0, ALL: 1, EDIT filter: 1 | **PASS** | not re-run yet |
| LIB-01 | Library | Tabs "Saved Bookmarks" and "Reading Queue" | Both tabs open; empty states have an "Explore Papers" button that works | Reading Queue: "No papers in reading queue Track your re"; Explore button works. | **PASS** | not re-run yet |
| DSC-01 | Discussions page | Pick a paper and open its discussions | Discussion panel for that paper opens; "Details" link opens the paper | Panel opened with the thread from PD-19; Details link works. | **PASS** | not re-run yet |
| ROLE-01 | Student role | Sidebar and header for a student | Student menu (Dashboard, posts, Explore, Feed, My Library, Collections, Discussions, My Requests, Settings); no My Papers / Upload / Taxonomy | Student menu: Dashboard, My & shared posts, Explore Papers, Public Feed, My Library, Collections, Discussions, My Requests, Settings. | **PASS** | not re-run yet |
| ROLE-02 | Student role | Student opens a public paper | Can read and save; no Edit / Delete / Collaborators / Assign Tag; cannot add annotations | Read-only view: no owner actions, no Add Annotation. | **PASS** | not re-run yet |
| ROLE-03 | Student role | Student calls the upload API directly | HTTP 403 — backend enforces the role, not only the UI | HTTP 403. | **PASS** | not re-run yet |
| ROLE-04 | Student role | Student opens /admin/monitoring | Blocked with a clear "admins only" message | Error: user was silently moved to /dashboard expect(received).toMatch(expected) | **FAIL** | PASS (re-tested) |
| ROLE-05 | Researcher role | Researcher opens /admin/monitoring and calls an admin API | Page blocked; API returns 403 | Redirected to /dashboard; API 403. | **PASS** | not re-run yet |
| ROLE-06 | Researcher role | Non-owner researcher opens someone else's public paper | No Edit / Delete; can annotate public papers | Add Annotation buttons visible: 2. | **PASS** | not re-run yet |
| ROLE-07 | Admin role | Admin profile menu and Admin Monitoring dashboard | Menu has "Admin Monitoring"; dashboard loads storage/system sections without errors | Error: HTTP 5xx responses expect(received).toEqual(expected) // deep equality | **FAIL** | PASS (re-tested) |
| ROLE-08 | Admin role | Admin monitoring: every button (refresh / tabs / export) responds | Each control works without errors | Clicked: 🔄 Refresh, 📊 All Monitors, 💾 Storage Quota, ⚡ Redis Queues, 🧠 GenAI Consumption & Costs, Today, 7 Days, 30 Days, All Time, ➕ Record Test Token Usage. | **PASS** | not re-run yet |
| ROLE-09 | Admin role | Admin opens another user's private paper | Admin can view it (moderation) | Private paper visible to admin. | **PASS** | not re-run yet |
| PRF-01 | Profile | Open My Profile | Shows name, role, affiliation and interests; no "Dr." added to a student | Details shown. | **PASS** | not re-run yet |
| PRF-02 | Profile | Change affiliation and click "Save Profile Changes" | Success message; new value saved and still there after reload | Error: server error; message shown: "Update Failed" expect(received).toEqual(expected) // deep equality | **FAIL** | PASS (re-tested) |
| PRF-03 | Profile | Add a suggested and a custom interest, remove one, save | Interests saved as shown | Error: expect(received).toContain(expected) // indexOf Expected value: "Graph Mining" | **FAIL** | PASS (re-tested) |
| PRF-04 | Profile | Clear the name and save | Required-field error; name unchanged | Browser required-field check stopped the save. | **PASS** | not re-run yet |
| PRF-05 | Profile | Name shown in dashboard greeting | Name exactly as registered (no extra "Dr." prefix) | Error: greeting adds "Dr." to every researcher expect(received).toBe(expected) // Object.is equality | **FAIL** | PASS (re-tested) |
| SET-01 | Settings | Toggle notification switches, "Save Preferences", reload | Toast "Preferences Saved" and the switches keep their new state after reload | Error: toggle reset to false after reload — preferences are not stored anywhere expect(received).toBe(expected) // Object.is equality | **FAIL** | PASS (re-tested) |
| SET-02 | Settings | Notification switches have readable labels | Each checkbox has an accessible name | Error: expect(received).toBe(expected) // Object.is equality Expected: 0 | **FAIL** | PASS (re-tested) |
| SET-03 | Settings | "Sign Out" on the Settings page | Logs out and goes to /login | Signed out. | **PASS** | not re-run yet |
| SES-01 | Session | Sign out, then press browser Back | Protected page is not shown again; user stays on /login | After Back: /login; /api/auth/me → 401. | **PASS** | not re-run yet |
| SES-02 | Session | Session cookie removed while on a page, then navigate | User is sent to /login on the next protected request | Redirected to /login. | **PASS** | not re-run yet |
| SES-03 | Session | Same account in two tabs; sign out in one | Other tab is logged out on its next request | Second tab sent to /login. | **PASS** | not re-run yet |
| LAY-D01 | Layout Desktop 1440×900 | Public page / | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D02 | Layout Desktop 1440×900 | Public page /login | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D03 | Layout Desktop 1440×900 | Public page /register | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D04 | Layout Desktop 1440×900 | Public page /forgot-password | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D05 | Layout Desktop 1440×900 | Public page /verify-email | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D06 | Layout Desktop 1440×900 | Public page /reset-password | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D07 | Layout Desktop 1440×900 | Public page /feed | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D08 | Layout Desktop 1440×900 | /dashboard (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D09 | Layout Desktop 1440×900 | /explore (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D10 | Layout Desktop 1440×900 | /my-papers (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D11 | Layout Desktop 1440×900 | /access-requests (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D12 | Layout Desktop 1440×900 | /library (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D13 | Layout Desktop 1440×900 | /collections (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D14 | Layout Desktop 1440×900 | /collaborations (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D15 | Layout Desktop 1440×900 | /discussions (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D16 | Layout Desktop 1440×900 | /taxonomy (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D17 | Layout Desktop 1440×900 | /tagging (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D18 | Layout Desktop 1440×900 | /posts (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D19 | Layout Desktop 1440×900 | /researchers (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D20 | Layout Desktop 1440×900 | /profile (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D21 | Layout Desktop 1440×900 | /settings (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-D22 | Layout Desktop 1440×900 | Paper details page (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T01 | Layout Tablet 768×1024 | Public page / | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T02 | Layout Tablet 768×1024 | Public page /login | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T03 | Layout Tablet 768×1024 | Public page /register | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T04 | Layout Tablet 768×1024 | Public page /forgot-password | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T05 | Layout Tablet 768×1024 | Public page /verify-email | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T06 | Layout Tablet 768×1024 | Public page /reset-password | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T07 | Layout Tablet 768×1024 | Public page /feed | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T08 | Layout Tablet 768×1024 | /dashboard (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T09 | Layout Tablet 768×1024 | /explore (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T10 | Layout Tablet 768×1024 | /my-papers (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T11 | Layout Tablet 768×1024 | /access-requests (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T12 | Layout Tablet 768×1024 | /library (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T13 | Layout Tablet 768×1024 | /collections (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T14 | Layout Tablet 768×1024 | /collaborations (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T15 | Layout Tablet 768×1024 | /discussions (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T16 | Layout Tablet 768×1024 | /taxonomy (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T17 | Layout Tablet 768×1024 | /tagging (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T18 | Layout Tablet 768×1024 | /posts (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T19 | Layout Tablet 768×1024 | /researchers (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T20 | Layout Tablet 768×1024 | /profile (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T21 | Layout Tablet 768×1024 | /settings (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-T22 | Layout Tablet 768×1024 | Paper details page (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M01 | Layout Mobile 390×844 | Public page / | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M02 | Layout Mobile 390×844 | Public page /login | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M03 | Layout Mobile 390×844 | Public page /register | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M04 | Layout Mobile 390×844 | Public page /forgot-password | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M05 | Layout Mobile 390×844 | Public page /verify-email | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M06 | Layout Mobile 390×844 | Public page /reset-password | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M07 | Layout Mobile 390×844 | Public page /feed | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M08 | Layout Mobile 390×844 | /dashboard (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M09 | Layout Mobile 390×844 | /explore (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M10 | Layout Mobile 390×844 | /my-papers (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M11 | Layout Mobile 390×844 | /access-requests (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M12 | Layout Mobile 390×844 | /library (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M13 | Layout Mobile 390×844 | /collections (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M14 | Layout Mobile 390×844 | /collaborations (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M15 | Layout Mobile 390×844 | /discussions (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M16 | Layout Mobile 390×844 | /taxonomy (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M17 | Layout Mobile 390×844 | /tagging (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M18 | Layout Mobile 390×844 | /posts (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M19 | Layout Mobile 390×844 | /researchers (researcher) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M20 | Layout Mobile 390×844 | /profile (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M21 | Layout Mobile 390×844 | /settings (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-M22 | Layout Mobile 390×844 | Paper details page (student) | Renders fully: no sideways scrolling, no error screen, no broken images, a heading is visible | OK | **PASS** | not re-run yet |
| LAY-MOB-01 | Mobile navigation | Hamburger menu on a phone: open, navigate, auto-close | Drawer opens; tapping "Collections" opens the page and closes the drawer | Drawer opened, link worked, drawer closed. | **PASS** | not re-run yet |
| LAY-MOB-02 | Mobile navigation | Bottom/compact header on a phone: profile menu and theme toggle | Both reachable and working at 390px | Profile menu and theme toggle work. | **PASS** | not re-run yet |
| THM-01 | Theme | Paper page with computer theme = light, app theme = dark | "Back" link and "AI Summaries" button text are readable (contrast ≥ 3:1) | Error: Back: 1.26:1 (text rgb(35,38,58) on rgb(16,17,27)); AI Summaries: 1.04:1 (text rgb(248,250,252) on rgb(248,244,255)) expect(received).toBeGreaterThanOrEqual(expected) | **FAIL** | PASS (re-tested) |
| THM-02 | Theme | Paper page with computer theme = dark, app theme = light | "Back" link and "AI Summaries" button text are readable (contrast ≥ 3:1) | Back: 8.03:1 (text rgb(0.869,0.022,252.894) on rgb(244,246,251)); AI Summaries: 6.63:1 (text rgb(15,23,42) on rgb(162,153,185)) | **PASS** | not re-run yet |
| THM-03 | Theme | Paper page with computer theme = dark, app theme = dark | "Back" link and "AI Summaries" button text are readable (contrast ≥ 3:1) | Back: 11.52:1 (text rgb(200,202,214) on rgb(16,17,27)); AI Summaries: 14.97:1 (text rgb(248,250,252) on rgb(39,29,66)) | **PASS** | not re-run yet |
| THM-04 | Theme | Paper page with computer theme = light, app theme = light | "Back" link and "AI Summaries" button text are readable (contrast ≥ 3:1) | Back: 7.85:1 (text rgb(0.372,0.044,257.287) on rgb(244,246,251)); AI Summaries: 16.35:1 (text rgb(15,23,42) on rgb(244,244,255)) | **PASS** | not re-run yet |
| ERR-01 | API errors | Explore when GET /api/papers returns HTTP 500 | Error message with a retry; retry works once the server is back | Message: "Upload Research Paper Papers Explorer 0 Topic Explorer 40 Topics / All Topics Biological &"; recovered. | **PASS** | not re-run yet |
| ERR-02 | API errors | Explore when the papers request is very slow (3 s) | A loading indicator is shown, then results | 1 loading placeholders visible during the wait; results shown after. | **PASS** | not re-run yet |
| ERR-03 | API errors | Explore when the API returns an empty list | Clean empty state ("no papers") — no crash | Empty state shown. | **PASS** | not re-run yet |
| ERR-04 | API errors | Explore when the API returns HTML instead of JSON | Handled as an error; page does not crash | ScholarSphere Research Explorer Explore research papers, browse hierarchical scientific topics, and discover granular pa | **PASS** | not re-run yet |
| ERR-05 | API errors | Paper details when GET /api/papers/:id fails with 500 | Error message on the page, not a blank screen | Could not find paper boom Try Again Return to Explore Papers | **PASS** | not re-run yet |
| ERR-06 | API errors | Upload when the server answers 500 | "Upload Failed" message; dialog stays open with the typed data | "Upload Failed — Storage unavailable"; inputs kept. | **PASS** | not re-run yet |
| ERR-07 | API errors | Login when the backend cannot be reached | Clear error, button usable again (no endless spinner) | Error: expect(received).toMatch(expected) Expected pattern: /network\|server\|connect\|failed\|error\|unable/i | **FAIL** | PASS (re-tested) |
| ERR-08 | Network | Go offline, navigate, then come back online | Pages show an error (not blank) while offline; work again online | Offline: R Riya owner bas2225 RESEARCHER ScholarSphere View Error A runtime error prevented this co; online reload OK. | **PASS** | not re-run yet |
| ERR-09 | Edge cases | Reload the page while an upload is in progress | No half-saved paper; page works after reload | Upload cancelled, nothing saved. | **PASS** | not re-run yet |
| ERR-10 | Edge cases | Leave the page while the paper list is still loading | No error and the new page works | Navigated away cleanly. | **PASS** | not re-run yet |
| ERR-11 | Edge cases | Double-click "Post Comment" on a post | Only one comment is saved | 1 comment saved. | **PASS** | not re-run yet |
| ERR-12 | Edge cases | Click "Save" on a paper 5 times quickly | Final bookmark state matches the button label | Button says "Saved", library has it. | **PASS** | not re-run yet |
| ERR-13 | Edge cases | API returns 401 in the middle of a session | App sends the user to /login | Error: expect(received).toMatch(expected) Expected pattern: /login/ | **FAIL** | FAIL (not fixed) |
| ERR-14 | Security | Student downloads the PDF of a private paper through the API | HTTP 403/404, no file | /api/papers/:id → 403, /api/papers/:id/download → 404, /api/papers/:id/pdf → 403, /api/papers/:id/file → 404 | **PASS** | not re-run yet |
| ERR-15 | Edge cases | Server-sent notifications stream fails | Bell still works, no crash | Bell panel still opens. | **PASS** | not re-run yet |
| FEED-02 | Posts | Create a PUBLIC post from the UI | There is a visibility choice when writing a post (README: "Control individual post visibility") | Error: only "New private post" exists; no way to publish a public post from the UI expect(received).toBeGreaterThan(expected) | **FAIL** | FAIL (not fixed) |
| FEED-03 | Public feed | Guest opens /feed and searches for a public post (created through the API) | Post listed; keyword and tag search find it; unknown keyword shows the empty state | Listed; text and tag search work; empty state for no match. | **PASS** | not re-run yet |
| FEED-04 | Public feed | Guest opens the public post and tries to like it | Post content shown; like asks the guest to sign in (no anonymous like) | Guest is asked to sign in. (2 like buttons on the page) | **PASS** | not re-run yet |
| FEED-05 | Public feed | Student likes, unlikes and comments on the public post | Like count 1 → 0; comment saved and shown; Post Comment disabled when empty | Like/unlike and comment work. | **PASS** | not re-run yet |
| FEED-06 | Public feed | Comment boundary: 2001 characters | Counter stops at 2000 or a clear error is shown | Field holds 2000 characters; counter shows 2000/2000. | **PASS** | not re-run yet |
| FEED-07 | Public feed | "Share" → shareable link, opened by a guest | Link generated; guest opening it sees the post | Link /share/posts/s_469d689af85e66e… opened by a guest. | **PASS** | not re-run yet |
| FEED-08 | Public feed | Guest opens a share link of a PRIVATE post | No private content; "not available" message | Share API → 200; guest sees: "Back to public feed This Post is Private The author has restricted access to thi". | **PASS** | not re-run yet |
| PD-24 | Paper details | Export as Markdown (.md) and BibTeX (.bib) | Text files download with the paper title inside | Graph-Neural-Networks-for-Citation-Analysis-sup2301-research.md (577 chars), Graph-Neural-Networks-for-Citation-Analysis-sup2301-research.bib (799 chars) | **PASS** | not re-run yet |
| MSG-01 | Messaging & groups | Direct messages and research groups (FR-31–FR-34) | Reachable from the UI | NOT TESTED: Not reachable: the messaging/group components are only imported by the old pages/Dashboard.jsx, which no route uses. The API exists, but there is no page to test in the browser. | **NOT TESTED** | NOT TESTED |
| A11Y-01 | Accessibility | Upload dialog fields are linked to their labels | getByLabel("Paper Title" / "Authors" / "Abstract") finds the inputs | Error: labels not linked: Paper Title, ^Authors, ^Abstract expect(received).toEqual(expected) // deep equality | **FAIL** | PASS (re-tested) |
| A11Y-02 | Accessibility | Profile form fields are linked to their labels | getByLabel("Full Legal Name" / "Affiliation") finds the inputs | Error: labels not linked: Full Legal Name, Affiliation expect(received).toEqual(expected) // deep equality | **FAIL** | PASS (re-tested) |
| A11Y-03 | Accessibility | No <button> nested inside a link on / | Each control is either a link or a button (one Tab stop, valid HTML) | Error: nested controls: Sign In, Get Started, Start Researching Free, Explore Papers, Public Feed expect(received).toEqual(expected) // deep equality | **FAIL** | PASS (re-tested) |
| A11Y-04 | Accessibility | No <button> nested inside a link on /dashboard | Each control is either a link or a button (one Tab stop, valid HTML) | Error: nested controls: Explore, Explore Papers, Explore Repository, Taxonomy Explorer expect(received).toEqual(expected) // deep equality | **FAIL** | PASS (re-tested) |
| A11Y-05 | Accessibility | No <button> nested inside a link on /no-such-page | Each control is either a link or a button (one Tab stop, valid HTML) | Error: nested controls: Explore, Go to Dashboard, Explore Papers expect(received).toEqual(expected) // deep equality | **FAIL** | PASS (re-tested) |
| A11Y-06 | Accessibility | Topic Explorer can be used with the keyboard | Tab reaches a topic and Enter selects it | Error: topic items are plain <div>s with only a mouse click handler expect(received).toBe(expected) // Object.is equality | **FAIL** | PASS (re-tested) |
| A11Y-07 | Accessibility | Tag picker options can be chosen with the keyboard | Option is focusable and Enter assigns it | Error: picker options are plain <div>s with only a mouse click handler expect(received).toBe(expected) // Object.is equality | **FAIL** | PASS (re-tested) |
| A11Y-08 | Accessibility | Every button on the main pages has a name; every image has alt text | No unnamed buttons or images without alt | All named. | **PASS** | not re-run yet |
| LAY-MOB-03 | Mobile navigation | Researcher on a 390px phone opens the profile menu from the header | All header buttons fit; "User profile menu" is on-screen and opens | profile button starts at x=389px, outside the 390px screen (cannot be tapped) | **FAIL** | PASS (re-tested) |

## 7. How to run the tests

```bash
# backend + frontend running (see README); backend .env: EMAIL_SERVICE_MODE=console,
# and raise LOGIN/FORGOT_PASSWORD/RESET_PASSWORD/RESEND_VERIFICATION *_RATE_LIMIT_MAX_ATTEMPTS for test runs
cd frontend
E2E_BACKEND_LOG=/path/to/backend-output.log \
E2E_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/research_explorer \
npx playwright test -c playwright.full.config.js
node e2e/full/make-report.mjs        # writes ../e2e-results/test-cases.md

# backend tests (separate database)
cd backend
export TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/research_explorer_test
export TEST_DATABASE_ALLOWED_TARGETS='[{"host":"localhost","port":5432,"database":"research_explorer_test"}]'
unset DATABASE_URL && npm test
```
