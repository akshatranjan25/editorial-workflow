# Submission

Fill this in and commit it. This is the first file we open.

## Links

- **GitHub repository:** https://github.com/akshatranjan25/editorial-workflow.git
- **Live application:** https://editorial-workflow-nu.vercel.app
- **API:** https://editorial-workflow-5aua.onrender.com

## Notes for the reviewer

The Vercel frontend and Render API are deployed, and the API URL and both demo `app_metadata.role`
values are now configured. The deployed writer session was verified against its assigned sections,
article queue, and dashboard. Existing demo section-owner, writer-assignment, and article-author
IDs were corrected to the actual Supabase user UUIDs; append-only timeline rows were left untouched.
Hosted editor workflow verification is still pending. The free Render service may sleep when idle.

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

| # | Goal | Status | Notes |
|---|------|--------|-------|
| 1 | Accounts and roles | Done | Local role enforcement passed; both hosted roles are in `app_metadata`, and the deployed writer session is working. |
| 2 | Sections | Done | Create, edit, archive, restore, and writer visibility verified locally. |
| 3 | Articles inside sections | Done | Article create/edit and section article listing verified locally. |
| 4 | Article lifecycle | Done | Transitions, permissions, scheduling, publishing, revisions, and invalid moves verified locally. |
| 5 | Section assignments | Done | Assignment visibility/removal and role restrictions verified locally. |
| 6 | Finding articles | Done | Server-side search, filters, sorting, pagination, and totals verified locally. |
| 7 | Bulk actions and CSV | Done | Partial success/rejection reasons, unpublish, and CSV export verified locally. |
| 8 | Dashboard | Done | KPI, status/section breakdown, and eight-week chart response verified locally. |
| 9 | History you cannot rewrite | Done | Creation, status, revision, and comment events verified; no timeline mutation routes exposed. |
| 10 | Overdue publish alerts | Done | Detection, editor dismissal, and renewed alert on a new schedule verified locally. |

The local acceptance run used an isolated PostgreSQL 17 database and signed test identities.
Hosted editor workflow verification remains pending; other goal statuses reflect the local
acceptance run unless stated otherwise.

## How much time did you actually spend?

Fill in your actual time spent.

## What would you do next, with another 12 hours?

Complete the hosted environment and role setup, then run end-to-end workflows with both demo accounts.

## What are you least happy with in this codebase, and why?

Fill in your own reflection.

