import csv
from io import StringIO

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import CurrentUser, get_current_user, require_editor
from app.db.session import get_db
from app.models.editorial import Article, ArticleStatus, Section
from app.schemas.editorial import (
    BulkActionItemOut,
    BulkActionOut,
    BulkActionRequest,
)
from app.services.workflow import article_visibility_filter, transition_article_status

router = APIRouter(tags=["bulk actions", "calendar"])


@router.post("/articles/bulk", response_model=BulkActionOut)
async def bulk_article_action(
    payload: BulkActionRequest,
    user: CurrentUser = Depends(require_editor),
    db: AsyncSession = Depends(get_db),
):
    if payload.action == "schedule" and payload.scheduled_for is None:
        raise HTTPException(
            status_code=400,
            detail="scheduled_for is required for the schedule action.",
        )

    results: list[BulkActionItemOut] = []
    for article_id in payload.article_ids:
        article = await db.get(Article, article_id)
        if article is None:
            results.append(
                BulkActionItemOut(
                    article_id=article_id,
                    success=False,
                    reason="Article not found.",
                )
            )
            continue

        if payload.action == "unpublish" and article.status not in (
            ArticleStatus.SCHEDULED.value,
            ArticleStatus.PUBLISHED.value,
        ):
            results.append(
                BulkActionItemOut(
                    article_id=article_id,
                    success=False,
                    reason="Only scheduled or published articles can be unpublished.",
                )
            )
            continue

        try:
            target_status = (
                "scheduled" if payload.action == "schedule" else "approved"
            )
            await transition_article_status(
                db,
                article,
                user,
                target_status=target_status,
                scheduled_for=payload.scheduled_for,
            )
            await db.commit()
        except HTTPException as exc:
            await db.rollback()
            results.append(
                BulkActionItemOut(
                    article_id=article_id,
                    success=False,
                    reason=str(exc.detail),
                )
            )
        else:
            results.append(
                BulkActionItemOut(
                    article_id=article_id,
                    success=True,
                    status=article.status,
                )
            )

    succeeded = sum(result.success for result in results)
    return BulkActionOut(
        total=len(results),
        succeeded=succeeded,
        failed=len(results) - succeeded,
        results=results,
    )


@router.get("/calendar/export.csv")
async def export_calendar(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    statement = (
        select(Article, Section.name)
        .join(Section, Section.id == Article.section_id)
        .where(Article.status.in_(("scheduled", "published")))
    )
    statement = statement.where(article_visibility_filter(user)).order_by(
        Article.scheduled_for.asc().nulls_last(),
        Article.published_at.desc().nulls_last(),
    )
    result = await db.execute(statement)

    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(
        ("title", "section", "author", "status", "publish/scheduled time")
    )
    for article, section_name in result.all():
        publish_time = (
            article.scheduled_for
            if article.status == "scheduled"
            else article.published_at
        )
        writer.writerow(
            (
                article.title,
                section_name,
                article.author_email,
                article.status,
                publish_time.isoformat() if publish_time else "",
            )
        )

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="calendar.csv"'},
    )
