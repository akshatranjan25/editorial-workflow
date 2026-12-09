import type { ArticleStatus } from "@/lib/editorial-types";

const LABELS: Record<ArticleStatus, string> = {
  draft: "Draft",
  in_review: "In Review",
  needs_revision: "Needs Revision",
  approved: "Approved",
  scheduled: "Scheduled",
  published: "Published",
};

export function StatusBadge({ status }: { status: ArticleStatus }) {
  return (
    <span className={`status-badge status-${status}`}>
      {LABELS[status]}
    </span>
  );
}
