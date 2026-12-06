# Local development

This guide covers the current TypeScript monorepo setup for ClerkifyDx.

## Prerequisites

- Node.js 20 or a compatible current LTS release
- npm (workspaces are defined at the repository root)
- A PostgreSQL database; the project is configured for Neon, but a compatible PostgreSQL connection string can be used locally
- An API key for an OpenAI-compatible AI model for live responses (optional when using mock mode)

## Install dependencies

Run from the repository root:

```bash
npm install
```

## Configure the backend

Copy `backend/.env.example` to `backend/.env` and set the values for your environment.

Required for a persistent local run:

- `DATABASE_URL`: PostgreSQL connection string. For Neon, use the pooled connection string and retain `sslmode=require`.
- `JWT_SECRET`: a long, random secret; do not use the example value in production.
- `CORS_ORIGIN`: the frontend origin, normally `http://localhost:5173`.

For live AI responses, set `MODEL_API_KEY`. Without a key, the backend enables mock mode automatically. You can also set `MOCK_LLM=true` to force mock responses.

Optional first-admin bootstrap:

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

The application creates the initial admin account during startup when both values are provided and the email does not already exist. Admin accounts cannot be created through public registration.

## Configure the frontend

Copy `frontend/.env.example` to `frontend/.env`. Leave `VITE_API_URL` empty when using the local Vite proxy/origin arrangement; set it only when the API is hosted on a separate origin.

## Run the application

Open two terminals from the repository root.

Terminal 1:

```bash
npm run dev:backend
```

Terminal 2:

```bash
npm run dev:frontend
```

The backend defaults to port 4000 and the Vite frontend defaults to port 5173. Check backend readiness at `http://localhost:4000/api/health`.

## Build and type-check

From the root:

```bash
npm run typecheck
npm run build
```

The backend also provides `npm run test -w backend` for its Node test suite and `npm run seed` for the demo seed script. Review the demo-seeding warning in the security guide before enabling demo accounts on any shared environment.

## Troubleshooting

- **Database connection fails:** confirm `DATABASE_URL`, SSL settings, and database availability.
- **AI replies are placeholders:** check `MODEL_API_KEY` and `MOCK_LLM`; inspect `/api/health` for the `mockLlm` flag.
- **Browser CORS errors:** make sure `CORS_ORIGIN` exactly matches the frontend origin, without a trailing slash.
- **Production startup rejects the JWT secret:** set a unique `JWT_SECRET`; the development fallback is intentionally rejected in production.

Never commit `.env` files, API keys, database credentials, or real patient information.
