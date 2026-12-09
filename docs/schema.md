# Database Schema

## Entity Relationships
- **`sections` (1) -> (N) `articles`**: Every article belongs to a required `section_id` (`ON DELETE RESTRICT`).
- **`sections` (M) <-> (N) Writers via `section_assignments`**: Controls which writers can create/submit articles in a given section (`UNIQUE(section_id, writer_email)`).
- **`articles` (1) -> (N) `article_revisions`**: Tracks versioned content (`draft`, `published`, `superseded`) with `UNIQUE(article_id, revision_number)`. `articles.current_revision_id` points to the active published revision.
- **`articles` (1) -> (N) `article_timeline_events`**: Append-only audit log recording `created`, `status_changed`, `revision_opened`, `revision_updated`, `revision_published`, and `comment_added`.
- **`articles` (1) -> (N) `publish_alerts`**: Tracks missed/overdue scheduled publication windows and editor dismissals. `scheduled_for_snapshot` identifies the schedule instance so a later reschedule can create a new alert.

## Table Columns
- **`sections`**: `id`, `name`, `slug`, `description`, `owning_editor_id`, `is_archived`, `created_at`, `updated_at`.
- **`section_assignments`**: `id`, `section_id`, `writer_id`, `writer_email`, `created_at`.
- **`articles`**: `id`, `section_id`, `title`, `body`, `author_id`, `author_email`, `status`, `scheduled_for`, `published_at`, `current_revision_id`, `created_at`, `updated_at`.
- **`article_revisions`**: `id`, `article_id`, `revision_number`, `title`, `body`, `status`, `created_by`, `published_at`, `created_at`.
- **`article_timeline_events`**: `id`, `article_id`, `event_type`, `old_status`, `new_status`, `comment`, `actor_id`, `actor_email`, `actor_role`, `created_at`.
- **`publish_alerts`**: `id`, `article_id`, `scheduled_for_snapshot`, `dismissed_at`, `dismissed_by`, `created_at`.

## Database vs. Service-Layer Constraints
- **Database-enforced**: Foreign keys, `NOT NULL` columns, unique slugs (`sections.slug`), unique `(section_id, writer_email)`, unique `(article_id, revision_number)`, and timezone-aware timestamps (`TIMESTAMPTZ`).
- **Service-layer enforced**:
  - Lifecycle state machine transitions (`draft -> in_review`, with an optional `in_review -> needs_revision -> in_review` cycle before approval, scheduling, or publication).
  - Role-based permissions (`writer` restricted to assigned non-archived sections; `editor` owns approvals, scheduling, publishing, and alert dismissals).
  - Append-only immutability on `article_timeline_events` (no `PUT`/`PATCH`/`DELETE` routes or ORM updates).
  - Article detail and comment access is limited to editors, the article author, and writers assigned to the article's section.
  - Alert synchronization creates one alert per overdue schedule snapshot; stale snapshots are hidden after a status or schedule change, and dismissal suppresses only that snapshot.
