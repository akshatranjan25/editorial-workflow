# Implementation Plan

## Phase 0: Baseline docs, auth, and repository hygiene
- [x] Add architecture, schema, decisions, prompts, plan, and submission docs.
- [x] Protect app routes with Supabase session middleware and connect role-aware navigation.
- [x] Record the demo account roles and repository setup.

## Phase 1: Data model, migrations, and seed data
- [x] Add sections, assignments, articles, revisions, timeline events, and publish alerts.
- [x] Generate/apply migrations and create repeatable seed data.
- [x] Document relationships and database/service-layer constraints.

## Phase 2: Backend auth, sections, and editorial lifecycle — completed
- [x] Add Supabase JWT verification and current-user role dependencies.
- [x] Add section and writer-assignment endpoints.
- [x] Complete article visibility, lifecycle transitions, revisions, comments, and timeline behavior.
- [x] Verify the API with focused unit tests and the hosted smoke test; the smoke-test records were cleaned up.
- [x] Commit/push the completed phase.

## Phase 3: Server filtering, bulk actions, CSV export, and alerts — completed
- [x] Add scoped article search, filtering, sorting, and pagination.
- [x] Add per-article bulk schedule/unpublish results and calendar CSV export.
- [x] Add overdue-alert creation, listing, and dismissal behavior.
- [x] Verify and commit/push the completed phase.

## Phase 4: Frontend pages and workflow UI — in progress
- [x] Connect the authenticated API client and display server errors.
- [x] Apply the shared Modern Newsroom theme, fonts, top bar, role display, and collapsible queue rail.
- [x] Implement dashboard, queue, review/diff, published archive, article editor, sections, and alerts workflows.
- [x] Run frontend lint/build and verify responsive layout.
- [x] Verify and commit/push the completed phase.

## Phase 5: Hosting and final documentation
- [ ] Deploy and verify Supabase, Render, and Vercel configuration.
- [ ] Complete submission details and honestly record goal status and live URLs.
- [ ] Verify and commit/push the completed phase.

Deployment and account-specific Supabase setup require manual access; record blockers
and exact required actions rather than claiming those steps are complete.
