# Architectural Decisions

- **Next.js 16 + Cache Components**: Upgraded from Next.js 14 to resolve `next.config.ts` support and security advisories.
- **Role Storage**: Stored `role` (`editor` | `writer`) in Supabase `user_metadata` for lightweight JWT claims across Next.js and FastAPI.
- **Token Verification**: The API verifies HS256 access tokens with the project's JWT secret and ES256/RS256 tokens with its JWKS. Unknown or missing role claims are rejected rather than silently granted the writer role.
- **PostgreSQL + Async SQLAlchemy + Alembic**: Used PostgreSQL 16 (via Docker Compose) with async SQLAlchemy 2.0 (`asyncpg`) and Alembic migrations as the single source of truth for editorial state, replacing static mock data.
- **Supabase Auth External Identity Reference**: Kept authentication in Supabase Auth and stored Supabase user UUIDs (`owning_editor_id`, `writer_id`, `author_id`, `actor_id`) as unlinked string columns alongside email snapshots (`writer_email`, `author_email`, `actor_email`) rather than maintaining a local `users` foreign-key table.
- **Editorial Lifecycle & Revision Snapshot Model**: Modeled the 5-stage article state machine (`DRAFT`, `IN_REVIEW`, `APPROVED`, `SCHEDULED`, `PUBLISHED`) on `articles`, paired with immutable `article_revisions` (`DRAFT`, `PUBLISHED`, `SUPERSEDED`) and an append-only `article_timeline_events` audit log.
- **Idempotent Seed Script**: Built `backend/seed.py` using existence checks (`slug`, `title`, and parent IDs) so it can be run repeatedly without duplicating sections, assignments, articles, revisions, or overdue publish alerts.
- **Timeline Semantics**: Timeline events are append-only and use explicit event types for status changes, comments, and revision opening, updates, and publication; content edits that reset approved/scheduled articles to review are recorded as status changes.
- **Query and Alert Behavior**: Article filtering and pagination run in SQL with the same writer visibility scope as detail access. Overdue alerts are synchronized from scheduled articles and keyed to the scheduled-time snapshot so dismissal does not suppress a later schedule.
