# Decisions

## Decision 1: Authorize using Supabase `app_metadata.role`

- **Chose:** Read `app_metadata.role` from verified Supabase JWT claims in FastAPI for role-based authorization.
- **Rejected:** Trusting client-editable `user_metadata.role` or relying on frontend UI role gating.
- **Why:** Users can tamper with `user_metadata` or browser state, so server-side enforcement against admin-controlled `app_metadata` is the only safe boundary.
- **Later reversed:** Early planning referenced `user_metadata`; deployment and auth checks confirmed that `user_metadata` should not be trusted for authorization, so the codebase and setup docs were updated to require `app_metadata.role` set via an admin context.

## Decision 2: Keep user accounts in Supabase Auth instead of a local users table

- **Chose:** Store Supabase Auth user UUIDs and email snapshots on editorial records while letting Supabase Auth manage identities and sessions.
- **Rejected:** Duplicating a local `users` table with passwords or separate role state inside the backend database.
- **Why:** Avoids split identity state and extra auth maintenance, at the trade-off of handling auth user IDs without a local `auth.users` foreign key and keeping email snapshots in sync if an account changes.

## Decision 3: Enforce workflow transitions and list filtering on the server

- **Chose:** Validate state transitions, non-author approval, and section assignments in FastAPI services, and execute search, filtering, sorting, and pagination in PostgreSQL queries.
- **Rejected:** Enforcing rules only in React components or fetching all articles into the browser to filter and paginate client-side.
- **Why:** Keeps unauthorized transitions blocked by the API and avoids shipping restricted records or large datasets over the wire; requires thorough tests on both allowed and rejected transitions.

## Decision 4: Model edits to published articles as separate revisions

- **Chose:** Store article revisions separately, link the active published revision, and append timeline events for lifecycle changes, comments, and revision promotions.
- **Rejected:** Mutating published article body text in place without version history.
- **Why:** Preserves auditability and prevents silent post-publish edits while keeping revision promotion and article state updates atomic within a single transaction.

## Decision 5: Scope overdue alerts to a specific scheduled timestamp snapshot

- **Chose:** Record the target scheduled timestamp on each overdue alert, enforce uniqueness for active open alerts via a partial unique index and conflict-safe insert, and tie dismissal to that scheduled snapshot.
- **Rejected:** A single boolean `dismissed` flag on the article record.
- **Why:** A boolean flag on the article would permanently suppress alerts even if an editor unpublishes and reschedules the article for a new time that also becomes overdue.

## Decision 6: Use PostgreSQL with explicit Alembic migrations and manual seeding

- **Chose:** Use Supabase PostgreSQL with async SQLAlchemy 2.0 and Alembic, running migrations (`DIRECT_URL`) and the idempotent seed script (`seed.py`) explicitly rather than on app startup.
- **Rejected:** In-memory/mock data stores or automatic schema migrations/seeding during container boot.
- **Why:** Supports realistic relational constraints, concurrency safety, and zero-cost hosting without risking accidental schema mutations or duplicate seed writes on Render restarts.