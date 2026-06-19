# PFE Frontend

Next.js App Router frontend for Hestia Estate.

## What This Frontend Owns

- Public website pages and property browsing.
- Client-facing flows (auth, account, compare, help desk).
- Staff/admin dashboard UI.
- Next.js BFF route(s) that bridge browser actions to backend/n8n safely.

## Communication Flow

1. Route files in `app/*` compose feature entry points and page-level data loading.
2. Feature UI calls typed API helpers in `lib/api/*` or feature-local helpers where appropriate.
3. Most requests go to backend REST API (`pfe_backend`).
4. `app/api/*` routes are used for server-side bridging where secrets or controlled orchestration are needed.
5. Booking flow can trigger n8n webhooks through the server route bridge.
6. AI advisor UI calls backend recommendation endpoint and renders ranked listings.

## Latest frontend cleanup (2026-06-11)

- Shared dashboard hero and chart/date logic now lives under `features/dashboard/components/shared/`.
- Shared profile settings fields and status helpers now live under `features/dashboard/components/shared/profile/`.
- Shared logout and entity mutation buttons now live under `features/dashboard/components/shared/actions/`.
- Shared appointment query building now lives in `features/appointments/calendar/appointments-query.ts`.
- The active frontend branch in this workspace is `frontend-v17`.
- Runtime dependencies now target `Next.js 16.1.6` and `React 19.2.3`.
- Legacy mini-game components and oversized duplicate brand assets were removed from the active UI surface.
- Frontend QA now includes Playwright (`e2e/*`) and Lighthouse CI (`lighthouserc.json`, `docker-compose.lighthouse.yml`) in addition to Vitest and ESLint.

## Directory Responsibilities

```text
pfe_frontend/
|-- app/                            # Next.js App Router pages/layouts/API routes
|-- features/                       # domain modules (auth, properties, appointments, dashboard, ...)
|-- components/                     # shared cross-feature UI only
|-- lib/                            # shared infrastructure/utilities (api, format, maps, media, ...)
|-- public/                         # static assets
|-- test/                           # vitest tests
|-- types/                          # global types
|-- next.config.ts                  # next runtime config
|-- tsconfig.json                   # TypeScript settings
`-- Dockerfile                      # production container build
```

## Current Frontend Architecture

- `app/` owns routing, layouts, metadata, loading states, and route handlers.
- `features/` owns domain-specific UI and behavior such as `auth`, `properties`, `appointments`, `dashboard`, `compare`, and `help-desk`.
- `components/` is now reserved for truly shared UI that does not belong to a single feature.
- `lib/` holds shared infrastructure and low-level helpers, especially `lib/api/*`.

## Barrel Exports

- Each main feature folder now exposes a lightweight `index.ts` for its primary UI entry points.
- Preferred imports for page composition look like `@/features/auth`, `@/features/properties`, or `@/features/dashboard`.
- Server-only helpers such as `requireDashboardUser` or `getFavoritePropertyIds` stay on direct paths to avoid mixing server-only modules into client-safe barrels.

## Environment

Create `pfe_frontend/.env.local`.

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
API_URL=http://localhost:3001/api
N8N_BASE_URL=http://localhost:5678
TELEGRAM_BOT_USERNAME=your_bot_username
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=
RECAPTCHA_SECRET_KEY=
```

## Run

```bash
cd pfe_frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## Main Scripts

- `npm run dev`
- `npm run lint`
- `npm run test`
- `npm run test:e2e`
- `npm run audit:accessibility`
- `npm run audit:performance`
- `npm run audit:seo`
- `npm run build`
- `npm run check`

---

## Current Workspace Update (2026-06-11)

- Active development branches in this workspace are `frontend-v17` and `backend-v17`.
- Frontend runtime is now `Next.js 16.1.6` with `React 19.2.3`.
- Backend integrations now run through `src/routes/integration_V5.routes.js`, `src/routes/createTelegramIntegrationRouter.js`, and `src/services/integration_v5.service.js`; legacy v2/v4 integration files are no longer part of the active path.
- Frontend cleanup removed legacy mini-game UI modules and keeps optimized assets under `public/brand/` and `public/images/hestia/`.
- QA tooling now includes Playwright E2E (`pfe_frontend/e2e/*`), Lighthouse CI (`pfe_frontend/lighthouserc.json`, `pfe_frontend/docker-compose.lighthouse.yml`), and backend audit helpers (`pfe_backend/scripts/run-audit.mjs`, `pfe_backend/test/security-headers.test.js`, `pfe_backend/test/load.mjs`).
- The latest checked-in smoke report is `TECHNICAL_SOUTENANCE_TEST_REPORT.md` generated on `2026-06-04`, with `11` passed scenarios and `0` failed.
- Compose files currently live inside the app folders: `pfe_backend/docker-compose.yml`, `pfe_backend/n8n/docker-compose.yml`, and `pfe_frontend/docker-compose.lighthouse.yml`. There is currently no root `docker-compose.yml` checked into this workspace.

## Architecture Update (2026-06-03)

- Frontend structure was refactored from a broad `components/` layout into a feature-based architecture.
- Route files now compose feature entry points from `features/*`.
- Main feature barrels were added to simplify imports without collapsing client/server boundaries.
