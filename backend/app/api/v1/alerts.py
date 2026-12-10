from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import CurrentUser, get_current_user, require_editor
from app.db.session import get_db
from app.models.editorial import Article, ArticleStatus, PublishAlert
from app.schemas.editorial import PublishAlertOut
from app.services.workflow import article_visibility_filter

router = APIRouter(prefix="/alerts", tags=["alerts"])


async def sync_overdue_alerts(
    db: AsyncSession, user: CurrentUser
) -> None:
    statement = select(Article).where(
        Article.status == ArticleStatus.SCHEDULED.value,
        Article.scheduled_for < datetime.now(timezone.utc),
        article_visibility_filter(user),
    )
    result = await db.execute(statement)
    overdue_articles = result.scalars().all()
    if not overdue_articles:
        return

    article_ids = [article.id for article in overdue_articles]
    existing_result = await db.execute(
        select(PublishAlert.article_id, PublishAlert.scheduled_for_snapshot).where(
            PublishAlert.article_id.in_(article_ids)
        )
    )
    existing = set(existing_result.all())
    values = [
        {
            "article_id": article.id,
            "scheduled_for_snapshot": article.scheduled_for,
        }
        for article in overdue_articles
        if article.scheduled_for is not None
        and (article.id, article.scheduled_for) not in existing
    ]
    if not values:
        return

    statement = insert(PublishAlert).values(values).on_conflict_do_nothing(
        index_elements=[
            PublishAlert.article_id,
            PublishAlert.scheduled_for_snapshot,
        ],
        index_where=PublishAlert.dismissed_at.is_(None),
    )
    await db.execute(statement)
    await db.commit()


@router.get("", response_model=list[PublishAlertOut])
async def list_open_alerts(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await sync_overdue_alerts(db, user)
    statement = (
        select(PublishAlert)
        .join(Article, Article.id == PublishAlert.article_id)
        .where(
            PublishAlert.dismissed_at.is_(None),
            Article.status == ArticleStatus.SCHEDULED.value,
            Article.scheduled_for == PublishAlert.scheduled_for_snapshot,
            article_visibility_filter(user),
        )
        .order_by(PublishAlert.created_at.desc())
    )
    result = await db.execute(statement)
    return result.scalars().all()


@router.post(
    "/{alert_id}/dismiss",
    response_model=PublishAlertOut,
    status_code=status.HTTP_200_OK,
)
async def dismiss_alert(
    alert_id: int,
    user: CurrentUser = Depends(require_editor),
    db: AsyncSession = Depends(get_db),
):
    alert = await db.get(PublishAlert, alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail="Alert not found.")
    if alert.dismissed_at is not None:
        return alert

    article = await db.get(Article, alert.article_id)
    if (
        article is None
        or article.status != ArticleStatus.SCHEDULED.value
        or article.scheduled_for != alert.scheduled_for_snapshot
    ):
        raise HTTPException(status_code=400, detail="Alert is no longer active.")

    alert.dismissed_at = datetime.now(timezone.utc)
    alert.dismissed_by = user.email
    await db.commit()
    await db.refresh(alert)
    return alert
