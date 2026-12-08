# Database Schema

## Entity Relationships
- **`sections` (1) -> (N) `articles`**: Every article belongs to a required `section_id` (`ON DELETE RESTRICT`).
- **`sections` (M) <-> (N) Writers via `section_assignments`**: Controls which writers can create/submit articles in a given section (`UNIQUE(section_id, writer_email)`).
- **`articles` (1) -> (N) `article_revisions`**: Tracks versioned content (`draft`, `published`, `superseded`) with `UNIQUE(article_id, revision_number)`. `articles.current_revision_id` points to the active published revision.
- **`articles` (1) -> (N) `article_timeline_events`**: Append-only audit log recording `created`, `status_changed`, `revision_opened`, `revision_published`, and `comment_added`.
- **`articles` (1) -> (N) `publish_alerts`**: Tracks missed/overdue scheduled publication windows and editor dismissals.

## Database vs. Service-Layer Constraints
- **Database-enforced**: Foreign keys, `NOT NULL` columns, unique slugs (`sections.slug`), unique `(section_id, writer_email)`, unique `(article_id, revision_number)`, and timezone-aware timestamps (`TIMESTAMPTZ`).
- **Service-layer enforced**:
  - Lifecycle state machine transitions (`draft -> in_review -> approved -> scheduled -> published`).
  - Role-based permissions (`writer` restricted to assigned non-archived sections; `editor` owns approvals, scheduling, publishing, and alert dismissals).
  - Append-only immutability on `article_timeline_events` (no `PUT`/`PATCH`/`DELETE` routes or ORM updates).
