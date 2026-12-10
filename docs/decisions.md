# Architectural Decisions

## 1. Trust Supabase-managed roles
- **Chose:** `app_metadata.role`, verified from the signed token by FastAPI.
- **Rejected:** `user_metadata.role` or a frontend-only role switch; users can edit their own metadata or UI state.
- **Changed:** The initial planning prompt mentioned `user_metadata`; deployment checks showed that role data there did not authorize requests. The implementation and setup docs now require trusted `app_metadata`.

## 2. Keep auth external to editorial data
- **Chose:** Supabase Auth for accounts and UUID references plus email snapshots in editorial rows.
- **Rejected:** A second local account/password table; it would duplicate identity and role-management responsibilities.
- **Trade-off:** Identity references are not relational foreign keys, so account deletion/renaming needs an explicit data policy.

## 3. Enforce workflow rules in the API
- **Chose:** FastAPI service-layer transitions and permission checks before writes; SQL handles visibility scopes and list filtering.
- **Rejected:** UI-only role gating and client-side filtering, which can be bypassed and require loading records the user should not see.
- **Trade-off:** Every state-changing route must call the shared workflow rules; keep route tests focused on rejected as well as accepted moves.

## 4. Preserve published content as revisions
- **Chose:** A separate revision table and a pointer to the current published revision, with timeline events for workflow changes.
- **Rejected:** Overwriting published article content in place; it would lose the version needed for corrections and audit.
- **Trade-off:** Revision promotion and article status must stay consistent in one transaction.

## 5. Use PostgreSQL and migrations
- **Chose:** PostgreSQL with async SQLAlchemy and Alembic as the persistent data layer.
- **Rejected:** Static mock data or an in-memory store; they cannot support durable, shared review and publication workflows.
- **Trade-off:** Hosted verification depends on managed DB configuration and credentials; schema changes require migrations.

## 6. Scope overdue alerts to a schedule instance
- **Chose:** Store the scheduled-time snapshot on each alert, and show/dismiss only the active snapshot.
- **Rejected:** A permanent article-level dismissed flag, which would hide an alert after a later reschedule.
- **Trade-off:** A partial unique index prevents concurrent duplicate open alerts; the service also checks dismissed snapshots so the same schedule stays dismissed while a later schedule can create a fresh alert.

## 7. Keep deployment and seed setup explicit
- **Chose:** Vercel, Render, and Supabase, with migrations and an idempotent seed run manually after identity configuration.
- **Rejected:** Automatically running migrations or seeding at web-service startup; startup should not mutate editorial data unexpectedly.
- **Trade-off:** Release setup needs a short operator checklist.
