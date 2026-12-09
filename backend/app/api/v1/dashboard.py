from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import CurrentUser, get_current_user
from app.db.session import get_db
from app.models.editorial import Article, ArticleStatus, Section
from app.schemas.editorial import (
    DashboardSectionCount,
    DashboardStatusCount,
    DashboardSummaryOut,
    DashboardWeekCount,
)
from app.services.workflow import article_visibility_filter

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummaryOut)
async def dashboard_summary(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    week_start = (now - timedelta(days=now.weekday())).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    next_week = week_start + timedelta(days=7)
    chart_start = week_start - timedelta(weeks=7)
    visible = article_visibility_filter(user)

    async def count_articles(*conditions) -> int:
        result = await db.scalar(
            select(func.count(Article.id)).where(visible, *conditions)
        )
        return result or 0

    in_review = await count_articles(Article.status == ArticleStatus.IN_REVIEW.value)
    scheduled_this_week = await count_articles(
        Article.status == ArticleStatus.SCHEDULED.value,
        Article.scheduled_for >= week_start,
        Article.scheduled_for < next_week,
    )
    published_this_week = await count_articles(
        Article.status == ArticleStatus.PUBLISHED.value,
        Article.published_at >= week_start,
        Article.published_at < next_week,
    )
    open_drafts = await count_articles(Article.status == ArticleStatus.DRAFT.value)

    status_result = await db.execute(
        select(Article.status, func.count(Article.id))
        .where(visible)
        .group_by(Article.status)
        .order_by(Article.status)
    )
    status_counts = {
        row_status: count for row_status, count in status_result.all()
    }

    section_result = await db.execute(
        select(Section.name, func.count(Article.id))
        .join(Article, Article.section_id == Section.id)
        .where(visible)
        .group_by(Section.name)
        .order_by(Section.name)
    )

    week = func.date_trunc("week", Article.published_at)
    week_result = await db.execute(
        select(week, func.count(Article.id))
        .where(
            visible,
            Article.status == ArticleStatus.PUBLISHED.value,
            Article.published_at >= chart_start,
            Article.published_at < next_week,
        )
        .group_by(week)
    )
    published_counts = {
        start.date(): count for start, count in week_result.all()
    }

    return DashboardSummaryOut(
        in_review=in_review,
        scheduled_this_week=scheduled_this_week,
        published_this_week=published_this_week,
        open_drafts=open_drafts,
        status_breakdown=[
            DashboardStatusCount(
                status=article_status.value,
                count=status_counts.get(article_status.value, 0),
            )
            for article_status in ArticleStatus
        ],
        section_breakdown=[
            DashboardSectionCount(section=name, count=count)
            for name, count in section_result.all()
        ],
        published_by_week=[
            DashboardWeekCount(
                week_start=(chart_start + timedelta(weeks=offset)).date().isoformat(),
                count=published_counts.get(
                    (chart_start + timedelta(weeks=offset)).date(), 0
                ),
            )
            for offset in range(8)
        ],
    )
