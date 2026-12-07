# Editorial Workflow (Assignment 17)

A full-stack editorial management monorepo built with **Next.js (App Router)**, **FastAPI**, and **Supabase (PostgreSQL + Auth)**, structured for zero-cost deployment on **Vercel**, **Render**, and **Supabase**.

## Architecture

- **`frontend/`**: Next.js 14+ App Router, TypeScript, Tailwind CSS, and `@supabase/ssr` for authentication and session handling. Hosted on **Vercel**.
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