from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql.elements import ColumnElement

from app.core.security import CurrentUser
from app.models.editorial import (
    Article,
    ArticleRevision,
    ArticleStatus,
    ArticleTimelineEvent,
    RevisionStatus,
    Section,
    SectionAssignment,
    TimelineEventType,
)


def log_event(
    session: AsyncSession,
    *,
    article_id: int,
    event_type: TimelineEventType,
    user: CurrentUser,
    old_status: str | None = None,
    new_status: str | None = None,
    comment: str | None = None,
) -> None:
    session.add(
        ArticleTimelineEvent(
            article_id=article_id,
            event_type=event_type.value,
            old_status=old_status,
            new_status=new_status,
            comment=comment,
            actor_id=user.id,
            actor_email=user.email,
            actor_role=user.role,
        )
    )


def article_visibility_filter(user: CurrentUser) -> ColumnElement[bool]:
    if user.role == "editor":
        return true()

    assigned_sections = select(SectionAssignment.section_id).where(
        SectionAssignment.writer_id == user.id
    )
    return or_(
        Article.author_id == user.id,
        Article.section_id.in_(assigned_sections),
    )


async def assert_writer_assigned(
    session: AsyncSession, section_id: int, user: CurrentUser
) -> Section:
    section = await session.get(Section, section_id)
    if not section:
        raise HTTPException(status_code=404, detail="Section not found.")
    if section.is_archived:
        raise HTTPException(
            status_code=400, detail="Cannot create articles in an archived section."
        )
    if user.role == "editor":
        return section
    if user.role != "writer":
        raise HTTPException(
            status_code=403,
            detail="Only assigned writers can create articles in a section.",
        )

    res = await session.execute(
        select(SectionAssignment).where(
            SectionAssignment.section_id == section_id,
            SectionAssignment.writer_id == user.id,
        )
    )
    if not res.scalar_one_or_none():
        raise HTTPException(
            status_code=403,
            detail="You are not assigned to this section.",
        )
    return section


async def assert_article_visible(
    session: AsyncSession, article: Article, user: CurrentUser
) -> None:
    if user.role == "editor" or article.author_id == user.id:
        return

    res = await session.execute(
        select(SectionAssignment).where(
            SectionAssignment.section_id == article.section_id,
            SectionAssignment.writer_id == user.id,
        )
    )
    if not res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Article not found.")


def assert_author_or_editor(article: Article, user: CurrentUser) -> None:
    if user.role == "editor":
        return
    if article.author_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="Only the article's author or an editor can perform this action.",
        )


async def apply_article_edit(
    session: AsyncSession,
    article: Article,
    user: CurrentUser,
    *,
    title: str | None,
    body: str | None,
) -> Article:
    assert_author_or_editor(article, user)

    if article.status == ArticleStatus.PUBLISHED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Published articles cannot be edited directly. Create a draft revision via POST /articles/{id}/revisions.",
        )

    changed = False
    if title is not None and title != article.title:
        article.title = title
        changed = True
    if body is not None and body != article.body:
        article.body = body
        changed = True

    if not changed:
        return article

    old_status = article.status
    if article.status in (
        ArticleStatus.APPROVED.value,
        ArticleStatus.SCHEDULED.value,
    ):
        article.status = ArticleStatus.IN_REVIEW.value
        article.scheduled_for = None
        log_event(
            session,
            article_id=article.id,
            event_type=TimelineEventType.STATUS_CHANGED,
            user=user,
            old_status=old_status,
            new_status=ArticleStatus.IN_REVIEW.value,
            comment="Content edited while approved/scheduled; status reset to in_review.",
        )

    return article


