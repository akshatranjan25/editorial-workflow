# Schema

## Tables, Columns, and Types

All primary keys are PostgreSQL `INTEGER` (`SERIAL`/identity). `TIMESTAMPTZ` refers to `TIMESTAMP WITH TIME ZONE`, and timestamps use `now()` as a server default unless noted.

| Table | Columns & Types |
| :--- | :--- |
| `sections` | `id INTEGER` (PK); `name VARCHAR(100) NOT NULL UNIQUE`; `slug VARCHAR(100) NOT NULL UNIQUE`; `description TEXT NULL`; `owning_editor_id VARCHAR(64) NOT NULL`; `is_archived BOOLEAN NOT NULL` (app default `false`); `created_at TIMESTAMPTZ NOT NULL`; `updated_at TIMESTAMPTZ NOT NULL` |
| `section_assignments` | `id INTEGER` (PK); `section_id INTEGER NOT NULL` (FK → `sections.id`, `ON DELETE CASCADE`); `writer_id VARCHAR(64) NULL`; `writer_email VARCHAR(255) NOT NULL`; `created_at TIMESTAMPTZ NOT NULL`; unique on `(section_id, writer_email)` |
| `articles` | `id INTEGER` (PK); `section_id INTEGER NOT NULL` (FK → `sections.id`, `ON DELETE RESTRICT`); `title VARCHAR(255) NOT NULL`; `body TEXT NOT NULL`; `author_id VARCHAR(64) NOT NULL`; `author_email VARCHAR(255) NOT NULL`; `status VARCHAR(50) NOT NULL` (app default `draft`); `scheduled_for TIMESTAMPTZ NULL`; `published_at TIMESTAMPTZ NULL`; `current_revision_id INTEGER NULL` (FK → `article_revisions.id`, `ON DELETE SET NULL`); `created_at TIMESTAMPTZ NOT NULL`; `updated_at TIMESTAMPTZ NOT NULL` |
| `article_revisions` | `id INTEGER` (PK); `article_id INTEGER NOT NULL` (FK → `articles.id`, `ON DELETE CASCADE`); `revision_number INTEGER NOT NULL`; `title VARCHAR(255) NOT NULL`; `body TEXT NOT NULL`; `status VARCHAR(32) NOT NULL` (app default `draft`); `created_by VARCHAR(255) NOT NULL`; `published_at TIMESTAMPTZ NULL`; `scheduled_for TIMESTAMPTZ NULL`; `created_at TIMESTAMPTZ NOT NULL`; unique on `(article_id, revision_number)` |
| `article_timeline_events` | `id INTEGER` (PK); `article_id INTEGER NOT NULL` (FK → `articles.id`, `ON DELETE CASCADE`); `event_type VARCHAR(48) NOT NULL`; `old_status VARCHAR(32) NULL`; `new_status VARCHAR(32) NULL`; `comment TEXT NULL`; `actor_id VARCHAR(64) NOT NULL`; `actor_email VARCHAR(255) NOT NULL`; `actor_role VARCHAR(32) NOT NULL`; `created_at TIMESTAMPTZ NOT NULL` |
| `publish_alerts` | `id INTEGER` (PK); `article_id INTEGER NOT NULL` (FK → `articles.id`, `ON DELETE CASCADE`); `scheduled_for_snapshot TIMESTAMPTZ NOT NULL`; `dismissed_at TIMESTAMPTZ NULL`; `dismissed_by VARCHAR(255) NULL`; `created_at TIMESTAMPTZ NOT NULL`; partial unique index on open alerts for `(article_id, scheduled_for_snapshot)` |
| `alerts` | `id INTEGER` (PK); `message VARCHAR(500) NOT NULL`; `severity VARCHAR(32) NOT NULL` (app default `info`); `is_resolved BOOLEAN NOT NULL` (app default `false`); `created_at TIMESTAMPTZ NOT NULL` *(legacy standalone table; overdue publish alerts use `publish_alerts`)* |

---

## Relationships (One-to-Many vs. Many-to-Many)

- **One-to-Many:**
  - `sections` → `articles` (`section_id` required, `ON DELETE RESTRICT` so sections with articles cannot be accidentally wiped out).
  - `articles` → `article_revisions`, `article_timeline_events`, and `publish_alerts` (`ON DELETE CASCADE` on article removal).
  - `article_revisions` → `articles` via `articles.current_revision_id` (`ON DELETE SET NULL`), pointing to the active published revision when set.
- **Many-to-Many:**
  - `sections` ↔ writers through `section_assignments`. Rather than a local `users` table, writer identity is referenced via Supabase Auth user IDs (`writer_id`) and email snapshots (`writer_email`), with each assignment row tying one section to one writer.
- **Standalone / Legacy:**
  - `alerts` has no foreign key relationships; overdue publish tracking uses `publish_alerts`.

---

## Database vs. Application Constraints (and Why)

- **Enforced in PostgreSQL:** Primary keys, foreign keys and delete actions (`RESTRICT`, `CASCADE`, `SET NULL`), `NOT NULL` requirements, `TIMESTAMPTZ` columns, unique constraints on section `name`/`slug`, `(section_id, writer_email)`, and `(article_id, revision_number)`, plus the partial unique index preventing duplicate open `publish_alerts` for the same `(article_id, scheduled_for_snapshot)`.
- **Enforced in FastAPI / Service Layer:** Role checks (`app_metadata.role`), section assignment checks, non-author approval enforcement, allowed state transitions (`Draft → In Review → Approved → Scheduled → Published` and revision flow), edit-on-scheduled returning to review, published-content edit protection, timeline immutability (no edit/delete API routes), and several default values (`is_archived`, initial statuses) set in SQLAlchemy/Python rather than DB defaults.
- **Why draw the line here:** Relational integrity, uniqueness, and concurrency-safe open-alert creation belong in PostgreSQL so race conditions and bad writes cannot slip through. Rich workflow rules—such as preventing self-approval, checking who authored a draft, or computing contextual rejection reasons in bulk actions—depend on request actor context and domain logic that are clearer and easier to evolve in Python service code. (A DB trigger blocking timeline edits/deletes was skipped to keep migrations simple during the build.)

---

## Deliberate Denormalization

- **External identity snapshots (`author_email`, `actor_email`, `writer_email`, `created_by`):** Stored alongside user/actor IDs from Supabase Auth so editorial records and audit history remain readable without requiring a local `users` table or live auth lookups for historical events.
- **Article vs. revision fields:** `articles` stores current summary/content fields and status alongside `article_revisions` (which tracks per-revision numbers, statuses, and timestamps) so list queries, filtering, and dashboard counts stay fast without always joining revision history.
- **Alert schedule snapshot (`scheduled_for_snapshot`):** Captures the scheduled timestamp tied to an alert instance so a dismissed alert stays dismissed for that schedule, while a later reschedule gets a fresh alert.

---

## What Would Break First at 100x the Data

1. **Substring search (`%term%`) on title and body:** Leading-wildcard `LIKE`/`ILIKE` scans across `articles` will degrade quickly without full-text (`tsvector`/GIN) or trigram (`pg_trgm`) indexes.
2. **Filtered lists, sorting, and dashboard aggregations:** Combining filters (`section_id`, `status`, author), sorting by `updated_at` or `published_at`, and computing status/section breakdowns and 8-week publication buckets will require index tuning and `EXPLAIN ANALYZE` checks as row counts grow.
3. **Per-article alert synchronization and timeline volume:** `article_timeline_events` grows append-only on every action, and any alert sync or read path that scans or evaluates many articles on request would bottleneck without tighter query scoping or background/batched evaluation.