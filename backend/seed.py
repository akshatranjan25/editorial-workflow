import asyncio
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select

from app.core.config import settings
from app.db.session import AsyncSessionLocal
from app.models.editorial import (
    Article,
    ArticleRevision,
    ArticleStatus,
    ArticleTimelineEvent,
    PublishAlert,
    RevisionStatus,
    Section,
    SectionAssignment,
    TimelineEventType,
)

EDITOR_EMAIL = "editor@editorial.local"
WRITER_EMAIL = "writer@editorial.local"


def demo_user_ids() -> tuple[str, str]:
    editor_id = settings.DEMO_EDITOR_USER_ID
    writer_id = settings.DEMO_WRITER_USER_ID
    if not editor_id or not writer_id:
        raise RuntimeError(
            "Set DEMO_EDITOR_USER_ID and DEMO_WRITER_USER_ID to the matching "
            "Supabase Auth user UUIDs before running seed.py."
        )
    try:
        return str(UUID(editor_id)), str(UUID(writer_id))
    except ValueError as exc:
        raise RuntimeError(
            "DEMO_EDITOR_USER_ID and DEMO_WRITER_USER_ID must be Supabase Auth UUIDs."
        ) from exc


async def seed() -> None:
    editor_id, writer_id = demo_user_ids()
    now = datetime.now(timezone.utc)

    async with AsyncSessionLocal() as session:
        # 1. Sections (Active + Archived)
        sections_data = [
            {
                "name": "News",
                "slug": "news",
                "description": "Breaking and daily coverage",
                "owning_editor_id": editor_id,
                "is_archived": False,
            },
            {
                "name": "Opinion",
                "slug": "opinion",
                "description": "Editorials and columns",
                "owning_editor_id": editor_id,
                "is_archived": False,
            },
            {
                "name": "Legacy Print Archive",
                "slug": "legacy-print-archive",
                "description": "Historical print editions (archived section)",
                "owning_editor_id": editor_id,
                "is_archived": True,
            },
        ]

        sections_by_slug: dict[str, Section] = {}
        for item in sections_data:
            res = await session.execute(
                select(Section).where(Section.slug == item["slug"])
            )
            section = res.scalar_one_or_none()
            if not section:
                section = Section(**item)
                session.add(section)
                await session.flush()
            else:
                section.owning_editor_id = editor_id
            sections_by_slug[item["slug"]] = section

        # 2. Writer Section Assignments (M:N join)
        for slug in ("news", "opinion"):
            section = sections_by_slug[slug]
            res = await session.execute(
                select(SectionAssignment).where(
                    SectionAssignment.section_id == section.id,
                    SectionAssignment.writer_email == WRITER_EMAIL,
                )
            )
            assignment = res.scalar_one_or_none()
            if not assignment:
                session.add(
                    SectionAssignment(
                        section_id=section.id,
                        writer_id=writer_id,
                        writer_email=WRITER_EMAIL,
                    )
                )
            else:
                assignment.writer_id = writer_id

        # 3. Articles across all 6 lifecycle states
        articles_spec = [
            {
                "title": "Why Local Newsrooms Need Modern Tooling",
                "body": "Op-ed outline awaiting initial completion.",
                "section_id": sections_by_slug["opinion"].id,
                "status": ArticleStatus.DRAFT.value,
                "scheduled_for": None,
                "published_at": None,
            },
            {
                "title": "City Council Approves Transit Expansion Plan",
                "body": "Draft coverage of Tuesday's budget vote submitted for review.",
                "section_id": sections_by_slug["news"].id,
                "status": ArticleStatus.IN_REVIEW.value,
                "scheduled_for": None,
                "published_at": None,
            },
            {
                "title": "Hospital Network Expands Weekend Clinic Hours",
                "body": "Copy desk requested updated clinic locations and a source link for the revised schedule.",
                "section_id": sections_by_slug["news"].id,
                "status": ArticleStatus.NEEDS_REVISION.value,
                "scheduled_for": None,
                "published_at": None,
            },
            {
                "title": "Regional Water Infrastructure Audit Passes Final Review",
                "body": "Copy-edited and approved by editorial desk.",
                "section_id": sections_by_slug["news"].id,
                "status": ArticleStatus.APPROVED.value,
                "scheduled_for": None,
                "published_at": None,
            },
            {
                "title": "Q4 Municipal Budget Breakdown (Overdue Release)",
                "body": "Scheduled release whose target publication window has already passed.",
                "section_id": sections_by_slug["news"].id,
                "status": ArticleStatus.SCHEDULED.value,
                "scheduled_for": now - timedelta(hours=3),
                "published_at": None,
            },
            {
                "title": "Modern Editorial Workflows: From Pitch to Production",
                "body": "Live v2 edition with updated newsroom benchmarks.",
                "section_id": sections_by_slug["opinion"].id,
                "status": ArticleStatus.PUBLISHED.value,
                "scheduled_for": None,
                "published_at": now - timedelta(days=2),
            },
        ]

        created_articles: dict[str, Article] = {}
        for spec in articles_spec:
            res = await session.execute(
                select(Article).where(Article.title == spec["title"])
            )
            article = res.scalar_one_or_none()
            if not article:
                article = Article(
                    section_id=spec["section_id"],
                    title=spec["title"],
                    body=spec["body"],
                    author_id=writer_id,
                    author_email=WRITER_EMAIL,
                    status=spec["status"],
                    scheduled_for=spec["scheduled_for"],
                    published_at=spec["published_at"],
                )
                session.add(article)
                await session.flush()

                session.add(
                    ArticleTimelineEvent(
                        article_id=article.id,
                        event_type=TimelineEventType.CREATED.value,
                        old_status=None,
                        new_status=ArticleStatus.DRAFT.value,
                        comment="Initial draft created.",
                        actor_id=writer_id,
                        actor_email=WRITER_EMAIL,
                        actor_role="writer",
                    )
                )

                if spec["status"] != ArticleStatus.DRAFT.value:
                    session.add(
                        ArticleTimelineEvent(
                            article_id=article.id,
                            event_type=TimelineEventType.STATUS_CHANGED.value,
                            old_status=ArticleStatus.DRAFT.value,
                            new_status=spec["status"],
                            comment=(
                                "Please add current clinic locations and link "
                                "the source schedule before resubmitting."
                                if spec["status"] == ArticleStatus.NEEDS_REVISION.value
                                else f"Transitioned to {spec['status']}."
                            ),
                            actor_id=editor_id,
                            actor_email=EDITOR_EMAIL,
                            actor_role="editor",
                        )
                    )
            else:
                article.author_id = writer_id
                article.author_email = WRITER_EMAIL

            created_articles[spec["status"]] = article

        # 4. Revisions on the Published Article (v1 superseded, v2 published, v3 draft)
        pub_article = created_articles[ArticleStatus.PUBLISHED.value]
        rev_check = await session.execute(
            select(ArticleRevision).where(ArticleRevision.article_id == pub_article.id)
        )
        if not rev_check.scalars().first():
            rev1 = ArticleRevision(
                article_id=pub_article.id,
                revision_number=1,
                title="Modern Editorial Workflows (v1)",
                body="Original published v1 text.",
                status=RevisionStatus.SUPERSEDED.value,
                created_by=WRITER_EMAIL,
                published_at=now - timedelta(days=5),
            )
            rev2 = ArticleRevision(
                article_id=pub_article.id,
                revision_number=2,
                title=pub_article.title,
                body=pub_article.body,
                status=RevisionStatus.PUBLISHED.value,
                created_by=EDITOR_EMAIL,
                published_at=now - timedelta(days=2),
            )
            rev3 = ArticleRevision(
                article_id=pub_article.id,
                revision_number=3,
                title="Modern Editorial Workflows: 2027 Update (WIP)",
                body="In-progress v3 working draft.",
                status=RevisionStatus.DRAFT.value,
                created_by=WRITER_EMAIL,
                published_at=None,
            )
            session.add_all([rev1, rev2, rev3])
            await session.flush()

            pub_article.current_revision_id = rev2.id

            session.add(
                ArticleTimelineEvent(
                    article_id=pub_article.id,
                    event_type=TimelineEventType.REVISION_PUBLISHED.value,
                    old_status=ArticleStatus.PUBLISHED.value,
                    new_status=ArticleStatus.PUBLISHED.value,
                    comment="Published revision #2.",
                    actor_id=editor_id,
                    actor_email=EDITOR_EMAIL,
                    actor_role="editor",
                )
            )

        # 5. Overdue PublishAlert for the Scheduled Article
        sched_article = created_articles[ArticleStatus.SCHEDULED.value]
        alert_check = await session.execute(
            select(PublishAlert).where(PublishAlert.article_id == sched_article.id)
        )
        if not alert_check.scalars().first() and sched_article.scheduled_for:
            session.add(
                PublishAlert(
                    article_id=sched_article.id,
                    scheduled_for_snapshot=sched_article.scheduled_for,
                    dismissed_at=None,
                    dismissed_by=None,
                )
            )

        await session.commit()
    print("Seed completed successfully.")


if __name__ == "__main__":
    asyncio.run(seed())