async def transition_article_status(
    session: AsyncSession,
    article: Article,
    user: CurrentUser,
    *,
    target_status: str,
    scheduled_for: datetime | None = None,
    comment: str | None = None,
) -> Article:
    current = article.status
    now = datetime.now(timezone.utc)

    # 1. draft/needs_revision -> in_review (author or editor)
    if target_status == ArticleStatus.IN_REVIEW.value:
        if current not in (
            ArticleStatus.DRAFT.value,
            ArticleStatus.NEEDS_REVISION.value,
        ):
            raise HTTPException(
                status_code=400,
                detail=f"Cannot submit for review from '{current}'. Article must be in 'draft' or 'needs_revision'.",
            )
        assert_author_or_editor(article, user)
        article.status = ArticleStatus.IN_REVIEW.value

    # 2. in_review -> needs_revision (editor only)
    elif (
        target_status == ArticleStatus.NEEDS_REVISION.value
        and current == ArticleStatus.IN_REVIEW.value
    ):
        if user.role != "editor":
            raise HTTPException(
                status_code=403, detail="Only editors can request article changes."
            )
        article.status = ArticleStatus.NEEDS_REVISION.value

    # 3. in_review -> approved (editor only, non-author)
    elif target_status == ArticleStatus.APPROVED.value and current == ArticleStatus.IN_REVIEW.value:
        if user.role != "editor":
            raise HTTPException(
                status_code=403, detail="Only editors can approve articles."
            )
        if article.author_id == user.id:
            raise HTTPException(
                status_code=403,
                detail="Self-approval is not allowed. Another editor must approve this article.",
            )
        article.status = ArticleStatus.APPROVED.value

    # 3. scheduled / published -> approved (unpublish, editor only)
    elif target_status == ArticleStatus.APPROVED.value and current in (
        ArticleStatus.SCHEDULED.value,
        ArticleStatus.PUBLISHED.value,
    ):
        if user.role != "editor":
            raise HTTPException(
                status_code=403, detail="Only editors can unpublish articles."
            )
        article.status = ArticleStatus.APPROVED.value
        article.scheduled_for = None
        article.published_at = None

    # 4. approved -> scheduled (editor only, future timestamp required)
    elif target_status == ArticleStatus.SCHEDULED.value:
        if current != ArticleStatus.APPROVED.value:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot schedule from '{current}'. Article must be 'approved' first.",
            )
        if user.role != "editor":
            raise HTTPException(
                status_code=403, detail="Only editors can schedule articles."
            )
        if scheduled_for is None:
            raise HTTPException(
                status_code=400,
                detail="scheduled_for timestamp is required when scheduling an article.",
            )
        sched_utc = (
            scheduled_for.replace(tzinfo=timezone.utc)
            if scheduled_for.tzinfo is None
            else scheduled_for.astimezone(timezone.utc)
        )
        if sched_utc <= now:
            raise HTTPException(
                status_code=400,
                detail="scheduled_for must be strictly in the future.",
            )
        article.status = ArticleStatus.SCHEDULED.value
        article.scheduled_for = sched_utc

    # 5. approved -> published (editor only, stamps published_at + initial v1 revision)
    elif target_status == ArticleStatus.PUBLISHED.value:
        if current not in (
            ArticleStatus.APPROVED.value,
            ArticleStatus.SCHEDULED.value,
        ):
            raise HTTPException(
                status_code=400,
                detail=f"Cannot publish from '{current}'. Article must be 'approved' or 'scheduled'.",
            )
        if user.role != "editor":
            raise HTTPException(
                status_code=403, detail="Only editors can publish articles."
            )
        if (
            current == ArticleStatus.SCHEDULED.value
            and article.scheduled_for is not None
            and article.scheduled_for > now
        ):
            raise HTTPException(
                status_code=400,
                detail="A scheduled article cannot be published before its scheduled time.",
            )
        article.status = ArticleStatus.PUBLISHED.value
        article.published_at = now
        article.scheduled_for = None

        # Ensure an initial published revision exists if none yet
        if not article.current_revision_id:
            rev = ArticleRevision(
                article_id=article.id,
                revision_number=1,
                title=article.title,
                body=article.body,
                status=RevisionStatus.PUBLISHED.value,
                created_by=user.email,
                published_at=now,
            )
            session.add(rev)
            await session.flush()
            article.current_revision_id = rev.id

    else:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status transition from '{current}' to '{target_status}'.",
        )

    log_event(
        session,
        article_id=article.id,
        event_type=TimelineEventType.STATUS_CHANGED,
        user=user,
        old_status=current,
        new_status=article.status,
        comment=comment or f"Transitioned from {current} to {article.status}.",
    )
    return article


async def create_draft_revision(
    session: AsyncSession,
    article: Article,
    user: CurrentUser,
    *,
    title: str | None,
    body: str | None,
) -> ArticleRevision:
    assert_author_or_editor(article, user)
    if article.status != ArticleStatus.PUBLISHED.value:
        raise HTTPException(
            status_code=400,
            detail="Draft revisions can only be opened once an article is published.",
        )

    res = await session.execute(
        select(func.coalesce(func.max(ArticleRevision.revision_number), 0)).where(
            ArticleRevision.article_id == article.id
        )
    )
    next_num = int(res.scalar_one()) + 1

    rev = ArticleRevision(
        article_id=article.id,
        revision_number=next_num,
        title=title if title is not None else article.title,
        body=body if body is not None else article.body,
        status=RevisionStatus.DRAFT.value,
        created_by=user.email,
    )
    session.add(rev)
    await session.flush()

    log_event(
        session,
        article_id=article.id,
        event_type=TimelineEventType.REVISION_OPENED,
        user=user,
        old_status=article.status,
        new_status=article.status,
        comment=f"Opened draft revision #{next_num}.",
    )
    return rev


