export type ArticleStatus =
  | "draft"
  | "in_review"
  | "needs_revision"
  | "approved"
  | "scheduled"
  | "published";

export interface Article {
  id: number;
  section_id: number;
  title: string;
  body: string;
  author_id: string;
  author_email: string;
  status: ArticleStatus;
  current_revision_id: number | null;
  scheduled_for: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArticlePage {
  items: Article[];
  total: number;
  page: number;
  page_size: number;
}

export interface ArticleRevision {
  id: number;
  article_id: number;
  revision_number: number;
  title: string;
  body: string;
  status: ArticleStatus | "superseded";
  created_by: string;
  created_at: string;
  published_at: string | null;
  scheduled_for: string | null;
}

export interface TimelineEvent {
  id: number;
  article_id: number;
  event_type: string;
  old_status: string | null;
  new_status: string | null;
  comment: string | null;
  actor_id: string;
  actor_email: string;
  actor_role: string;
  created_at: string;
}

export interface ArticleDetail extends Article {
  revisions: ArticleRevision[];
  timeline: TimelineEvent[];
}

export interface Section {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  owning_editor_id: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface SectionAssignment {
  id: number;
  section_id: number;
  writer_id: string;
  writer_email: string;
  created_at: string;
}

export interface PublishAlert {
  id: number;
  article_id: number;
  scheduled_for_snapshot: string;
  created_at: string;
  dismissed_at: string | null;
  dismissed_by: string | null;
}

export interface BulkActionResult {
  article_id: number;
  success: boolean;
  status: ArticleStatus | null;
  reason: string | null;
}

export interface DashboardSummary {
  in_review: number;
  scheduled_this_week: number;
  published_this_week: number;
  open_drafts: number;
  status_breakdown: { status: ArticleStatus; count: number }[];
  section_breakdown: { section: string; count: number }[];
  published_by_week: { week_start: string; count: number }[];
}
