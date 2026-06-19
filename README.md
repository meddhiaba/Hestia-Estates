# Hestia Estates
Welcome to the Hestia Estates project repository! This is a modern, full-stack real estate platform designed to handle property browsing, client/staff authentication, appointment scheduling, and AI-powered property recommendations.
## Project Structure
The project is split into two main directories within this workspace:
- **`pfe_frontend/`**: The Next.js App Router application serving as the client and staff frontend.
- **`pfe_backend/`**: The Express + Prisma API serving as the backend, integrating with n8n for workflow automation and a Python-based AI recommender.
## Technologies Used
### Frontend (`pfe_frontend`)
- **Framework**: Next.js 16 (App Router)
- **UI Library**: React 19
- **Styling**: Tailwind CSS v4
- **Testing**: Vitest (Unit), Playwright (E2E)
- **Maps**: Leaflet / React-Leaflet
- **Performance/QA**: Lighthouse CI
### Backend (`pfe_backend`)
- **Server**: Node.js with Express
- **Database ORM**: Prisma (connected to PostgreSQL)
- **Automation/Workflows**: n8n (handling Telegram bots, reminders)
- **AI/ML**: Python (for property recommendation logic)
- **Testing**: Node's native test runner (`node --test`)
## Getting Started
To get started with development, you will need to set up both the backend and frontend environments.
### 1. Backend Setup
Navigate to the `pfe_backend` directory and install dependencies:
```bash
cd pfe_backend
npm install
```
Configure your environment variables by creating a `.env` file based on the provided `.env.example`. You will need a PostgreSQL instance running.
Run the database migrations and seed the database:
```bash
npm run db:setup
```
Start the backend development server:
```bash
npm run dev
```
The API will be available at `http://localhost:3001/api`.
### 2. Frontend Setup
Navigate to the `pfe_frontend` directory and install dependencies:
```bash
cd pfe_frontend
npm install
```
Configure your environment variables by creating a `.env.local` file. Ensure `NEXT_PUBLIC_API_URL` points to your local backend (`http://localhost:3001/api`).
Start the frontend development server:
```bash
npm run dev
```
The frontend will be available at `http://localhost:3000`.
## Documentation
For more detailed information about each service, including architecture, scripts, and environment configurations, please refer to their respective README files:
- [Backend README](./pfe_backend/README.md)
- [Frontend README](./pfe_frontend/README.md)
---
*This project is currently on version 17 (`frontend-v17` and `backend-v17` branches) and has recently undergone extensive architectural cleanups and QA tooling additions as of June 2026.*
