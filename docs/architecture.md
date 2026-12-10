# System Architecture

## Components
- **Frontend**: Next.js 16 App Router, TypeScript, Tailwind CSS, and Supabase SSR. Protected routes refresh and verify the Supabase session in `frontend/src/proxy.ts`.
- **Backend**: FastAPI with async SQLAlchemy and Alembic. The API verifies Supabase access tokens and enforces editorial permissions and article lifecycle transitions.
- **Database and identity**: Supabase PostgreSQL stores editorial data; Supabase Auth issues the access tokens used by the frontend and API.
- **Hosting target**: Vercel for the frontend, Render for the API, and Supabase for PostgreSQL and Auth.

## Request flow
1. The frontend signs in with Supabase Auth and keeps the session in SSR-managed cookies.
2. A writer submits a draft from the article editor. The frontend sends the Supabase access token as a Bearer token with the request.
3. FastAPI verifies HS256 tokens with `SUPABASE_JWT_SECRET`, or ES256/RS256 tokens with the project's JWKS, then reads the admin-managed `app_metadata.role` claim.
4. The article service checks the writer's section assignment, creates the article and its initial timeline event, and commits both through SQLAlchemy to PostgreSQL.
5. The frontend displays the API response. It may show the role, but only the API authorizes the operation.

Configure the frontend public Supabase URL/key and API URL separately from backend secrets. The backend requires a database URL, Supabase URL or JWT secret for token verification, and allowed CORS origins.

## Deliberate scope
The required workflows are in scope; optional ideas such as a public preview link, passage-level comments, visual revision diffs, and payment tracking were not built. Authentication and editorial records live in Supabase; the app does not maintain a separate user-account table.

## Deployment configuration
- The Render Blueprint in `render.yaml` creates the Python API service. Set its secret environment values in Render; use the transaction pooler (port 6543) for `DATABASE_URL` and the direct/session URL (port 5432) for `DIRECT_URL`.
- Set `CORS_ORIGINS` to a JSON array containing the exact Vercel origin.
- Set `DEMO_EDITOR_USER_ID` and `DEMO_WRITER_USER_ID` to the matching Supabase Auth UUIDs before running `backend/seed.py`.
- Create and assign `app_metadata.role` (`editor` or `writer`) through a trusted Supabase admin context, never through the frontend client. Have demo users sign in again after role changes so their access tokens carry the updated claim.
- In Vercel, set the project root to `frontend` and configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_URL` (the Render URL ending in `/api/v1`).

Migrations and seed data are not run automatically during a Render build or application startup. Apply Alembic migrations with the direct connection and run the idempotent seed only after configuring the demo user UUIDs.