async def transition_revision(
    session: AsyncSession,
    article: Article,
    revision: ArticleRevision,
    user: CurrentUser,
    *,
    target_status: str,
    scheduled_for: datetime | None = None,
    comment: str | None = None,
) -> ArticleRevision:
    if revision.article_id != article.id:
        raise HTTPException(status_code=404, detail="Revision not found for article.")

    current = revision.status
    now = datetime.now(timezone.utc)
    if target_status == RevisionStatus.IN_REVIEW.value:
        if current not in (
            RevisionStatus.DRAFT.value,
            RevisionStatus.NEEDS_REVISION.value,
        ):
            raise HTTPException(
                status_code=400,
                detail=f"Cannot submit revision from '{current}'. It must be a draft or need changes.",
            )
        assert_author_or_editor(article, user)
        revision.status = RevisionStatus.IN_REVIEW.value
    elif target_status == RevisionStatus.NEEDS_REVISION.value:
        if current != RevisionStatus.IN_REVIEW.value:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot request revision changes from '{current}'.",
            )
        if user.role != "editor":
            raise HTTPException(
                status_code=403, detail="Only editors can request revision changes."
            )
        revision.status = RevisionStatus.NEEDS_REVISION.value
    elif target_status == RevisionStatus.APPROVED.value:
        if current != RevisionStatus.IN_REVIEW.value:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot approve revision from '{current}'. It must be in review.",
            )
        if user.role != "editor":
            raise HTTPException(
                status_code=403, detail="Only editors can approve revisions."
            )
        if article.author_id == user.id:
            raise HTTPException(
                status_code=403,
                detail="Self-approval is not allowed. Another editor must approve this revision.",
            )
        revision.status = RevisionStatus.APPROVED.value
    elif target_status == RevisionStatus.SCHEDULED.value:
        if current != RevisionStatus.APPROVED.value:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot schedule revision from '{current}'. It must be approved first.",
            )
        if user.role != "editor":
            raise HTTPException(
                status_code=403, detail="Only editors can schedule revisions."
            )
        if scheduled_for is None:
            raise HTTPException(
                status_code=400,
                detail="scheduled_for timestamp is required when scheduling a revision.",
            )
        revision_time = (
            scheduled_for.replace(tzinfo=timezone.utc)
            if scheduled_for.tzinfo is None
            else scheduled_for.astimezone(timezone.utc)
        )
        if revision_time <= now:
            raise HTTPException(
                status_code=400,
                detail="scheduled_for must be strictly in the future.",
            )
        revision.status = RevisionStatus.SCHEDULED.value
        revision.scheduled_for = revision_time
    elif target_status == RevisionStatus.PUBLISHED.value:
        if current not in (
            RevisionStatus.APPROVED.value,
            RevisionStatus.SCHEDULED.value,
        ):
            raise HTTPException(
                status_code=400,
                detail=f"Cannot publish revision from '{current}'. It must be approved or scheduled.",
            )
        if user.role != "editor":
            raise HTTPException(
                status_code=403, detail="Only editors can publish revisions."
            )
        if article.status != ArticleStatus.PUBLISHED.value:
            raise HTTPException(
                status_code=400,
                detail="A revision can only replace content while its article is published.",
            )
        if (
            current == RevisionStatus.SCHEDULED.value
            and revision.scheduled_for is not None
            and revision.scheduled_for > now
        ):
            raise HTTPException(
                status_code=400,
                detail="A scheduled revision cannot be published before its scheduled time.",
            )

        prior_res = await session.execute(
            select(ArticleRevision).where(
                ArticleRevision.article_id == article.id,
                ArticleRevision.status == RevisionStatus.PUBLISHED.value,
            )
        )
        for prior in prior_res.scalars().all():
            previous_status = prior.status
            prior.status = RevisionStatus.SUPERSEDED.value
            log_event(
                session,
                article_id=article.id,
                event_type=TimelineEventType.REVISION_STATUS_CHANGED,
                user=user,
                old_status=previous_status,
                new_status=prior.status,
                comment=(
                    f"Revision #{prior.revision_number} was superseded by "
                    f"revision #{revision.revision_number}."
                ),
            )

        revision.status = RevisionStatus.PUBLISHED.value
        revision.published_at = now
        article.title = revision.title
        article.body = revision.body
        article.current_revision_id = revision.id
        article.published_at = now
        article.scheduled_for = None
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid revision transition from '{current}' to '{target_status}'.",
        )

    log_event(
        session,
        article_id=article.id,
        event_type=TimelineEventType.REVISION_STATUS_CHANGED,
        user=user,
        old_status=current,
        new_status=revision.status,
        comment=comment
        or f"Revision #{revision.revision_number} transitioned from {current} to {revision.status}.",
    )
    if revision.status == RevisionStatus.PUBLISHED.value:
        log_event(
            session,
            article_id=article.id,
            event_type=TimelineEventType.REVISION_PUBLISHED,
            user=user,
            old_status=current,
            new_status=revision.status,
            comment=f"Published revision #{revision.revision_number}.",
        )
    return revision