from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import CurrentUser, get_current_user
from app.db.session import get_db
from app.models.editorial import (
    Article,
    ArticleRevision,
    ArticleStatus,
    ArticleTimelineEvent,
    TimelineEventType,
)
from app.schemas.editorial import (
    ArticleCreate,
    ArticleDetailOut,
    ArticleOut,
    ArticlePageOut,
    ArticleUpdate,
    CommentCreate,
    RevisionCreate,
    RevisionOut,
    RevisionTransitionRequest,
    RevisionUpdate,
    TimelineEventOut,
    TransitionRequest,
)
from app.services.workflow import (
    apply_article_edit,
    article_visibility_filter,
    assert_article_visible,
    assert_author_or_editor,
    assert_writer_assigned,
    create_draft_revision,
    log_event,
    transition_article_status,
    transition_revision,
)

router = APIRouter(prefix="/articles", tags=["articles"])



async def _get_article_or_404(db: AsyncSession, article_id: int) -> Article:
    article = await db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found.")
    return article


@router.get("", response_model=ArticlePageOut)
async def list_articles(
    q: str | None = Query(default=None, max_length=255),
    status_filter: str | None = Query(default=None, alias="status"),
    section_id: int | None = Query(default=None),
    author_email: str | None = Query(default=None),
    sort_by: str = Query(default="updated_at", pattern="^(updated_at|status|published_at)$"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Article).where(article_visibility_filter(user))
    if q and q.strip():
        search = f"%{q.strip()}%"
        stmt = stmt.where(
            Article.title.ilike(search) | Article.body.ilike(search)
        )
    if status_filter:
        stmt = stmt.where(Article.status == status_filter)
    if section_id is not None:
        stmt = stmt.where(Article.section_id == section_id)
    if author_email:
        stmt = stmt.where(Article.author_email == author_email)

    total = await db.scalar(
        select(func.count()).select_from(stmt.order_by(None).subquery())
    )
    sort_column = {
        "updated_at": Article.updated_at,
        "status": Article.status,
        "published_at": Article.published_at,
    }[sort_by]
    ordering = sort_column.asc() if sort_dir == "asc" else sort_column.desc()
    result = await db.execute(
        stmt.order_by(ordering).offset((page - 1) * page_size).limit(page_size)
    )
    return ArticlePageOut(
        items=result.scalars().all(),
        total=total or 0,
        page=page,
        page_size=page_size,
    )


@router.get("/{article_id}", response_model=ArticleDetailOut)
async def get_article_detail(
    article_id: int,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    article = await _get_article_or_404(db, article_id)
    await assert_article_visible(db, article, user)

    rev_res = await db.execute(
        select(ArticleRevision)
        .where(ArticleRevision.article_id == article.id)
        .order_by(ArticleRevision.revision_number.desc())
    )
    time_res = await db.execute(
        select(ArticleTimelineEvent)
        .where(ArticleTimelineEvent.article_id == article.id)
        .order_by(ArticleTimelineEvent.created_at.asc())
    )

    return ArticleDetailOut(
        **ArticleOut.model_validate(article).model_dump(),
        revisions=rev_res.scalars().all(),
        timeline=time_res.scalars().all(),
    )


@router.post("", response_model=ArticleOut, status_code=status.HTTP_201_CREATED)
async def create_article(
    payload: ArticleCreate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await assert_writer_assigned(db, payload.section_id, user)

    article = Article(
        section_id=payload.section_id,
        title=payload.title,
        body=payload.body,
        author_id=user.id,
        author_email=user.email,
        status=ArticleStatus.DRAFT.value,
    )
    db.add(article)
    await db.flush()

    log_event(
        db,
        article_id=article.id,
        event_type=TimelineEventType.CREATED,
        user=user,
        old_status=None,
        new_status=ArticleStatus.DRAFT.value,
        comment="Created draft article.",
    )
    await db.commit()
    await db.refresh(article)
    return article


@router.patch("/{article_id}", response_model=ArticleOut)
async def edit_article(
    article_id: int,
    payload: ArticleUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    article = await _get_article_or_404(db, article_id)
    await apply_article_edit(
        db, article, user, title=payload.title, body=payload.body
    )
    await db.commit()
    await db.refresh(article)
    return article


@router.post("/{article_id}/transition", response_model=ArticleOut)
async def transition_article(
    article_id: int,
    payload: TransitionRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    article = await _get_article_or_404(db, article_id)
    await transition_article_status(
        db,
        article,
        user,
        target_status=payload.target_status,
        scheduled_for=payload.scheduled_for,
        comment=payload.comment,
    )
    await db.commit()
    await db.refresh(article)
    return article


@router.post("/{article_id}/approve-publish", response_model=ArticleOut)
async def approve_and_publish_article(
    article_id: int,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    article = await _get_article_or_404(db, article_id)
    await transition_article_status(
        db, article, user, target_status=ArticleStatus.APPROVED.value
    )
    await transition_article_status(
        db, article, user, target_status=ArticleStatus.PUBLISHED.value
    )
    await db.commit()
    await db.refresh(article)
    return article


@router.post(
    "/{article_id}/comments",
    response_model=TimelineEventOut,
    status_code=status.HTTP_201_CREATED,
)
async def add_comment(
    article_id: int,
    payload: CommentCreate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    article = await _get_article_or_404(db, article_id)
    await assert_article_visible(db, article, user)
    event = ArticleTimelineEvent(
        article_id=article.id,
        event_type=TimelineEventType.COMMENT_ADDED.value,
        old_status=article.status,
        new_status=article.status,
        comment=payload.comment,
        actor_id=user.id,
        actor_email=user.email,
        actor_role=user.role,
    )
    db.add(event)
    await db.commit()
    await db.refresh(event)
    return event


@router.post(
    "/{article_id}/revisions",
    response_model=RevisionOut,
    status_code=status.HTTP_201_CREATED,
)
async def open_revision(
    article_id: int,
    payload: RevisionCreate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    article = await _get_article_or_404(db, article_id)
    rev = await create_draft_revision(
        db, article, user, title=payload.title, body=payload.body
    )
    await db.commit()
    await db.refresh(rev)
    return rev


@router.patch("/{article_id}/revisions/{revision_id}", response_model=RevisionOut)
async def edit_draft_revision(
    article_id: int,
    revision_id: int,
    payload: RevisionUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    article = await _get_article_or_404(db, article_id)
    assert_author_or_editor(article, user)

    rev = await db.get(ArticleRevision, revision_id)
    if not rev or rev.article_id != article.id:
        raise HTTPException(status_code=404, detail="Revision not found.")
    if rev.status not in ("draft", "needs_revision"):
        raise HTTPException(
            status_code=400,
            detail="Only draft revisions or revisions needing changes can be edited.",
        )

    if payload.title is not None:
        rev.title = payload.title
    if payload.body is not None:
        rev.body = payload.body

    log_event(
        db,
        article_id=article.id,
        event_type=TimelineEventType.REVISION_UPDATED,
        user=user,
        old_status=article.status,
        new_status=article.status,
        comment=f"Updated revision #{rev.revision_number}.",
    )
    await db.commit()
    await db.refresh(rev)
    return rev


@router.post(
    "/{article_id}/revisions/{revision_id}/transition",
    response_model=RevisionOut,
)
async def transition_article_revision(
    article_id: int,
    revision_id: int,
    payload: RevisionTransitionRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    article = await _get_article_or_404(db, article_id)
    revision = await db.get(ArticleRevision, revision_id)
    if not revision or revision.article_id != article.id:
        raise HTTPException(status_code=404, detail="Revision not found.")

    await transition_revision(
        db,
        article,
        revision,
        user,
        target_status=payload.target_status,
        scheduled_for=payload.scheduled_for,
        comment=payload.comment,
    )
    await db.commit()
    await db.refresh(revision)
    return revision


@router.post(
    "/{article_id}/revisions/{revision_id}/publish",
    response_model=RevisionOut,
)
async def promote_revision(
    article_id: int,
    revision_id: int,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    article = await _get_article_or_404(db, article_id)
    rev = await db.get(ArticleRevision, revision_id)
    if not rev or rev.article_id != article.id:
        raise HTTPException(status_code=404, detail="Revision not found.")

    await transition_revision(
        db,
        article,
        rev,
        user,
        target_status="published",
    )
    await db.commit()
    await db.refresh(rev)
    return rev
