from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# --- Sections & Assignments ---
class SectionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    slug: str = Field(min_length=1, max_length=100)
    description: str | None = None


class SectionUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    slug: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = None


class SectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    description: str | None
    owning_editor_id: str
    is_archived: bool
    created_at: datetime
    updated_at: datetime


class AssignmentCreate(BaseModel):
    writer_id: str = Field(min_length=1)
    writer_email: str = Field(min_length=3)


class AssignmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    section_id: int
    writer_id: str
    writer_email: str
    created_at: datetime


# --- Articles, Revisions, Timeline & Alerts ---
class ArticleCreate(BaseModel):
    section_id: int
    title: str = Field(min_length=1, max_length=255)
    body: str = Field(default="")


class ArticleUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    body: str | None = None


class TransitionRequest(BaseModel):
    target_status: Literal[
        "in_review", "needs_revision", "approved", "scheduled", "published"
    ]
    scheduled_for: datetime | None = None
    comment: str | None = None


class CommentCreate(BaseModel):
    comment: str = Field(min_length=1, max_length=2000)


class RevisionCreate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    body: str | None = None


class RevisionUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    body: str | None = None


class RevisionTransitionRequest(BaseModel):
    target_status: Literal[
        "in_review", "needs_revision", "approved", "scheduled", "published"
    ]
    scheduled_for: datetime | None = None
    comment: str | None = None


class RevisionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    article_id: int
    revision_number: int
    title: str
    body: str
    status: str
    created_by: str
    created_at: datetime
    published_at: datetime | None
    scheduled_for: datetime | None


class TimelineEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    article_id: int
    event_type: str
    old_status: str | None
    new_status: str | None
    comment: str | None
    actor_id: str
    actor_email: str
    actor_role: str
    created_at: datetime


class ArticleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    section_id: int
    title: str
    body: str
    author_id: str
    author_email: str
    status: str
    current_revision_id: int | None
    scheduled_for: datetime | None
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ArticleDetailOut(ArticleOut):
    revisions: list[RevisionOut] = Field(default_factory=list)
    timeline: list[TimelineEventOut] = Field(default_factory=list)


class ArticlePageOut(BaseModel):
    items: list[ArticleOut]
    total: int
    page: int
    page_size: int


class BulkActionRequest(BaseModel):
    article_ids: list[int] = Field(min_length=1, max_length=100)
    action: Literal["schedule", "unpublish"]
    scheduled_for: datetime | None = None


class BulkActionItemOut(BaseModel):
    article_id: int
    success: bool
    status: str | None = None
    reason: str | None = None


class BulkActionOut(BaseModel):
    total: int
    succeeded: int
    failed: int
    results: list[BulkActionItemOut]


class DashboardStatusCount(BaseModel):
    status: str
    count: int


class DashboardSectionCount(BaseModel):
    section: str
    count: int


class DashboardWeekCount(BaseModel):
    week_start: str
    count: int


class DashboardSummaryOut(BaseModel):
    in_review: int
    scheduled_this_week: int
    published_this_week: int
    open_drafts: int
    status_breakdown: list[DashboardStatusCount]
    section_breakdown: list[DashboardSectionCount]
    published_by_week: list[DashboardWeekCount]


class PublishAlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    article_id: int
    scheduled_for_snapshot: datetime
    created_at: datetime
    dismissed_at: datetime | None
    dismissed_by: str | None
