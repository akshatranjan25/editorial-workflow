# Database Schema

## Relationships
- `sections` 1-to-many `articles`; article `section_id` is required and uses `ON DELETE RESTRICT`.
- `sections` many-to-many writers through `section_assignments`; each assignment belongs to one section. Writer identity is an external Supabase Auth ID/email, not a local user row.
- `articles` 1-to-many `article_revisions`, `article_timeline_events`, and `publish_alerts`; deleting an article cascades to these rows. `articles.current_revision_id` optionally points back to one revision (`ON DELETE SET NULL`).
- `alerts` is a legacy standalone table with no relationships; overdue publish behavior uses `publish_alerts`.

## Tables
All IDs below are PostgreSQL `INTEGER` primary keys. `TIMESTAMPTZ` means `TIMESTAMP WITH TIME ZONE`; timestamps use `now()` as a server default unless noted.

| Table | Columns |
|---|---|
| `sections` | `id INTEGER`; `name VARCHAR(100) NOT NULL UNIQUE`; `slug VARCHAR(100) NOT NULL UNIQUE`; `description TEXT NULL`; `owning_editor_id VARCHAR(64) NOT NULL`; `is_archived BOOLEAN NOT NULL` (application default `false`); `created_at`, `updated_at TIMESTAMPTZ NOT NULL`. |
| `section_assignments` | `id INTEGER`; `section_id INTEGER NOT NULL` FK to `sections` (`CASCADE`); `writer_id VARCHAR(64) NULL`; `writer_email VARCHAR(255) NOT NULL`; `created_at TIMESTAMPTZ NOT NULL`; unique `(section_id, writer_email)`. |
| `articles` | `id INTEGER`; `section_id INTEGER NOT NULL` FK to `sections` (`RESTRICT`); `title VARCHAR(255) NOT NULL`; `body TEXT NOT NULL`; `author_id VARCHAR(64) NOT NULL`; `author_email VARCHAR(255) NOT NULL`; `status VARCHAR(50) NOT NULL` (application default `draft`); `scheduled_for`, `published_at TIMESTAMPTZ NULL`; `current_revision_id INTEGER NULL` FK to `article_revisions` (`SET NULL`); `created_at`, `updated_at TIMESTAMPTZ NOT NULL`. |
| `article_revisions` | `id INTEGER`; `article_id INTEGER NOT NULL` FK to `articles` (`CASCADE`); `revision_number INTEGER NOT NULL`; `title VARCHAR(255) NOT NULL`; `body TEXT NOT NULL`; `status VARCHAR(32) NOT NULL` (application default `draft`); `created_by VARCHAR(255) NOT NULL`; `published_at`, `scheduled_for TIMESTAMPTZ NULL`; `created_at TIMESTAMPTZ NOT NULL`; unique `(article_id, revision_number)`. Revision statuses are `draft`, `in_review`, `needs_revision`, `approved`, `scheduled`, `published`, and `superseded`. |
| `article_timeline_events` | `id INTEGER`; `article_id INTEGER NOT NULL` FK to `articles` (`CASCADE`); `event_type VARCHAR(48) NOT NULL`; `old_status`, `new_status VARCHAR(32) NULL`; `comment TEXT NULL`; `actor_id VARCHAR(64) NOT NULL`; `actor_email VARCHAR(255) NOT NULL`; `actor_role VARCHAR(32) NOT NULL`; `created_at TIMESTAMPTZ NOT NULL`. |
| `publish_alerts` | `id INTEGER`; `article_id INTEGER NOT NULL` FK to `articles` (`CASCADE`); `scheduled_for_snapshot TIMESTAMPTZ NOT NULL`; `dismissed_at TIMESTAMPTZ NULL`; `dismissed_by VARCHAR(255) NULL`; `created_at TIMESTAMPTZ NOT NULL`. |
| `alerts` | `id INTEGER`; `message VARCHAR(500) NOT NULL`; `severity VARCHAR(32) NOT NULL` (application default `info`); `is_resolved BOOLEAN NOT NULL` (application default `false`); `created_at TIMESTAMPTZ NOT NULL`. |

## Constraints and trade-offs
- The database enforces primary/foreign keys, required columns, unique section names/slugs, unique section-writer email pairs, unique article revision numbers, and timezone-aware timestamps. Several status/boolean defaults are applied by SQLAlchemy, not declared as database server defaults.
- Services enforce role, assignment, authorship, visibility, and lifecycle rules. Article filtering, sorting, and pagination run in SQL. Timeline immutability is enforced by the API surface (no edit/delete routes); it is not protected by a database trigger, and direct article deletion would cascade to history.
- User IDs and email snapshots are denormalized from Supabase Auth so editorial records do not depend on a local user table. Assignment uniqueness uses `writer_email`, while access checks use `writer_id`.
- A partial unique index on open `publish_alerts` prevents more than one alert for the same `(article_id, scheduled_for_snapshot)`. Dismissed alerts stay dismissed for that schedule; a later schedule gets a new alert.
- At 100x the data, title/body `%term%` search and status/date ordering need measured query plans and likely PostgreSQL trigram/full-text indexes. Dashboard aggregation and per-article alert synchronization also need query/index review.
