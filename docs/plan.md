# Plan

## Sessions and How Work Was Split

I broke the work into focused sessions across the build, pairing code changes with incremental commits and doc updates:

1. **Foundation & Schema:** Set up the project structure, Supabase Auth role handling (`app_metadata.role`), SQLAlchemy models, and initial Alembic migrations.
2. **Core Editorial Domain:** Built sections, writer section assignments, article creation/editing, strict lifecycle transitions, revisions, and append-only timeline logging.
3. **Querying, Bulk Operations, Dashboard & Alerts:** Implemented server-side search/filtering/sorting/pagination, bulk schedule/unpublish with per-item outcomes, `calendar.csv` export, dashboard aggregations, and overdue publish alerts.
4. **Frontend UI & Role-Aware Views:** Built the Next.js App Router pages, filters, bulk controls, timeline views, and alert badge/controls on top of the API.
5. **Deployment & End-to-End Verification:** Deployed to Render (API), Vercel (frontend), and Supabase (PostgreSQL/Auth), verified both `editor` and `writer` flows, fixed concurrency/auth issues found during testing, and finalized documentation.

---

## Build Order and Why

I built bottom-up—starting with identity, database schema, and API rules before building the UI:

- **Auth and schema first:** Workflow enforcement and append-only history only mean something if the server validates identity/roles and persists state cleanly.
- **Core lifecycle before secondary views:** Getting drafts, non-author approvals, scheduled/published transitions, and revisions working gave a solid foundation for filtering, bulk actions, dashboard stats, and CSV exports.
- **UI after API rules:** Building the frontend against an already-enforced API kept the browser from acting as the source of truth for permissions or state transitions.

---

## Estimated vs. Actual Time

- **Estimated:** ~12 hours total (aligned with the assignment's ~12-hour size guide across sessions).
- **Actual:** ~11–12 hours total across backend/API implementation, schema and migrations, frontend views, deployment wiring, and manual/live verification.

Most time went into getting article lifecycle edge cases, overdue alert concurrency/reschedule behavior, and live Supabase + Render + Vercel integration right rather than scaffolding initial routes.

---

## What Was Cut

To finish and verify all 10 required goals cleanly within the time budget:

- **All optional stretch ideas:** Public preview links, passage-level comments, visual revision diffs, calendar grid views, cross-section tagging, style-guide checklists, second-level approvals, and freelance payment tracking were all left out.
- **Database-level timeline immutability trigger:** Left immutability enforced by omitting edit/delete endpoints in the API rather than adding a PostgreSQL trigger during initial delivery.
- **Automated browser/E2E test suite:** Focused on targeted backend unit tests (`10` passing) plus manual local and deployed verification rather than building full Playwright/browser automation during the initial build.