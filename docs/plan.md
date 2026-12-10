# Implementation Plan

## Build order
1. **Foundation and identity:** document the architecture, connect Supabase sessions, and enforce trusted roles.
2. **Data and backend:** add the schema/migrations/seed, then implement sections, assignments, workflow transitions, revisions, comments, and history.
3. **Editorial operations:** add SQL-backed search/filter/sort/pagination, bulk actions, calendar export, dashboard data, and overdue alerts.
4. **User interface:** connect the API and build the role-aware dashboard, queue, review, archive, section, article, and alert views.
5. **Deployment and handoff:** configure Vercel/Render/Supabase, validate local behavior, and document the release.

This order puts authorization and persistence ahead of UI work so the frontend consumes stable server rules. Optional stretch ideas were cut in favor of the ten required goals.

## Estimate and actual
The assignment suggested roughly 12 hours total. Actual time was not tracked reliably; fill in the real total from personal records before submitting rather than estimating after the fact. The current implementation plan has no defensible per-phase actuals.

## Verification state
- Previous project notes record an isolated local PostgreSQL acceptance run covering the ten goals.
- In this final check, backend unit tests passed (7 tests), frontend lint passed, and the production build passed. Next.js emitted a non-blocking `partialPrefetching` configuration warning.
- The deployed Vercel sign-in page and Render health/OpenAPI endpoints respond. Anonymous API requests return 401 as expected.
- In the shared authenticated sessions, the writer sees assigned sections, five articles, and an overdue alert; the editor sees section-management and bulk-action controls, six articles, and dashboard data. A server-side title search returned one result.
- Read-only inspection found current deployed lifecycle gaps: scheduled articles have no Publish action, revisions can be published without review, and editors cannot approve without publishing immediately. The working tree fixes these cases but still needs deployment. The additive revision migration is applied and recorded at Alembic head. The CSV endpoint returns an attachment response, but the browser download was not confirmed.
- Authenticated mutation tests (including role-denial requests) and the complete hosted ten-goal run remain outstanding; no live editorial records were changed during this session.

## Remaining work
1. Commit and push the updated code so Render and Vercel deploy it; the new Alembic migration is already applied to Supabase. Migrations are not run at service startup.
2. Obtain temporary editor and writer test access through a private channel; never add passwords or service keys to this repository.
3. Run the hosted checklist in `SUBMISSION.md` with clearly labeled test data; keep existing demo articles and timeline history intact.
4. Record per-goal results and fix/retest failures.
5. Complete actual time spent and personal reflection from the author's records.
6. Review the final diff and push the submission changes.
