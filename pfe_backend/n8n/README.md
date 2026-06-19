# n8n RDV Workflow

This folder contains the active n8n automation assets used by the project.

## Source Of Truth

- Business data is stored by backend in PostgreSQL (`immo_pfe_dev`).
- n8n workflow definitions/executions are stored in n8n PostgreSQL.
- JSON files here are export/import assets.

## Kept Files (cleaned)

- `workflow_working_version.json` (active canonical workflow export)
- `google_calendar_busy_workflow.json`
- `GOOGLE_CALENDAR_BUSY_WORKFLOW_SETUP.md`
- `workflows/hestia_estate_one_file_workflow_v2_reschedule_ready.workflow.json`
- `workflows/start webhook workflow.json`
- `workflows/credentials.import.json`
- `workflows/credentials.google.import.json`
- `workflows/scripts/generate-all-in-one-workflow.js`
- `workflows/scripts/check-workflow-architecture.js`
- `docker-compose.yml`
- `docker-compose-exemple.yml`
- `.env`

Legacy/debug snapshots and deprecated direct-DB workflow files were removed.

## Backend Contract

- `POST /api/integrations/telegram/webhook`
- `POST /webhook/google-calendar-busy` (n8n webhook consumed by backend)
- `GET /api/integrations/n8n/reminders/due-24h`
- `GET /api/integrations/n8n/reminders/due-12h`
- `PATCH /api/integrations/n8n/appointments/:id/reminder-24h-sent`
- `PATCH /api/integrations/n8n/appointments/:id/reminder-12h-sent`

## Required Env

Set before `docker compose up -d`:

- `TELEGRAM_BOT_USERNAME`
- `TELEGRAM_BOT_TOKEN`
- `PFE_API_BASE_URL`
- `N8N_INTEGRATION_KEY`
- `N8N_FROM_EMAIL`
- `N8N_GOOGLE_CALENDAR_ID`
- `WEBHOOK_URL`
- `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`

Optional:

- `N8N_GOOGLE_MEET_DURATION_MINUTES` (default 20)
- `N8N_GOOGLE_MEET_BUFFER_BEFORE_VISIT_MINUTES` (default 10)
- `N8N_GOOGLE_MEET_LOOKBACK_MINUTES` (default 180)

## Architecture Guardrail

From backend root:

```bash
npm run workflow:check-architecture
```

Fails if direct Postgres business nodes are introduced in active workflow.

---

## Current Workspace Update (2026-06-11)

- Active development branches in this workspace are `frontend-v17` and `backend-v17`.
- Frontend runtime is now `Next.js 16.1.6` with `React 19.2.3`.
- Backend integrations now run through `src/routes/integration_V5.routes.js`, `src/routes/createTelegramIntegrationRouter.js`, and `src/services/integration_v5.service.js`; legacy v2/v4 integration files are no longer part of the active path.
- Frontend cleanup removed legacy mini-game UI modules and keeps optimized assets under `public/brand/` and `public/images/hestia/`.
- QA tooling now includes Playwright E2E (`pfe_frontend/e2e/*`), Lighthouse CI (`pfe_frontend/lighthouserc.json`, `pfe_frontend/docker-compose.lighthouse.yml`), and backend audit helpers (`pfe_backend/scripts/run-audit.mjs`, `pfe_backend/test/security-headers.test.js`, `pfe_backend/test/load.mjs`).
- The latest checked-in smoke report is `TECHNICAL_SOUTENANCE_TEST_REPORT.md` generated on `2026-06-04`, with `11` passed scenarios and `0` failed.
- Compose files currently live inside the app folders: `pfe_backend/docker-compose.yml`, `pfe_backend/n8n/docker-compose.yml`, and `pfe_frontend/docker-compose.lighthouse.yml`. There is currently no root `docker-compose.yml` checked into this workspace.
