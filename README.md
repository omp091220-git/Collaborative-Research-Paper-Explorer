# Collaborative Research Paper Explorer (CRP)

A web application for uploading, organising, annotating, discussing and sharing academic research papers. Users sign in with role-based accounts, upload or import PDFs, annotate them, collaborate with other users on a per-paper basis, generate AI-assisted summaries and tag suggestions, and publish posts to a public feed.

This is an academic software-engineering project. This README describes what the repository contains as of the last source inspection. Sections state explicitly which features are fully implemented, partially implemented, or only planned.

> **Repository:** <https://github.com/omp091220-git/Collaborative-Research-Paper-Explorer>

---

## Table of Contents

1. [Project Introduction](#1-project-introduction)
2. [Features](#2-features)
3. [Screenshots and UI Preview](#3-screenshots-and-ui-preview)
4. [Technology Stack](#4-technology-stack)
5. [System Architecture](#5-system-architecture)
6. [Directory Structure](#6-directory-structure)
7. [Installation and Setup](#7-installation-and-setup)
8. [Environment Variables](#8-environment-variables)
9. [Database Design](#9-database-design)
10. [API Documentation](#10-api-documentation)
11. [Authentication and Authorization](#11-authentication-and-authorization)
12. [PDF Processing and Asset Extraction](#12-pdf-processing-and-asset-extraction)
13. [Testing and CI/CD](#13-testing-and-cicd)
14. [Security Considerations](#14-security-considerations)
15. [Known Limitations](#15-known-limitations)
16. [Future Improvements](#16-future-improvements)
17. [Troubleshooting](#17-troubleshooting)
18. [Contributing and Git Workflow](#18-contributing-and-git-workflow)
19. [Contributors](#19-contributors)
20. [License](#20-license)

---

## 1. Project Introduction

**Problem.** Research papers, personal notes, discussions and reading lists are usually scattered across separate tools. CRP puts them in one place: a shared library of PDFs with annotations, per-paper collaboration, tagging, summaries and a social layer for researchers.

**Intended users** (the three roles defined in the database and code):

| Role | Purpose |
|---|---|
| `STUDENT` | Default account type. Can browse, read, annotate, comment and star papers. |
| `RESEARCHER` | Everything a student can do, plus uploading and importing papers (see [Section 11](#11-authentication-and-authorization)). |
| `SYSTEM_ADMIN` | Platform administration and monitoring. This role cannot be created through a plain `INSERT` (blocked by a database trigger). |

**Repository layout at a glance:** a React single-page application (`frontend/`), an Express REST API (`backend/`), PostgreSQL migrations (`backend/migrations/`) and a separate system-testing framework (`system_testing/`).

---

## 2. Features

Status legend: **Implemented** = routes, services and (where applicable) UI pages exist in the source. **Partial** = implemented with a noted gap or dependence on configuration. Features were assessed by reading the source and the automated test suites; they were **not** all exercised manually for this README.

### 2.1 Authentication and accounts

| Feature | Status | Notes |
|---|---|---|
| Registration, login, logout | Implemented | bcrypt-hashed passwords, JWT, server-side sessions |
| Email verification, resend verification | Implemented | Delivery depends on `EMAIL_SERVICE_MODE` (see below) |
| Forgot / reset password | Implemented | Hashed, single-use, 15-minute tokens |
| Institutional email-domain restriction | Implemented | `ALLOWED_EMAIL_DOMAINS` |
| Google / OIDC single sign-on | Partial | Only active when OIDC/Google credentials are configured |
| Session idle timeout and revocation | Implemented | 30-minute inactivity by default |
| Profile and account-type management | Implemented | `/api/auth/profile`, `/api/users/me/account-type` |

### 2.2 Paper management

| Feature | Status | Notes |
|---|---|---|
| PDF upload | Implemented | PDF only, 30 MiB limit (route and DB constraint) |
| Import by arXiv ID / DOI | Implemented | `POST /api/papers/import`; uses arXiv and Crossref public endpoints |
| Duplicate check, search, my-papers, stars | Implemented | |
| Public / private paper visibility | Implemented | `PUBLIC` or `PRIVATE` |
| Access requests for private papers | Implemented | Request, approve, reject, cancel, audit trail |
| Citation graph | Implemented | `GET /api/papers/:id/citation-graph`; rendered with D3 |
| In-browser PDF viewer | Implemented | `react-pdf` / `pdfjs-dist` |
| Pluggable file storage | Implemented | `local`, `imagekit` or `s3` |

### 2.3 Annotation and collaboration

| Feature | Status | Notes |
|---|---|---|
| Annotations on papers | Implemented | `/api/annotations` |
| Paper comments | Implemented | |
| Per-paper collaborators and invitations | Implemented | Permission levels `VIEW`, `ANNOTATE`, `EDIT`, `OWNER` |
| Discussion threads and messages | Implemented | Per paper |
| Notifications (list, read, delete, live stream) | Implemented | `GET /api/notifications/stream` |
| Real-time co-editing of annotations | **Not implemented** | Collaboration is request/response; no WebSocket layer was found |

### 2.4 AI-assisted features

| Feature | Status | Notes |
|---|---|---|
| Structured paper summaries | Partial | Types: `comprehensive`, `brief`, `technical`, `layperson`. Requires `GEMINI_API_KEY`; processed by a background worker |
| AI tag suggestions | Partial | Uses Gemini when configured, otherwise a deterministic semantic-matching fallback |
| Summary PDF export | Implemented | `GET /api/papers/:id/export/summary-pdf` |
| Research export (report/PDF) | Implemented | `GET /api/papers/:paperId/export` |

### 2.5 PDF figure/table extraction

| Feature | Status | Notes |
|---|---|---|
| Background extraction of figures, charts and tables | Implemented, heuristic | See [Section 12](#12-pdf-processing-and-asset-extraction). Accuracy depends on PDF layout |

### 2.6 Tagging and discovery

| Feature | Status | Notes |
|---|---|---|
| Hierarchical topic taxonomy | Implemented | `/api/tags` |
| Paper-tag assignment (paper, section, annotation level) | Implemented | `/api/paper-tags` |
| Tag duplicate detection and consolidation | Implemented | |
| Paper recommendations | Implemented | `/api/recommendations` |
| Researcher search, profiles, publication discovery | Implemented | Publication discovery relies on external bibliographic data |

### 2.7 Social and messaging

| Feature | Status | Notes |
|---|---|---|
| Public feed and posts (likes, comments, reposts, share links) | Implemented | |
| Private posts with READ/WRITE permissions | Implemented | |
| Direct messages with message requests | Implemented | |
| Group chat with membership review | Implemented | |

### 2.8 Administration

| Feature | Status | Notes |
|---|---|---|
| Monitoring dashboard (overview, storage, forecast, GenAI usage, diagnostics, audit export) | Implemented | `/api/admin/monitoring/*`, UI at `/admin/monitoring` |
| Redis monitoring | Partial | Only when Redis is configured |

---

## 3. Screenshots and UI Preview



| Landing page | `/` | ![Landing page](docs/screenshots/landing.png) |
| Dashboard | `/dashboard` | ![Dashboard](docs/screenshots/dashboard.png) |
| Paper details and PDF viewer | `/papers/:id` | ![Paper details](docs/screenshots/paper-details.png) |
| Public feed | `/feed` | ![Public feed](docs/screenshots/public-feed.png) |


**Frontend routes** (from `frontend/src/routes/AppRoutes.jsx`):

| Group | Routes |
|---|---|
| Public | `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/feed`, `/feed/:postId`, `/share/posts/:token`, `/posts/share/:token` |
| Authenticated | `/dashboard`, `/posts`, `/posts/:postId`, `/explore`, `/my-papers`, `/access-requests`, `/papers/:id`, `/library`, `/collections`, `/collaborations`, `/discussions`, `/taxonomy`, `/tagging`, `/profile`, `/settings`, `/researchers`, `/researchers/:id`, `/messages` |
| Admin | `/admin/monitoring` |

`/bookmarks`, `/tags` and `/paper-tags` redirect to `/library`, `/taxonomy` and `/tagging`.

---

## 4. Technology Stack

Only technologies found in `package.json`, configuration or source are listed.

| Layer | Technology |
|---|---|
| Frontend framework | React 19, React Router 7 |
| Frontend build / styling | Vite 8, Tailwind CSS 4, `lucide-react` icons |
| Frontend libraries | axios, D3 (citation graph), `react-pdf` + `pdfjs-dist` (PDF viewing) |
| Backend runtime | Node.js (ES modules); CI runs Node 22 |
| Backend framework | Express 5 |
| Database | PostgreSQL via `pg` (Neon is referenced in the production CD pipeline) |
| Authentication | `jsonwebtoken`, `bcryptjs`, `cookie-parser`, optional OIDC/Google SSO |
| File upload | `multer` |
| Storage backends | Local filesystem, ImageKit (`@imagekit/nodejs`), S3-compatible (`@aws-sdk/client-s3`) |
| PDF processing | `pdfjs-dist` (legacy build), `@napi-rs/canvas`, `pdf-lib`, `@pdf-lib/fontkit` |
| AI | Google Gemini via the REST `generativelanguage.googleapis.com` endpoint (no SDK) |
| Email | Gmail API (OAuth 2.0), or `console` / `disabled` modes |
| Optional | Redis (monitoring) |
| Testing | Node built-in test runner, Supertest, Playwright, custom system-testing framework |
| Tooling | ESLint, nodemon |
| CI/CD and hosting | GitHub Actions, Vercel (frontend and serverless backend entry), Render (referenced as a backend deploy target in `cd.yml`) |

---

## 5. System Architecture

### 5.1 Overview

```mermaid
flowchart LR
    Browser["Browser<br/>React SPA"] -->|"HTTPS /api/*<br/>httpOnly cookie"| API["Express API<br/>backend/src/app.js"]
    API --> Auth["Auth, session and<br/>RBAC middleware"]
    Auth --> Routes["Routes and controllers"]
    Routes --> Services["Services"]
    Services --> DB[("PostgreSQL")]
    Services --> Storage["Storage service<br/>local / ImageKit / S3"]
    Services --> Gemini["Google Gemini API"]
    Services --> Ext["arXiv / Crossref"]
    Services --> Mail["Gmail API"]
    Services -.optional.-> Redis[("Redis")]
    Server["server.js"] --> W1["Extraction supervisor"]
    Server --> W2["Summary worker"]
    W1 --> DB
    W2 --> DB
    W1 --> Storage
    W2 --> Gemini
```

**Frontend responsibilities.** Routing, forms and UI state, PDF display, citation-graph rendering, and calling the API through an axios instance with `baseURL: '/api'`. Route guards (`ProtectedRoute`, `AdminRoute`) restrict navigation, but the backend remains the authority for authorization. In development, Vite proxies `/api` to `API_PROXY_TARGET` (default `http://localhost:5000`).

**Backend responsibilities.** Validation, authentication, authorization, business logic, persistence, storage access, third-party calls and background job processing.

### 5.2 Authentication flow

```mermaid
sequenceDiagram
    participant U as Browser
    participant A as Express API
    participant S as Session service
    participant D as PostgreSQL
    U->>A: POST /api/auth/login (email, password)
    A->>D: Load user, compare bcrypt hash
    A->>S: Create session row
    S->>D: INSERT user_sessions
    A-->>U: Set httpOnly "token" cookie (JWT)
    U->>A: Authenticated request (cookie or Bearer header)
    A->>A: Verify JWT signature
    A->>S: Validate session (cache, then DB)
    S-->>A: Active, not revoked, within idle timeout
    A-->>U: Response and refreshed cookie
```

### 5.3 Upload, storage and extraction flow

```mermaid
flowchart TD
    Up["POST /api/papers/upload<br/>multipart PDF"] --> Chk["Check auth, role and<br/>PDF type, max 30 MiB"]
    Chk --> Store["storage.service<br/>local / ImageKit / S3"]
    Store --> Row["INSERT papers row"]
    Row --> Job["INSERT paper_extraction_jobs<br/>status: pending"]
    Job --> Sup["Extraction supervisor polls queue"]
    Sup --> Claim["Claim job with lease"]
    Claim --> WT["Worker thread:<br/>pdf.js, region detection, crop"]
    WT --> Stage["Write to staging directory"]
    Stage --> Tx["Transaction: promote files,<br/>INSERT paper_assets, mark completed"]
    Tx --> UI["GET /api/papers/:paperId/assets"]
```

The exact point at which a job is created (on upload versus on a manual `POST /api/papers/:paperId/extract`) was not traced end to end for this README. Both paths exist: the route `POST /api/papers/:paperId/extract` requires `EDIT` permission and `paperAsset.service.js` creates jobs.

### 5.4 Background workers

`backend/src/server.js` connects to the database, then starts two in-process workers before listening:

| Worker | Source | Role |
|---|---|---|
| Extraction supervisor | `workers/extractionSupervisor.js` | Polls `paper_extraction_jobs`, claims jobs with a lease, enforces concurrency (default 2), recovers orphaned jobs and staging directories, shuts down gracefully |
| Summary worker | `workers/summaryWorker.js` | Processes `paper_summary_jobs`, calls Gemini and stores results |

On Vercel, `backend/api/index.js` exports the Express app for a serverless function. Long-lived in-process workers started by `server.js` are not part of that entry point; see [Known Limitations](#15-known-limitations).

### 5.5 External integrations

| Integration | Used for | Required |
|---|---|---|
| Google Gemini | Summaries, tag suggestions | Optional (features degrade or are unavailable) |
| arXiv, Crossref | Paper import, metadata, publication discovery | No credentials needed |
| Gmail API | Verification and reset emails | Optional (`console`/`disabled` modes exist) |
| Google / OIDC | SSO | Optional |
| ImageKit, S3 | Cloud file storage | Optional (`local` is the default) |
| Redis | Monitoring | Optional |

---

## 6. Directory Structure

```text
.
├── backend/
│   ├── api/index.js              Vercel serverless entry (exports Express app)
│   ├── migrations/               36 registered SQL migrations + schema.sql
│   └── src/
│       ├── app.js, server.js     Express app and process entry point
│       ├── config/               env, database, storage, pricing
│       ├── controllers/
│       ├── middleware/           authenticate, authorize, paperAccess, rateLimiter, errorHandler
│       ├── routes/               one file per API module
│       ├── services/             business logic and integrations
│       ├── repositories/         database access
│       ├── workers/              extraction supervisor/processor/worker thread, summary worker
│       ├── utils/                PDF geometry, captions, cropping, dedup, JWT, roles, email
│       ├── scripts/              migrate, migrateProduction, migrateStorage, migrateToImageKit
│       └── test/                 backend tests
├── frontend/
│   ├── e2e/                      Playwright specs (FR-26, FR-30)
│   └── src/                      pages, components, routes, context, hooks, services
├── database/                     Older copy of migrations (see note)
├── docs/                         System_design/, Object_Design/
├── scripts/                      fr26-browser-server.mjs (test helper)
├── system_testing/               System-testing framework and its documentation
├── uploads/                      Local upload directory
├── .github/workflows/            ci.yml, cd.yml
├── CD_SETUP.md                   Deployment pipeline guide
├── SYSTEM_TESTING.md             System-testing summary
├── vercel.json                   Vercel service routing
└── .env.example, backend/.env.example
```

> **Note:** The top-level `database/` folder is not kept in sync with `backend/migrations/`. The migration runner uses `backend/migrations/`.

---

## 7. Installation and Setup

### 7.1 Prerequisites

| Software | Requirement |
|---|---|
| Node.js | 22 or newer (CI uses 22) |
| npm | Bundled with Node.js |
| PostgreSQL | A local server, or a hosted database such as Neon. CI uses PostgreSQL 16 |
| Git | Any recent version |

Optional: Redis, Gmail API credentials, Google/OIDC credentials, a Gemini API key, ImageKit or S3 credentials.

### 7.2 Clone and install

```bash
git clone https://github.com/omp091220-git/Collaborative-Research-Paper-Explorer.git
cd Collaborative-Research-Paper-Explorer
```

```bash
cd backend
npm install
```

```bash
cd ../frontend
npm install
```

### 7.3 Configure the environment

Copy the backend template and edit it. Do not overwrite an existing `.env`.

**Windows PowerShell**

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
```

**macOS / Linux**

```bash
test -f backend/.env || cp backend/.env.example backend/.env
```

At minimum set `DATABASE_URL` and a `JWT_SECRET` of at least 32 characters. The backend refuses to start without them. See [Section 8](#8-environment-variables).

### 7.4 Create the database and run migrations

Create an empty PostgreSQL database (locally, or a Neon project) and put its connection string in `DATABASE_URL`. Then apply the migrations:

```bash
cd backend
npm run migrate
```

The runner (`src/scripts/migrate.js`) applies the ordered SQL files in `backend/migrations/` and records each in a `schema_migrations` table, so re-running skips applied files. For production databases use `npm run migrate:prod`, which adds a safety guard (`productionMigrationGuard.js`).

### 7.5 Start the backend

```bash
cd backend
npm run dev
```

`npm run dev` uses nodemon. Use `npm start` for a plain `node src/server.js`. The API listens on `PORT` (default `5000`). A health check is available at `/health` and `/api/health`.

### 7.6 Start the frontend

```bash
cd frontend
npm run dev
```

Vite serves the app at `http://localhost:5173` and proxies `/api` to `http://localhost:5000`. Set `API_PROXY_TARGET` if the backend runs elsewhere.

### 7.7 Open locally

Visit <http://localhost:5173>. Make sure `FRONTEND_URL` in the backend environment matches this origin (it is the default), otherwise CORS will reject requests.

### 7.8 Other commands

| Where | Command | Purpose |
|---|---|---|
| `backend` | `npm test` | Full backend test suite (needs a test database, see [Section 13](#13-testing-and-cicd)) |
| `frontend` | `npm run lint` | ESLint |
| `frontend` | `npm run build` | Production build into `frontend/dist` |
| `frontend` | `npm run preview` | Serve the production build |

### 7.9 Creating an administrator

A direct `INSERT` of a `SYSTEM_ADMIN` user is rejected by a database trigger, and `PUT /api/auth/users/:id/role` requires an existing admin. A documented bootstrap procedure for the first administrator was **not found** in the repository; ask the maintainers how it is done in the deployed environment.

---

## 8. Environment Variables

The backend loads variables with `dotenv` from the process working directory (run it from `backend/`). The frontend reads no `VITE_*` variables; its only build-time setting is `API_PROXY_TARGET` for the dev proxy. All values below are placeholders.

### 8.1 Backend: core

| Name | Purpose | Required | Example |
|---|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | **Yes** | `postgresql://user:password@localhost:5432/crp` |
| `JWT_SECRET` | JWT signing key, at least 32 characters | **Yes** | `<random-string-of-32+-chars>` |
| `PORT` | API port | No (default `5000`) | `5000` |
| `NODE_ENV` | Runtime mode | No | `development` |
| `FRONTEND_URL` | Allowed CORS origin(s), comma-separated | No (default `http://localhost:5173`) | `http://localhost:5173` |
| `BACKEND_URL` | Public base URL of the API | No | `http://localhost:5000` |
| `ALLOWED_EMAIL_DOMAINS` | Restrict registration to listed domains | No | `example.edu` |

### 8.2 Backend: sessions and rate limits

| Name | Purpose | Required |
|---|---|---|
| `SESSION_INACTIVITY_TIMEOUT_MS`, `SESSION_MAX_AGE_MS` | Session idle timeout and maximum age | No |
| `LOGIN_RATE_LIMIT_WINDOW_MS`, `LOGIN_RATE_LIMIT_MAX_ATTEMPTS` | Login limiter | No |
| `FORGOT_PASSWORD_RATE_LIMIT_WINDOW_MS`, `FORGOT_PASSWORD_RATE_LIMIT_MAX_ATTEMPTS` | Forgot-password limiter | No |
| `RESET_PASSWORD_RATE_LIMIT_WINDOW_MS`, `RESET_PASSWORD_RATE_LIMIT_MAX_ATTEMPTS` | Reset-password limiter | No |
| `RESEND_VERIFICATION_RATE_LIMIT_WINDOW_MS`, `RESEND_VERIFICATION_RATE_LIMIT_MAX_ATTEMPTS` | Resend-verification limiter | No |
| `SSO_CALLBACK_RATE_LIMIT_WINDOW_MS`, `SSO_CALLBACK_RATE_LIMIT_MAX_ATTEMPTS` | SSO callback limiter | No |
| `EXPOSE_DEV_RESET_TOKEN` | Development helper; must not be enabled in production | No |

### 8.3 Backend: SSO and email

| Name | Purpose | Required |
|---|---|---|
| `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI`, `OIDC_ISSUER`, `OIDC_SCOPES` | Generic OIDC SSO | Only for SSO |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, `GOOGLE_ISSUER`, `GOOGLE_SCOPES` | Google SSO (read by code; not in `.env.example`) | Only for SSO |
| `EMAIL_SERVICE_MODE` | `console`, `gmail` or `disabled` | No |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER_EMAIL`, `GMAIL_FROM` | Gmail API OAuth 2.0 | Only for `gmail` mode |

### 8.4 Backend: storage

| Name | Purpose | Required |
|---|---|---|
| `STORAGE_PROVIDER` | `local` (default), `imagekit` or `s3` | No |
| `UPLOADS_DIR` | Local upload directory override | No |
| `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`, `IMAGEKIT_PDF_FOLDER` | ImageKit | Only for `imagekit` |
| `IMAGEKIT_PRIVATE_FILES`, `IMAGEKIT_SIGNED_URL_EXPIRES_SECONDS` | ImageKit private files (code only) | No |
| `S3_BUCKET` (or `S3_BUCKET_NAME`), `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | S3 | Only for `s3` |
| `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE`, `S3_SIGNED_URL_EXPIRES_SECONDS` | S3-compatible services | No |
| `STORAGE_QUOTA_MB` (or `STORAGE_QUOTA_BYTES`), `STORAGE_WARNING_THRESHOLD_PERCENT`, `STORAGE_CRITICAL_THRESHOLD_PERCENT` | Storage monitoring thresholds | No |

### 8.5 Backend: AI, extraction, Redis, testing

| Name | Purpose | Required |
|---|---|---|
| `GEMINI_API_KEY` | Enables Gemini summaries and tag suggestions | Only for AI features |
| `GEMINI_SUMMARY_MODEL`, `GEMINI_MODEL` | Model selection | No |
| `TAG_SUGGESTION_MIN_SCORE` | Tag-suggestion threshold | No |
| `EXTRACTION_MAX_DURATION_MS`, `FR09_NATIVE_IMAGE_EXTRACTION` | Extraction tuning (code only) | No |
| `REDIS_URL` (or `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`) | Redis monitoring | No |
| `TEST_DATABASE_URL`, `TEST_DATABASE_ALLOWED_TARGETS` | Isolated test database and its allow-list | Only for tests |
| `VERCEL`, `VERCEL_ENV`, `AWS_LAMBDA_FUNCTION_NAME` | Set by the hosting platform; not set manually | No |

Variables marked "code only" are read by the source but are not documented in `.env.example`. Never commit a real `.env`.

---

## 9. Database Design

The schema is built from the files in `backend/migrations/` (36 registered, applied in order, plus a base `schema.sql`) and has about 50 tables. It uses UUID primary keys, PostgreSQL enums and `CHECK` constraints, full-text and GIN indexes, and triggers (for example, the `SYSTEM_ADMIN` insert guard).

Selected tables:

| Area | Tables |
|---|---|
| Users and auth | `users`, `user_sessions`, SSO identities, email-verification tokens |
| Papers | `papers`, `paper_stars`, `paper_comments`, `collection_papers`, citation links |
| Collaboration | `paper_collaborators`, `paper_invitations`, `discussion_threads`, `discussion_messages`, `notifications` |
| Annotation | `annotations` |
| Tagging | `topic_tags`, `paper_tag_assignments` |
| AI | `paper_summary_jobs`, `paper_summary_cache`, `paper_summary_cache_papers`, GenAI usage tracking |
| Extraction | `paper_extraction_jobs`, `paper_assets` |
| Social | `posts`, `post_permissions`, likes, comments, shares |

```mermaid
erDiagram
    users ||--o{ user_sessions : "has"
    users ||--o{ papers : "uploads (uploader_id)"
    papers ||--o{ annotations : "has"
    users ||--o{ annotations : "writes"
    papers ||--o{ paper_collaborators : "shared with"
    users ||--o{ paper_collaborators : "is"
    papers ||--o{ paper_invitations : "invites"
    papers ||--o{ discussion_threads : "has"
    discussion_threads ||--o{ discussion_messages : "contains"
    papers ||--o{ paper_extraction_jobs : "queues"
    papers ||--o{ paper_assets : "yields"
    papers ||--o{ paper_summary_jobs : "requests"
    papers ||--o{ paper_tag_assignments : "tagged by"
    topic_tags ||--o{ paper_tag_assignments : "applied as"
    users ||--o{ paper_stars : "stars"
    papers ||--o{ paper_stars : "starred"
    users ||--o{ posts : "authors"
    posts ||--o{ post_permissions : "grants"
    users ||--o{ notifications : "receives"
```

The diagram shows only relationships confirmed from foreign keys in the migrations. Columns are omitted. Notable constraints: `papers.file_size_bytes` is capped at 30 MiB and `mime_type` must be `application/pdf`; `papers.visibility` is `PUBLIC` or `PRIVATE`; `paper_assets.asset_type` is `figure`, `chart` or `table`; `paper_extraction_jobs.status` is `pending`, `processing`, `completed` or `failed`.

---

## 10. API Documentation

All routes are mounted under `/api` (plus `/health`). "Auth" means a valid session via cookie or `Authorization: Bearer` header. The tables were generated from the route files. **Route-level guards are listed, but controller-level checks (for example ownership) are not shown.** Most routers (tags, paper-tags, access requests, invitations, notifications, groups, direct messages, researchers, recommendations, admin monitoring) apply `authenticateToken` to every route with `router.use(...)`, so those endpoints require authentication even where the table lists no guard.

### 10.1 Auth: `/api/auth`

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/register` | Register | Public |
| GET, POST | `/verify-email` | Verify email token | Public |
| POST | `/resend-verification` | Resend verification email | Public, rate-limited |
| POST | `/login` | Log in | Public, rate-limited |
| POST | `/logout` | Log out | Session cookie |
| GET | `/me` | Current user | Auth |
| PUT, PATCH | `/profile` | Update profile | Auth |
| POST | `/forgot-password`, `/reset-password` | Password recovery | Public, rate-limited |
| GET | `/sso/config`, `/sso/login`, `/sso/google`, `/google`, `/google/login` | Start SSO | Public |
| GET | `/sso/callback`, `/google/callback` | SSO callback | Public, rate-limited |
| GET | `/admin-only` | Role check demo | Auth, `SYSTEM_ADMIN` |
| GET | `/researcher-only` | Role check demo | Auth, `RESEARCHER` or `SYSTEM_ADMIN` |
| POST | `/papers/check-upload-permission` | Check upload rights | Auth |
| PUT | `/users/:id/role` | Change a user's role | Auth, `SYSTEM_ADMIN` |

### 10.2 Papers: `/api/papers` (all require Auth)

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/upload` | Upload a PDF (multipart) |
| POST | `/import` | Import by arXiv ID / DOI |
| POST | `/check-duplicates` | Duplicate detection |
| GET | `/`, `/my`, `/search`, `/:id` | List, own, search, detail |
| PATCH, PUT | `/:id` | Update metadata |
| PATCH | `/:id/visibility` | Set `PUBLIC` / `PRIVATE` |
| DELETE | `/:id` | Delete a paper |
| GET | `/:id/pdf` | Download or stream the PDF |
| GET | `/:id/citation-graph` | Citation graph |
| GET | `/:id/export/summary-pdf` | Summary PDF |
| POST, DELETE, GET | `/:id/star` | Star, unstar, check star |
| GET, POST | `/:id/comments` | List, add comments |
| PATCH, DELETE | `/:id/comments/:commentId` | Edit, delete a comment |

Ownership and visibility checks happen in the controller/service layer.

### 10.3 Paper assets, summaries and export: `/api/papers/:paperId`

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/assets`, `/assets/:assetId` | List or fetch extracted assets | Auth, paper `VIEW` |
| GET | `/extraction-status` | Extraction job status | Auth, paper `VIEW` |
| POST | `/extract` | Queue an extraction | Auth, paper `EDIT` |
| GET, POST | `/summaries` | List or request summaries | Auth, any of the three roles, plus a permission check (`POST` also needs the summary-generation permission) |
| GET | `/export` | Research export | Auth, paper `VIEW` |
| GET, POST | `/tag-suggestions`, `/tag-suggestions/generate` | AI tag suggestions | Auth (router-level) |
| POST | `/api/papers/tag-suggestions/:id/accept`, `/reject` | Review a suggestion | Auth (router-level) |

### 10.4 Collaboration: `/api/papers/:paperId`

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/collaborators` | List collaborators | Paper `VIEW` |
| POST | `/collaborators/invite` | Invite a user | Paper owner |
| PATCH | `/collaborators/:userId` | Change permission | Paper owner |
| DELETE | `/collaborators/:userId` | Remove (or leave) | Resolved in handler |
| DELETE | `/collaborators/invitations/:invitationId` | Cancel invitation | Paper owner |
| GET, POST | `/discussions` | List, start thread | `VIEW` / comment permission |
| GET | `/discussions/:threadId` | Thread detail | `VIEW` |
| POST | `/discussions/:threadId/messages` | Reply | Comment permission |
| PATCH, DELETE | `/discussions/:threadId` | Update, delete thread | Resolved in handler |
| DELETE | `/discussions/:threadId/messages/:messageId` | Delete message | Resolved in handler |

### 10.5 Annotations: `/api/annotations` (Auth)

`GET /`, `POST /`, `PATCH /:id`, `PUT /:id`, `DELETE /:id`.

### 10.6 Tags: `/api/tags` and `/api/paper-tags`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/tags`, `/tree`, `/:id`, `/:id/children`, `/:id/tree`, `/search/papers` | Read taxonomy and search |
| POST | `/api/tags`, `/check-duplicate`, `/consolidate` | Create, duplicate check, consolidate |
| PATCH, DELETE | `/api/tags/:id` | Edit, delete |
| POST, GET, PUT, DELETE | `/api/paper-tags` and sub-paths (`/paper/:paperId`, `/paper/:paperId/suggest`, `/section/:sectionId`, `/annotation/:annotationId`, `/by-tag/:tagId`, `/:id`) | Assign and query paper-tag links |

Both routers apply `authenticateToken` to every route. Finer-grained rules (for example who may edit or delete tags) are applied in controllers/services and were not traced.

### 10.7 Access requests and invitations

| Method | Endpoint | Purpose |
|---|---|---|
| POST, GET | `/api/access-requests`, `/my`, `/received`, `/:id` | Create and read requests |
| GET | `/api/access-requests/paper/:paperId/audit` | Audit trail |
| POST | `/api/access-requests/:id/approve`, `/reject`, `/cancel` | Decide or cancel |
| PATCH, DELETE | `/api/access-requests/:id`, `/:id/cancel` | Update or cancel |
| GET | `/api/invitations/my-invitations` | My paper invitations |
| POST | `/api/invitations/:invitationId/accept`, `/decline` | Respond |

### 10.8 Posts and social

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| GET | `/api/posts`, `/author/:authorId`, `/:id`, `/share/:token`, `/:id/preview` | Read posts | Optional |
| GET | `/api/posts/public/:id` | Strictly public post | Public |
| POST, PATCH, DELETE | `/api/posts`, `/:id` | Create, edit, delete | Required |
| GET, PATCH | `/api/posts/workspace`, `/workspace/:id` | Own workspace | Required |
| GET, PUT, DELETE | `/api/posts/:id/permissions`, `/:id/permissions/:userId` | READ/WRITE sharing | Required |
| GET, POST | `/api/posts/:id/share` | Share settings and links | Optional |
| POST | `/api/posts/:id/repost` | Repost | Required |
| GET, POST, DELETE | `/api/posts/:postId/like` | Likes | Optional for GET |
| GET, POST, DELETE | `/api/posts/:postId/comments`, `/:commentId` | Post comments | Optional for GET |
| GET, PATCH | `/api/users/me/account-type` | Account type | Required |

### 10.9 Messaging, notifications, researchers, recommendations

| Module | Base path | Endpoints |
|---|---|---|
| Direct messages | `/api/direct-messages` | `GET /users`, `GET/POST /requests`, `GET /requests/status/:userId`, `POST /requests/:requestId/accept\|decline`, `GET/POST /conversations`, `GET/POST /conversations/:conversationId/messages` |
| Groups | `/api/groups` | `GET /users`, `GET/POST /`, `GET /:id`, `GET/POST /:id/messages`, `POST /:id/join`, `/:id/leave`, `/:id/members/:userId/review` |
| Notifications | `/api/notifications` | `GET /`, `/unread-count`, `/stream`; `PATCH /read-all`, `/:id/read`; `DELETE /:id` |
| Researchers | `/api/researchers` | `GET /search`, `/:id/profile`, `/:id/publications`; `POST /:id/publications/discover`; `PATCH /:id/publications/review` |
| Recommendations | `/api/recommendations` | `POST /seed-sample`, `POST /section`, `GET /papers/:id` |

### 10.10 Admin monitoring: `/api/admin/monitoring`

`GET /overview`, `/storage`, `/storage/forecast`, `/redis`, `/genai`, `/diagnostics/system`, `/reports/audit-export`; `POST /genai/record`. The router applies `authenticateToken` and then `authorize(SYSTEM_ADMIN)` to every route, so all of them are admin-only.

---

## 11. Authentication and Authorization

**Authentication**

- Passwords are hashed with bcrypt (cost 12).
- A successful login issues a JWT (8-hour lifetime) stored in an `httpOnly` cookie named `token`. The cookie is refreshed on activity (30-minute rolling window). A `Bearer` header is also accepted.
- Each login creates a row in `user_sessions`. Requests are validated against the session (with an in-memory cache): it must exist, not be revoked, and not exceed the idle timeout (30 minutes by default).
- Email verification and password reset use hashed, expiring tokens. Reset tokens last 15 minutes and are single-use.
- Optional Google/OIDC SSO is available when configured; registration can be limited to configured email domains.
- Login, password-recovery, verification-resend and SSO-callback endpoints are rate-limited.

**Authorization**

1. **Global roles** (`STUDENT`, `RESEARCHER`, `SYSTEM_ADMIN`) are enforced with `authorize(...)` middleware.
2. **Per-paper permissions** are levels ordered `VIEW < ANNOTATE < EDIT < OWNER`, enforced by `paperAccess` middleware (`requirePaperView`, `requirePaperComment`, `requirePaperEdit`, `requirePaperOwner`). The uploader is the owner; others gain access through collaborator rows, invitations or approved access requests.
3. **Private posts** use `READ` / `WRITE` grants in `post_permissions`.

Frontend route guards only improve user experience; every protected action must be and is meant to be re-checked by the API.

---

## 12. PDF Processing and Asset Extraction

The extraction pipeline is implemented under `backend/src/workers/` and `backend/src/utils/`.

1. **Queueing.** A row in `paper_extraction_jobs` (`pending`) is created by `paperAsset.service.js`.
2. **Claiming.** `extractionSupervisor.js` polls (default every 3 s), claims jobs with a lease (45 s, renewed every 15 s by `leaseHeartbeat.js`) and runs at most 2 concurrent jobs by default. A failed lease renewal stops the job (fail-closed).
3. **Isolated processing.** `extractionJobProcessor.js` starts `extractionWorkerThread.js` in a Node worker thread so CPU-heavy PDF work does not block the API.
4. **Analysis.** Using `pdfjs-dist`, the worker extracts page geometry (`pageGeometryExtractor.js`), finds "Figure N" / "Table N" captions (`captionDetector.js`), and heuristically pairs captions with graphics or tables (`figureTableRegionDetector.js`). Native embedded images are handled by `nativeImageExtractor.js` and de-duplicated within a job (`imageDeduplicator.js`).
5. **Cropping.** `regionCropper.js` renders pages at about 144 DPI with `@napi-rs/canvas` and crops regions to PNG.
6. **Staging.** Output is first written to `uploads/assets/.staging/<jobId>/<attemptId>/` (`assetStagingManager.js`).
7. **Atomic commit.** `atomicPersistence.js` promotes staged files and inserts `paper_assets` rows plus the job completion in one transaction with lease fencing. Promoted files are removed if the transaction fails.
8. **Recovery.** `orphanRecoveryManager.js` deletes abandoned staging directories after a grace period and never deletes files referenced by committed assets or held by an active lease.
9. **Retrieval.** Assets are served by `GET /api/papers/:paperId/assets[/:assetId]`; status by `GET /api/papers/:paperId/extraction-status`.

Assets are typed `figure`, `chart` or `table`, and stored as PNG, JPEG or WebP. Jobs retry up to 3 attempts. Detection is heuristic; figures with unusual layouts, scanned PDFs or missing captions may be missed or cropped imperfectly.

---

## 13. Testing and CI/CD

**Backend** (`backend/`): the Node.js built-in test runner with Supertest.

| Command | Scope |
|---|---|
| `npm test` | Full suite (`src/test/`), run sequentially |
| `npm run test:fr08` | Structured summaries |
| `npm run test:fr20` | Research exports |
| `npm run test:fr26` | Public feed and post visibility |
| `npm run test:fr29` | Post sharing |
| `npm run test:fr30` | Private-post permissions |

Tests need a **separate, disposable PostgreSQL database**. Set `TEST_DATABASE_URL` (and `TEST_DATABASE_ALLOWED_TARGETS`, a JSON allow-list of host, port and database) and run `npm run migrate` against it first. Do not point tests at the application or a shared database.

**Frontend** (`frontend/`): Playwright browser tests (`npm run test:fr26`, `npm run test:fr30`; run `npx playwright install chromium` first) and ESLint (`npm run lint`).

**System testing:** `system_testing/` contains a separate black-box framework with its own documentation. `SYSTEM_TESTING.md` summarises it. The latest recorded run passed 60 of 64 cases; two cases (COL-001, PST-003) remained unresolved. This is not a claim of full requirement coverage.

**CI** (`.github/workflows/ci.yml`) runs on pushes to `main` and `new`, and on pull requests to `main`: frontend lint and build; backend syntax checks, migrations on a PostgreSQL 16 service container, a schema sanity check, and `npm test`.

**CD** (`.github/workflows/cd.yml`) runs after a successful CI on `main`, or manually. It builds artifacts, deploys staging, runs guarded production migrations, deploys production and checks health. Production requires the `production` GitHub Environment. Details are in [CD_SETUP.md](CD_SETUP.md). Whether any deployment is currently live was not verified.

---

## 14. Security Considerations

Implemented measures found in the source:

- Password hashing with bcrypt; JWT secret length enforced at startup; `httpOnly` session cookie.
- Server-side session revocation and idle timeout.
- Rate limiting on authentication-related endpoints.
- CORS restricted to `FRONTEND_URL`; JSON bodies limited to 1 MB.
- Upload restricted to `application/pdf` and 30 MiB, with a database `CHECK` as a second layer.
- Role- and permission-based authorization on the server; parameterised queries via `pg`.
- A production migration guard and a test-database allow-list to prevent tests running against real data.
- Hashed, expiring, single-use tokens for password reset and email verification.

This is a student project and has **not** been through a formal security audit or penetration test. No claim of complete security is made. Operators should keep secrets out of version control, use HTTPS, rotate keys, disable `EXPOSE_DEV_RESET_TOKEN` in production, and review dependency advisories.

---

## 15. Known Limitations

- Router-level authentication was confirmed for each module, but per-resource rules inside controllers and services (ownership checks, who may edit shared tags, and so on) were not audited line by line for this README.
- The background workers start from `server.js`. The Vercel entry (`backend/api/index.js`) exports only the Express app, so extraction and summary jobs may not run on a purely serverless deployment. Confirm the worker hosting arrangement (the CD pipeline also references Render).
- Figure/table extraction is heuristic.
- AI features need a Gemini key and external availability; the tag-suggestion fallback is deterministic matching, not a language model.
- No bootstrap procedure for the first `SYSTEM_ADMIN` is documented.
- No screenshots, and no open-source license, are committed.
- `backend/migrations/` (36 registered) and the legacy `database/` folder have diverged; system-testing documentation still refers to 35 migrations.
- The system-testing folder was moved to `system_testing/`; its internal relative paths may need adjusting.
- An earlier README recorded a full backend run (19 November 2026) with 897 passes, 92 failures and 46 cancellations at baseline commit `140250e`. Test results were not re-run for this document, so the current full-suite status is unknown.

---

## 16. Future Improvements

These are suggestions, not implemented features.

- Real-time collaboration (WebSockets) for annotations and discussions.
- A documented admin bootstrap script.
- Better extraction for scanned or unusual-layout PDFs (for example OCR).
- OpenAPI/Swagger generation for the API.
- Broader automated coverage and a stable green full-suite baseline.
- Dedicated worker deployment separate from the serverless API.
- Screenshots and a demo dataset.

---

## 17. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Backend exits with `JWT_SECRET` error | Set `JWT_SECRET` to at least 32 characters in `backend/.env` |
| Backend exits on missing `DATABASE_URL` or cannot connect | Check the connection string, that PostgreSQL is running, and SSL settings for hosted databases |
| Tables are missing | Run `npm run migrate` in `backend/` |
| Frontend shows network or CORS errors | Start the backend, confirm `FRONTEND_URL` matches the frontend origin and `API_PROXY_TARGET` is correct |
| Port already in use | Change `PORT` (and `API_PROXY_TARGET`) or stop the other process |
| `npm` blocked by execution policy on Windows | Run PowerShell as needed with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use Command Prompt |
| Summaries or AI tags unavailable | Set `GEMINI_API_KEY`; check the model name and API quota |
| Verification or reset emails not arriving | Check `EMAIL_SERVICE_MODE`; `console` mode prints to the server log instead of sending |

---

## 18. Contributing and Git Workflow

1. Update your local `main`, then create a feature branch: `git checkout -b feature/short-description`.
2. Make focused changes and run `npm run lint` / `npm run build` (frontend) and the relevant backend tests.
3. Commit with a clear message, push the branch, and open a pull request against `main`.
4. Do not commit `.env` files, credentials, uploaded PDFs or generated test output.

CI must pass before changes reach `main`.

---

## 19. Contributors

Names below come from `git shortlog` (commit authors on all branches, as of the last inspection). Some people appear under more than one identity. This reflects commit authorship only, not roles or the amount of work.

| Author (as recorded in Git) |
|---|
| Om! / Patel Om Bhaveshbhai |
| shyam-ramani / shyamramani |
| Vikas-soni11 |
| Bhavi Rana |
| Muktik1705 |
| Dhruv Sodvadiya / dhruvsodvadiya |
| Het Prajapati |

The repository owner on GitHub is `omp091220-git`. Further contributors may exist beyond the ten most-active identities listed by Git.

---

## 20. License

No license file exists in this repository. No open-source license has been specified, so all rights are reserved by the authors by default. The project is an academic submission; add a `LICENSE` file before any redistribution.
