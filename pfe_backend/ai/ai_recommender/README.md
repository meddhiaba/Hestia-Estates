# AI Recommender (Python)

Python recommendation engine and dataset tooling used by backend `/api/recommendations/chat`.

## Files

- `engine.py`: scoring engine
- `server.py`: persistent internal HTTP service
- `dataset_generator.py`: dataset generator
- `feedback_augmenter.py`: synthetic real-feedback augmenter (from message catalog)
- `dataset_evaluator.py`: evaluator
- `weight_optimizer.py`: scoring optimizer
- `weekly_tuning_pipeline.py`: weekly automation pipeline
- `shared_utils.py`: shared helper utilities for recommender tooling
- `Dockerfile`: hardened runtime image

## Runtime Architecture

Recommended runtime is the Docker `ai_server` container:

- Backend -> `http://ai_server:8010/v1/recommend`
- Header: `x-ai-recommender-key: <AI_RECOMMENDER_SHARED_KEY>`
- Health: `GET /health`

## Security

- Keep `AI_RECOMMENDER_SHARED_KEY` non-empty in production.
- Do not expose port `8010` publicly.
- Use `AI_RECOMMENDER_MAX_BODY_BYTES` and `AI_RECOMMENDER_RATE_LIMIT_PER_MINUTE` limits.

## Latest refactor (2026-06-04)

- `weekly_tuning_pipeline.py`, `weight_optimizer.py`, and `feedback_augmenter.py` now share common utility functions through `shared_utils.py`.
- Function-level explanatory comments were added across the recommender source files for easier maintenance.

## Common Commands

```bash
python ai/ai_recommender/dataset_generator.py --output-dir ai/ai_recommender/data
python ai/ai_recommender/dataset_generator.py --output-dir ai/ai_recommender/data --append-to-existing --append-train-count 320 --append-test-count 120 --append-human-noisy-count 90
python ai/ai_recommender/feedback_augmenter.py --message-types ai/ai_recommender/data/recommender_message_types_100.json --output ai/ai_recommender/data/real_feedback.jsonl --append-count 120
python ai/ai_recommender/dataset_evaluator.py --dataset ai/ai_recommender/data/recommender_test.jsonl
python ai/ai_recommender/weight_optimizer.py --dataset ai/ai_recommender/data/recommender_test.jsonl --trials 160 --real-feedback ai/ai_recommender/data/real_feedback.jsonl
python ai/ai_recommender/weekly_tuning_pipeline.py --output-dir ai/ai_recommender/data --train-size 2400 --test-size 600 --message-type-count 100 --trials 160 --real-feedback ai/ai_recommender/data/real_feedback.jsonl --augment-feedback-count 150 --min-followup-no-drop --min-codeswitch-no-drop
```

---

## Current Workspace Update (2026-06-11)

- Active development branches in this workspace are `frontend-v17` and `backend-v17`.
- Frontend runtime is now `Next.js 16.1.6` with `React 19.2.3`.
- Backend integrations now run through `src/routes/integration_V5.routes.js`, `src/routes/createTelegramIntegrationRouter.js`, and `src/services/integration_v5.service.js`; legacy v2/v4 integration files are no longer part of the active path.
- Frontend cleanup removed legacy mini-game UI modules and keeps optimized assets under `public/brand/` and `public/images/hestia/`.
- QA tooling now includes Playwright E2E (`pfe_frontend/e2e/*`), Lighthouse CI (`pfe_frontend/lighthouserc.json`, `pfe_frontend/docker-compose.lighthouse.yml`), and backend audit helpers (`pfe_backend/scripts/run-audit.mjs`, `pfe_backend/test/security-headers.test.js`, `pfe_backend/test/load.mjs`).
- The latest checked-in smoke report is `TECHNICAL_SOUTENANCE_TEST_REPORT.md` generated on `2026-06-04`, with `11` passed scenarios and `0` failed.
- Compose files currently live inside the app folders: `pfe_backend/docker-compose.yml`, `pfe_backend/n8n/docker-compose.yml`, and `pfe_frontend/docker-compose.lighthouse.yml`. There is currently no root `docker-compose.yml` checked into this workspace.
