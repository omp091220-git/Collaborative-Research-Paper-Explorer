# Continuous Deployment (CD) Setup Guide

This repository uses a credential-free CD pipeline in [`.github/workflows/cd.yml`](.github/workflows/cd.yml) targeting **Vercel** (frontend), **Render** (backend), and **Neon** (PostgreSQL). All deployment and production migration steps safely skip when environment credentials are absent.

## Architecture Overview

1. **CI Pipeline ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))**
   - Runs on `push` to `new` and `main`, and on `pull_request` to `main`.
   - Validates frontend lint/build and runs backend syntax checks, PostgreSQL 16 migrations, and the full backend test suite against an isolated `research_explorer_test` container.
2. **CD Pipeline ([`.github/workflows/cd.yml`](.github/workflows/cd.yml))**
   - Triggered automatically via `workflow_run` only after **CI** finishes with `conclusion: success` on `main`.
   - Supports manual `workflow_dispatch` from `main` (deployments from branch `new` are blocked).
   - Uses `concurrency` (`cancel-in-progress: false`) to prevent overlapping production deployments.
   - Uses minimal permissions (`permissions: contents: read`).

### Job Flow

```text
CI (main, success)
  └─▶ prepare-artifacts (frontend/dist + clean backend-release.tar.gz)
        └─▶ deploy-staging (environment: staging)
              └─▶ migrate-production-db (environment: production)
                    └─▶ deploy-production (environment: production)
                          └─▶ verify-production-health (environment: production)
```

## GitHub Environments & Required Credentials

Configure two GitHub Environments in the repository's GitHub UI before adding any secrets:

1. **Create Environments**:
   - Open **Settings → Environments → New environment**.
   - Create `staging` and `production`.
2. **Restrict `production` Deployment Branches to `main`**:
   - Open **Settings → Environments → `production`**.
   - Under **Deployment branches and tags**, select **Selected branches and tags**.
   - Click **Add deployment branch or tag rule**, enter `main`, and save.
3. **Enable Required Reviewers on `production`**:
   - On the same `production` environment page, under **Deployment protection rules**, check **Required reviewers**.
   - Add one or more authorized maintainers and click **Save protection rules**.
4. **Add Environment Secrets (only after protection rules are saved)**:
   - Add `production` secrets (`PRODUCTION_DATABASE_URL`, `PRODUCTION_JWT_SECRET`, `VERCEL_*`, `RENDER_PRODUCTION_DEPLOY_HOOK_URL`) only after branch restriction and required-reviewer approval are active.
   - Add `staging` secrets/variables to the `staging` environment.

> Note: Vercel CLI steps in `.github/workflows/cd.yml` run with `working-directory: frontend`, so leave the Vercel Project **Root Directory** unset (`.`) to avoid double-nesting `frontend/frontend`.

### Secrets & Variables

| Scope | Kind | Name | Purpose |
| --- | --- | --- | --- |
| `staging` / `production` | Secret | `VERCEL_TOKEN` | Vercel API token for `vercel pull/build/deploy` |
| `staging` / `production` | Secret | `VERCEL_ORG_ID` | Vercel team/organization ID |
| `staging` / `production` | Secret | `VERCEL_PROJECT_ID` | Vercel frontend project ID |
| `staging` | Secret | `RENDER_STAGING_DEPLOY_HOOK_URL` | Render deploy hook URL for staging backend |
| `staging` | Variable | `STAGING_BACKEND_HEALTH_URL` | e.g. `https://<staging-backend>.onrender.com/health` |
| `staging` | Variable | `STAGING_FRONTEND_URL` | Staging Vercel URL |
| `production` | Secret | `PRODUCTION_DATABASE_URL` | Neon PostgreSQL connection string (`sslmode=require`) |
| `production` | Secret | `PRODUCTION_JWT_SECRET` | Production JWT secret (minimum 32 characters) |
| `production` | Secret | `RENDER_PRODUCTION_DEPLOY_HOOK_URL` | Render deploy hook URL for production backend |
| `production` | Variable | `PRODUCTION_BACKEND_HEALTH_URL` | e.g. `https://<prod-backend>.onrender.com/health` |
| `production` | Variable | `PRODUCTION_FRONTEND_URL` | Production Vercel URL |

> Never store secrets in source code, `.env.example`, or workflow files.

## Database Migration Safety

- **Test/CI migrations** use `node --import ./src/test/setup.js src/scripts/migrate.js`, guarded by `assertSafeTestDatabase()` in `backend/src/test/safetyCheck.js`.
- **Production migrations** use `npm run migrate:prod` (`backend/src/scripts/migrateProduction.js`), guarded by `assertSafeProductionMigration()` in `backend/src/scripts/productionMigrationGuard.js`.
- `assertSafeProductionMigration()` aborts unless:
  1. `NODE_ENV === "production"`
  2. `PRODUCTION_MIGRATION_AUTHORIZED === "true"`
  3. `DATABASE_URL` is a valid PostgreSQL URL with a non-local host (`localhost`, `127.0.0.1`, `::1` are rejected)
  4. The database name is not a test/placeholder database (`research_explorer_test`, `ci_unused`, `ci_unused_placeholder`, or `*_test`)
  5. `DATABASE_URL` does not match `TEST_DATABASE_URL`
  6. SSL is enforced (`sslmode=require` / `verify-full` or a `neon.tech` host)

## Health Checks & Failure Handling

- **Backend**: `GET /health` in `backend/src/app.js` returns HTTP `200` with `{"status":"ok","message":"Research Paper Explorer API is running!"}`.
- **Frontend**: `curl -fsS -I` checks HTTP `200` availability on the configured frontend URL.
- **Failure Handling**:
  - If `migrate-production-db` fails, `deploy-production` and `verify-production-health` do not run.
  - If `verify-production-health` fails, the workflow fails and alerts maintainers; no automatic destructive database rollback is attempted.

## Rollback Procedure (Manual & Safe)

> Rollback is **not** automated and should not be considered functional until Vercel and Render provider credentials are configured and verified.

1. **Frontend (Vercel)**: In the Vercel dashboard (or via `vercel rollback`), promote the previous known-good production deployment.
2. **Backend (Render)**: In the Render dashboard, redeploy the previous passing commit/image for the backend service.
3. **Database (Neon)**:
   - Do **not** run destructive `DROP` or automated down-migrations against production.
   - Restore a Neon point-in-time branch/snapshot or apply a reviewed forward-fix migration via `npm run migrate:prod`.

## Activating Deployment Once Credentials Arrive

1. Create `staging` and `production` GitHub Environments (add required reviewers on `production` and restrict deployment branch to `main`).
2. Add the Vercel, Render, and Neon secrets/variables listed above to the appropriate GitHub Environment.
3. Ensure Vercel Project **Root Directory** remains unset (`.`) since `.github/workflows/cd.yml` runs Vercel CLI commands with `working-directory: frontend` (build output: `dist`), and Render root directory is `backend` (build command: `npm ci --omit=dev`, start command: `npm start`, health check path: `/health`).
4. Merge `new` into `main` (or run `workflow_dispatch` on `main` with `target_environment: staging` first, then `production` with `confirm_production: DEPLOY_PRODUCTION`).
