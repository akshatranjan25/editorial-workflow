# System Architecture

## Components
- **Frontend**: Next.js 16 App Router, TypeScript, Tailwind CSS, and Supabase SSR. Protected routes refresh and verify the Supabase session in `frontend/src/proxy.ts`.
- **Backend**: FastAPI with async SQLAlchemy and Alembic. The API verifies Supabase access tokens and enforces editorial permissions and article lifecycle transitions.
- **Database and identity**: Supabase PostgreSQL stores editorial data; Supabase Auth issues the access tokens used by the frontend and API.
- **Hosting target**: Vercel for the frontend, Render for the API, and Supabase for PostgreSQL and Auth.

## Request flow
1. The frontend signs in with Supabase Auth and keeps the session in SSR-managed cookies.
2. Protected pages require a verified Supabase session. API requests send its access token as a Bearer token.
3. FastAPI verifies HS256 tokens with `SUPABASE_JWT_SECRET`, or ES256/RS256 tokens with the project's JWKS, then reads the user's role claim.
4. API services scope writer access to assigned sections and enforce role, authorship, and lifecycle rules before database changes.

Configure the frontend public Supabase URL/key and API URL separately from backend secrets. The backend requires a database URL, Supabase URL or JWT secret for token verification, and allowed CORS origins.
