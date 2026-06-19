# PFE Backend

Express + Prisma API for Hestia Estate.

## What This Backend Owns

- Authentication (client and staff).
- Property/agent/client/appointment CRUD and business rules.
- n8n integration endpoints (Telegram + reminders + side-effects).
- AI recommendation API bridge (`/api/recommendations/chat`).
- Backoffice SSR pages (EJS).

## Communication Flow

1. Frontend sends HTTP requests to backend routes (`src/routes/*`).
2. Routes call controllers (`src/controllers/*`).
3. Controllers delegate business logic to services (`src/services/*`).
4. Services use Prisma (`src/config/prisma.js`) for PostgreSQL persistence.
5. Some services call external systems:
   - n8n webhooks for workflow orchestration.
   - AI recommender (`ai/ai_recommender`) for ranking suggestions.
   - SMTP/Telegram APIs for outbound communications.

## Latest backend cleanup (2026-06-11)

- Shared auth logic is centralized in `src/middlewares/authShared.js`.
- Shared Telegram integration controller/router builders now power the versioned integration endpoints.
- Integration key validation is centralized in `src/middlewares/requireIntegrationKey.js`.
- The active backend branch in this workspace is `backend-v17`.
- `/api/integrations` now runs through `integration_V5.routes.js` plus the shared router/controller builders; removed `v2` and `v4` files are no longer part of the live path.
- Appointment controls now expose dedicated `complete` and `agent-note` endpoints with tighter role checks.
- Backend QA tooling now also includes `scripts/run-audit.mjs`, `test/security-headers.test.js`, and `test/load.mjs`.

## Directory Responsibilities

```text
pfe_backend/
|-- app.js                          # express bootstrap + middleware + route mounting
|-- src/
|   |-- routes/                     # endpoint registration
|   |-- controllers/                # HTTP orchestration layer
|   |-- services/                   # business logic
|   |-- validators/                 # request validation schemas/rules
|   |-- middlewares/                # auth, sanitize, upload, error, recaptcha
|   |-- utils/                      # helpers (slot, pagination, telegram, recaptcha)
|   |-- config/                     # prisma and storage providers
|   |-- docs/swagger/               # OpenAPI docs source
|   `-- views/backoffice/           # EJS backoffice templates
|-- prisma/                         # schema + seed scripts
|-- ai/ai_recommender/              # Python recommender runtime + tuning tools
|-- n8n/                            # n8n workflows, scripts, and integration docs
|-- public/                         # static assets and uploaded media
`-- test/                           # backend test suite
```

## Environment

Create `pfe_backend/.env`.

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/immo_pfe_dev?schema=public"
PORT=3001
NODE_ENV=development
CORS_ORIGIN="http://localhost:3000"

JWT_SECRET="change-me-client-jwt"
STAFF_JWT_SECRET="change-me-staff-jwt"

SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_SECURE=false
SMTP_USE_AUTH=false
SMTP_TLS_REJECT_UNAUTHORIZED=false
EMAIL_FROM="Hestia Estate <contact.hestiaestates@gmail.com>"

AI_RECOMMENDER_USE_SERVER=true
AI_RECOMMENDER_SERVER_URL=http://localhost:8010/v1/recommend
AI_RECOMMENDER_SHARED_KEY=change-me-ai-recommender-key
AI_RECOMMENDER_PRESENTATION_MODE=false
AI_RECOMMENDER_PRESENTATION_USE_DB_SEED=false
```

Presentation demo toggle for `/api/recommendations/chat`:

- `AI_RECOMMENDER_PRESENTATION_MODE=true` + `AI_RECOMMENDER_PRESENTATION_USE_DB_SEED=false`: use fixed curated candidates (stable demo output).
- `AI_RECOMMENDER_PRESENTATION_MODE=false`: use normal DB-backed candidates.

## Run

```bash
cd pfe_backend
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

## Main Scripts

- `npm run dev`
- `npm start`
- `npm run lint`
- `npm run test`
- `npm run check`
- `npm run db:generate`
- `npm run db:push`
- `npm run db:seed`
- `npm run db:reseed`
- `npm run db:backfill-media`
- `npm run workflow:check-architecture`
- `npm run ai:dataset:generate`
- `npm run ai:dataset:evaluate`
- `npm run ai:weights:optimize`
- `npm run ai:weekly:batch`

## Main URLs

- API root: `http://localhost:3001/api`
- Health: `http://localhost:3001/api/health`
- Swagger: `http://localhost:3001/api-docs`
- Backoffice login: `http://localhost:3001/backoffice/login`

---

## Current Workspace Update (2026-06-11)

- Active development branches in this workspace are `frontend-v17` and `backend-v17`.
- Frontend runtime is now `Next.js 16.1.6` with `React 19.2.3`.
- Backend integrations now run through `src/routes/integration_V5.routes.js`, `src/routes/createTelegramIntegrationRouter.js`, and `src/services/integration_v5.service.js`; legacy v2/v4 integration files are no longer part of the active path.
- Frontend cleanup removed legacy mini-game UI modules and keeps optimized assets under `public/brand/` and `public/images/hestia/`.
- QA tooling now includes Playwright E2E (`pfe_frontend/e2e/*`), Lighthouse CI (`pfe_frontend/lighthouserc.json`, `pfe_frontend/docker-compose.lighthouse.yml`), and backend audit helpers (`pfe_backend/scripts/run-audit.mjs`, `pfe_backend/test/security-headers.test.js`, `pfe_backend/test/load.mjs`).
- The latest checked-in smoke report is `TECHNICAL_SOUTENANCE_TEST_REPORT.md` generated on `2026-06-04`, with `11` passed scenarios and `0` failed.
- Compose files currently live inside the app folders: `pfe_backend/docker-compose.yml`, `pfe_backend/n8n/docker-compose.yml`, and `pfe_frontend/docker-compose.lighthouse.yml`. There is currently no root `docker-compose.yml` checked into this workspace.
