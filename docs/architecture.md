# Architecture

## Moving Pieces and Where They Run

The system has four parts connected over HTTPS and PostgreSQL:

- **Browser Client (Next.js 16 + TypeScript + Tailwind CSS):** Runs in the user's browser on top of pages rendered by Vercel. It renders the newsroom UI, applies filters/pagination parameters, and attaches the current Supabase Bearer token to API calls.
- **Frontend Server & Auth Middleware (Next.js App Router + `@supabase/ssr`):** Runs on **Vercel**. `frontend/src/proxy.ts` refreshes and checks session cookies on protected routes, while public config (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL`) stays separate from backend secrets.
- **Backend API (FastAPI + Async SQLAlchemy 2.0 + Alembic):** Runs as a web service on **Render**. It verifies Supabase access tokens (HS256 via `SUPABASE_JWT_SECRET` or ES256/RS256 via JWKS), extracts `app_metadata.role`, enforces role/section/lifecycle rules, and writes domain state plus timeline entries.
- **Database & Identity (Supabase PostgreSQL + Supabase Auth):** Runs on **Supabase** managed infrastructure. Supabase Auth issues and manages user sessions and JWT claims; PostgreSQL stores sections, writer assignments, articles, revisions, timeline events, and overdue alert states. The API connects via the transaction pooler (`DATABASE_URL`, port `6543`) for app queries and uses the direct/session connection (`DIRECT_URL`, port `5432`) when running Alembic migrations manually.

---

## End-to-End Request Path: Creating a Draft

Here is what happens when an authenticated writer creates a new article draft in an assigned section:

1. **Sign-in & session:** The user signs in via Supabase Auth; `@supabase/ssr` manages session cookies and provides the active access token to the frontend.
2. **API call with Bearer token:** The writer fills out the title and body in a section and submits. The frontend sends a `POST` request to the FastAPI backend (`NEXT_PUBLIC_API_URL`) with `Authorization: Bearer <access_token>`.
3. **Token & role check:** FastAPI validates the JWT signature/claims and reads `app_metadata.role` (never trusting client-editable `user_metadata`).
4. **Domain & assignment validation:** The article service confirms the user has the `writer` role (or `editor` role) and is assigned to the target section, then sets the initial status to `Draft`.
5. **Atomic persistence:** In a single async SQLAlchemy transaction, PostgreSQL inserts the new `Article` row and a corresponding creation entry in the append-only timeline table.
6. **UI update:** FastAPI returns the created article (`201 Created`), and the frontend updates the view. The browser hides actions the user cannot take, but FastAPI remains the sole authorization boundary.

---

## What Was Not Built (and Why)

To stay focused on the 10 required goals within the ~12-hour target budget and avoid over-engineering:

- **Optional stretch features:** Public preview links, passage-level comment threads, visual revision diffs, multi-week/month calendar views, cross-section tagging, style-guide checklists, second-level approvals, and freelance payment tracking were left out. Building non-essential extras risked leaving core state transitions, bulk reporting, or overdue alert edge cases unfinished.
- **Separate application user table:** User accounts and role claims (`app_metadata.role`) stay in Supabase Auth rather than being duplicated in a custom `users` table, reducing sync bugs between auth and permissions.
- **Database-level timeline immutability trigger:** The API exposes no endpoints to edit or delete timeline events, which covers normal application traffic; adding a PostgreSQL trigger was deferred to keep migrations straightforward during initial delivery.
- **Automatic migrations or seeding on startup:** `alembic upgrade head` and `python seed.py` are run deliberately with `DIRECT_URL` and configured `DEMO_*_USER_ID` values rather than automatically on container boot.