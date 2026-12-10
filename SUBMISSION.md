# Submission

## Links

- **GitHub repository:** https://github.com/akshatranjan25/editorial-workflow
- **Live application:** https://editorial-workflow-nu.vercel.app
- **API:** https://editorial-workflow-5aua.onrender.com

## Notes for the reviewer

- **Cold start warning:** The backend runs on Render's free tier and sleeps after idle periods. The first API request can take ~30–60 seconds to wake up.
- **Authorization boundary:** FastAPI enforces roles, section assignments, and article state transitions using trusted `app_metadata.role` claims from Supabase Auth. The browser only hides unavailable actions; it is not the security boundary.
- **Documentation & scope:** Build order, trade-offs, and omitted stretch features are documented in [docs/plan.md](docs/plan.md) and [docs/decisions.md](docs/decisions.md). One deliberate limitation: the API exposes no timeline edit/delete endpoints, though PostgreSQL does not enforce immutability via a database trigger.

## Demo credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Editor** | `editor@editorial.local` | `123456` |
| **Writer** | `writer@editorial.local` | `123456` |

## Stack

| Layer | What you used | Why |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router) + TypeScript + Tailwind CSS | Pairs cleanly with Supabase Auth cookies/tokens, supports server-rendered initial views alongside rich client filtering/bulk selection, and deploys easily on Vercel. |
| **Backend** | Python + FastAPI + SQLAlchemy 2.0 (Async) + Alembic | Enforces strict article state transitions, role/author checks, per-item bulk action reporting, CSV calendar export, and immutable timeline logging on the server. |
| **Database** | PostgreSQL (via Supabase) + Supabase Auth | Provides relational integrity across sections, assignments, revisions, and append-only audit events, while Supabase handles email/password auth and transaction pooling. |
| **Hosting** | Vercel (Frontend) + Render (Backend) + Supabase (DB & Auth) | Free-tier setup covering Next.js hosting, Python API hosting, and managed PostgreSQL/Auth with zero upfront infrastructure cost. |

## Goal checklist

| # | Goal | Status | Notes |
| :- | :--- | :--- | :--- |
| 1 | Accounts and roles | **Done** | Both roles signed in. Server requests from the writer were rejected with 403 for approval, scheduling, publishing, unpublishing, and section archival. Creating in an unassigned section was also rejected. |
| 2 | Sections | **Done** | Editor created, edited, archived, and restored a QA section; writer assignment add/remove and active-section visibility were verified. Archived data and articles remained available to the editor. |
| 3 | Articles inside sections | **Done** | Assigned writer created and edited a draft; an unassigned create was denied; editor edited another user's article; section articles were visible from the section. |
| 4 | Article lifecycle | **Done** | Verified full flow on the deployed app: draft submission for review, non-author editor approval (self-approval rejected with 403), immediate publish, unpublish back to Approved, published-content direct edit denial, scheduled-content edit returning to In Review, revision creation/approval/promotion, and automatic transition from `Scheduled` to `Published` once a scheduled timestamp passed. |
| 5 | Section assignments | **Done** | Writer assignment to QA sections, removal, and the resulting section/article visibility were verified. |
| 6 | Finding articles | **Done** | Title/body search, combined filters, server-side totals, status and publish-time sorting, updated-time ordering, and later-page pagination were checked. |
| 7 | Bulk actions and CSV | **Done** | Mixed eligible/ineligible bulk schedule and unpublish returned per-article outcomes and reasons. The downloaded `calendar.csv` included the expected title, section, author, status, and schedule/publish-time columns. |
| 8 | Dashboard | **Done** | Headline counts reconciled to article statuses and dates; section/status breakdowns and all eight weekly chart buckets rendered with the expected publication week. |
| 9 | History | **Done** | Creation, status, comment, revision, and superseding events appeared with actor/time. The UI/API exposes no timeline update/delete operation. |
| 10 | Overdue alerts | **Done** | Verified end to end on the deployed app: overdue scheduled articles trigger a single alert with an accurate navigation badge count, dismissing clears the badge immediately, and unpublishing followed by rescheduling for a new time that passes brings the alert back. A concurrent-read race that previously created duplicate alerts was resolved via a partial unique index and conflict-safe insert. |


## How much time did you actually spend?

About 11–12 hours total across building the API, frontend views, database schema, and manual checks.

## What would you do next, with another 12 hours?

- **Automate end-to-end checks:** Add automated API and browser tests for role permissions, article state transitions, and overdue alerts so I don't have to re-test every flow by hand after changes.
- **Finish the live badge check and edge cases:** Deploy and verify that the navigation badge updates right away after alert changes, and test edge cases like concurrent edits and schedule timing.
- **Check queries on bigger data:** Seed more articles, revisions, and timeline rows to see where filtering, sorting, or dashboard counts slow down, and add indexes or query tweaks where needed.

## What are you least happy with in this codebase, and why?

I'm least happy with leaving timeline history protection only at the app and API layer instead of adding a database trigger in PostgreSQL. The API doesn't let anyone edit or delete timeline events, which works for normal app traffic, but someone with direct database access could still change history rows. I skipped the trigger to keep migrations simple during the build, and I'd want to close that gap before calling the audit trail truly locked down.