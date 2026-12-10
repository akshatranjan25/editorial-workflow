# Editorial Workflow

A full-stack newsroom publishing and editorial review platform built with **Next.js (App Router)**, **FastAPI**, and **Supabase (PostgreSQL + Auth)**.

Writers draft and submit articles within assigned sections, while editors manage sections, review submissions, enforce non-author approval rules, schedule publication, export editorial calendars, and monitor overdue alerts.

## Live Links & Demo Access

* **Live Application:** https://editorial-workflow-nu.vercel.app
* **API Health Check:** https://editorial-workflow-5aua.onrender.com/health
* **Submission Summary:** [SUBMISSION.md](SUBMISSION.md)

> **Note on Cold Starts:** The backend runs on Render's free tier and sleeps after idle periods. The first API request may take ~30–60 seconds to wake up.

### Demo Credentials

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Editor** | `editor@editorial.local` | `123456` | Manage/archive sections, assign writers, approve non-authored articles, schedule/publish/unpublish, export CSV, dismiss overdue alerts |
| **Writer** | `writer@editorial.local` | `123456` | View assigned sections, create/edit own drafts, submit for review, open revisions on published articles |

---

## Key Features & Rules Enforced

* **Server-Enforced Authorization:** FastAPI validates Supabase JWTs and checks `app_metadata.role` claims and section assignments on every mutation. The UI only hides unavailable actions; the API is the security boundary.
* **Strict Article Lifecycle (`Draft → In Review → Approved → Scheduled → Published`):**
  * Authors cannot approve their own work.
  * Editing `Approved` or `Scheduled` content automatically returns the article to `In Review`.
  * Published content cannot be edited in place; writers open a revision that goes through its own review cycle before replacing live content.
* **Server-Side Search, Filtering & Pagination:** Full-text search across title and body, multi-attribute filtering (section, status, author), sorting, and accurate total match counts computed in PostgreSQL.
* **Batch Actions & Calendar Export:** Bulk schedule or unpublish with per-article success/failure reporting, plus one-click `calendar.csv` export.
* **Immutable Audit Trail:** Append-only timeline recording creation, status transitions, comments, and revision events with actor and timestamp.
* **Overdue Publish Alerts:** Tracks scheduled articles past their publish timestamp with a persistent navigation badge, dismissal support, and automatic re-alerting if rescheduled and missed again.

---

## Architecture & Documentation

* **`frontend/`**: Next.js 16 (App Router), TypeScript, Tailwind CSS, and `@supabase/ssr`. Hosted on **Vercel**.
* **`backend/`**: FastAPI (Python 3.11+), async SQLAlchemy 2.0 (`asyncpg`), Pydantic v2, and Alembic. Hosted on **Render**.
* **Database & Auth**: **Supabase** managed PostgreSQL (transaction pooler for app queries, direct connection for migrations) and Supabase Auth.

### Engineering Docs
* [Architecture Overview](docs/architecture.md) — System boundaries, request flow, and excluded scope
* [Database Schema](docs/schema.md) — Tables, constraints, indexing, and 100x scaling bottlenecks
* [Build Plan](docs/plan.md) — Session breakdown, build order, and time estimates
* [Key Decisions](docs/decisions.md) — Architectural trade-offs and reversed choices
* [AI Prompts Log](docs/ai-prompts.md) — Prompts used during development and corrections made

---

## Local Setup

### 1. Prerequisites
* Node.js 20+
* Python 3.11+
* A Supabase project (URL, Anon Key, and PostgreSQL connection strings)

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Add SUPABASE_URL, SUPABASE_ANON_KEY, DATABASE_URL, and DIRECT_URL

alembic upgrade head
uvicorn app.main:app --reload --port 8000