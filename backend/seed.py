import asyncio

from sqlalchemy import select

from app.db.session import AsyncSessionLocal
from app.models.editorial import Alert, Article, ArticleStatus, Section


async def seed() -> None:
    async with AsyncSessionLocal() as session:
        existing_sections = await session.execute(select(Section))
        if existing_sections.scalars().first():
            print("Database already seeded. Skipping.")
            return

        news = Section(name="News", slug="news", description="Breaking and daily coverage")
        opinion = Section(name="Opinion", slug="opinion", description="Editorials and columns")
        culture = Section(name="Culture", slug="culture", description="Arts, books, and reviews")
        session.add_all([news, opinion, culture])
        await session.flush()

        articles = [
            Article(
                title="City Council Approves Transit Expansion Plan",
                slug="city-council-approves-transit-expansion",
                body="Draft coverage of Tuesday's budget vote.",
                status=ArticleStatus.IN_REVIEW.value,
                author_email="reporter@editorial.local",
                section_id=news.id,
            ),
            Article(
                title="Why Local Newsrooms Need Modern Tooling",
                slug="why-local-newsrooms-need-modern-tooling",
                body="Op-ed submission awaiting copy edit.",
                status=ArticleStatus.DRAFT.value,
                author_email="columnist@editorial.local",
                section_id=opinion.id,
            ),
        ]
        session.add_all(articles)

        alerts = [
            Alert(
                message="2 articles are approaching the 6:00 PM print deadline.",
                severity="warning",
                is_resolved=False,
            ),
            Alert(
                message="Style guide updated for Q4 election coverage.",
                severity="info",
                is_resolved=False,
            ),
        ]
        session.add_all(alerts)

        await session.commit()
        print("Seed completed successfully.")


if __name__ == "__main__":
    asyncio.run(seed())