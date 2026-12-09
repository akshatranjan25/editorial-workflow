# Submission

Fill this in and commit it. This is the first file we open.

## Links

- **GitHub repository:** https://github.com/akshatranjan25/editorial-workflow.git
- **Live application:** Pending deployment

## Notes for the reviewer

Deployment is not complete yet. After Render/Vercel setup, note that the free Render service
may sleep when idle and its first request can take up to a minute.

## Demo credentials

|    Role    |          Email         | Password |
|------------|------------------------|----------|
| **Editor** | editor@editorial.local | Request access privately |
| **Writer** | writer@editorial.local | Request access privately |

## Stack

|     Layer    |                         What you used                       |                       Why                     |
| ------------ | ----------------------------------------------------------- |----------------------------------------------- -----------------------------------------------------------------------------------------------------------------------------|
| **Frontend** |       Next.js (App Router) + TypeScript + Tailwind CSS      | Pairs cleanly with Supabase Auth cookies/tokens, supports server-rendered initial views alongside rich client filtering/bulk selection, and deploys easily on Vercel. |

|  **Backend** |      Python + FastAPI + SQLAlchemy 2.0 (Async) + Alembic    |      Enforces strict article state transitions, role/author checks, per-item bulk action reporting, CSV calendar export, and immutable timeline logging on the server.       |

| **Database** |      PostgreSQL (via Supabase) + Supabase Auth              |  Provides relational integrity across sections, assignments, revisions, and append-only audit events, while Supabase handles email/password auth and transaction pooling.    |

|  **Hosting** | Vercel (Frontend) + Render (Backend) + Supabase (DB & Auth) |           Free-tier friendly setup covering Next.js hosting, Python API hosting, and managed PostgreSQL/Auth with zero upfront infrastructure cost.                      |

## Goal checklist

Final statuses are pending hosted end-to-end verification. Do not mark deployment-dependent
goals complete until the public application is available and workflows have been checked.

Mark each honestly. Partial is fine — say what is partial.

| # | Goal | Status | Notes |
|---|------|--------|-------|
| 1 | | Done / Partial / Not done | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |
| 9 | | | |
| 10 | | | |

## How much time did you actually spend?

## What would you do next, with another 12 hours?

## What are you least happy with in this codebase, and why?


