# Editorial Workflow (Assignment 17)

A full-stack editorial management monorepo built with **Next.js (App Router)**, **FastAPI**, and **Supabase (PostgreSQL + Auth)**, structured for zero-cost deployment on **Vercel**, **Render**, and **Supabase**.

## Architecture

- **`frontend/`**: Next.js 16 App Router, TypeScript, Tailwind CSS, and `@supabase/ssr` for authentication and session handling. Hosted on **Vercel**.
- **`backend/`**: FastAPI (Python 3.11+), async SQLAlchemy 2.0 (`asyncpg`), Pydantic v2, and Alembic migrations. Hosted on **Render** (Web Service).
- **Database & Auth**: **Supabase** managed PostgreSQL and Supabase Auth.

---

## Local Setup

### 1. Prerequisites
- Node.js 20+
- Python 3.11+
- A Supabase project (URL, Anon Key, and PostgreSQL connection strings)

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env with your Supabase credentials

# Run database migrations
alembic upgrade head

# Start the development server
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup
```bash
cd frontend
npm ci
```

Copy `.env.example` to `.env.local` and set the Supabase URL/key and API URL. For local
development, use `http://localhost:8000/api/v1` for the API, then start the frontend:

```bash
npm run dev
```

### 4. Validation
Run the backend tests and frontend checks from their respective directories:

```bash
cd backend
python -m unittest discover -s tests -v

cd ../frontend
npm run lint
npm run build
```

## Deployment

The root `render.yaml` defines the Render API service. Link the repository in Render,
then set its environment variables without committing values. Use the Supabase transaction
pooler URL (port 6543) for `DATABASE_URL`; keep `DIRECT_URL` on the direct/session
connection (port 5432) for migrations. Set `CORS_ORIGINS` to a JSON array containing
the exact Vercel origin.

In Vercel, set the project root to `frontend` and configure
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
`NEXT_PUBLIC_API_URL` (the Render service URL ending in `/api/v1`).

Before seeding, set `app_metadata.role` to `editor` or `writer` through a trusted
Supabase admin context, and configure `DEMO_EDITOR_USER_ID` and
`DEMO_WRITER_USER_ID` with those users' Supabase Auth UUIDs. Apply migrations with
`alembic upgrade head` using `DIRECT_URL`, then run `python seed.py`. Neither operation
runs automatically at application startup.

Role updates must use the Supabase Auth Admin API from a trusted server-side context
(for example, `auth.admin.updateUserById(userId, { app_metadata: { role: "editor" } })`).
Never expose a service-role key in the browser or repository. Demo users should sign
out and back in after their role is changed.
