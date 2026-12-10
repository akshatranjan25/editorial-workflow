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

## Phase 4: Frontend pages and workflow UI — completed
- [x] Connect the authenticated API client and display server errors.
- [x] Apply the shared Modern Newsroom theme, fonts, top bar, role display, and collapsible queue rail.
- [x] Implement dashboard, queue, review/diff, published archive, article editor, section editing/article views, and alerts workflows.
- [x] Run frontend lint/build and verify responsive layout.
- [x] Verify and commit/push the completed phase.

## Phase 5: Hosting and final documentation — in progress
- [x] Add a Render Blueprint and document Vercel, Supabase, and environment setup.
- [x] Require trusted `app_metadata.role` claims and actual Supabase UUIDs for seeded ownership/assignments.
- [x] Apply migrations and seed data in an isolated local PostgreSQL 17 database; exercise all ten assessment areas against the local API.
- [x] Configure Vercel `NEXT_PUBLIC_API_URL` as `https://editorial-workflow-5aua.onrender.com/api/v1`.
- [x] Set both demo roles in admin-managed `app_metadata` and refresh the sign-in session.
- [x] Correct seeded section-owner, writer-assignment, and article-author IDs to match the real Supabase users.
- [x] Verify the deployed writer can view assigned sections, articles, and dashboard data; preserve existing timeline events.
- [ ] Verify hosted editor workflows and complete final documentation/commit.
- [ ] Complete submission details with honest goal status and live URLs; commit/push.

Account setup and secret configuration require manual access. Never commit or share service keys,
database passwords, or demo passwords; record blockers and exact required actions instead.
