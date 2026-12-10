import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

from fastapi import HTTPException

from app.core.security import CurrentUser
from app.models.editorial import ArticleStatus
from app.services.workflow import transition_article_status, transition_revision


class WorkflowTransitionTests(unittest.IsolatedAsyncioTestCase):
    async def test_scheduled_article_can_publish_when_due(self) -> None:
        user = CurrentUser(id="editor-1", email="editor@example.test", role="editor")
        article = SimpleNamespace(
            id=1,
            status=ArticleStatus.SCHEDULED.value,
            scheduled_for=datetime.now(timezone.utc) - timedelta(minutes=1),
            published_at=None,
            current_revision_id=1,
            author_id="writer-1",
        )
        db = Mock()
        db.add = Mock()

        await transition_article_status(
            db, article, user, target_status=ArticleStatus.PUBLISHED.value
        )

        self.assertEqual(article.status, ArticleStatus.PUBLISHED.value)
        self.assertIsNotNone(article.published_at)
        self.assertIsNone(article.scheduled_for)

    async def test_scheduled_article_cannot_publish_early(self) -> None:
        user = CurrentUser(id="editor-1", email="editor@example.test", role="editor")
        article = SimpleNamespace(
            id=1,
            status=ArticleStatus.SCHEDULED.value,
            scheduled_for=datetime.now(timezone.utc) + timedelta(days=1),
            published_at=None,
            current_revision_id=1,
            author_id="writer-1",
        )

        with self.assertRaises(HTTPException) as raised:
            await transition_article_status(
                Mock(), article, user, target_status=ArticleStatus.PUBLISHED.value
            )

        self.assertIn("before its scheduled time", raised.exception.detail)

    async def test_revision_author_cannot_approve_own_revision(self) -> None:
        author = CurrentUser(id="editor-1", email="editor@example.test", role="editor")
        article = SimpleNamespace(id=1, author_id=author.id, status="published")
        revision = SimpleNamespace(
            id=2,
            article_id=1,
            revision_number=2,
            status="in_review",
        )
        db = Mock()
        db.add = Mock()

        with self.assertRaises(HTTPException) as raised:
            await transition_revision(
                db,
                article,
                revision,
                author,
                target_status="approved",
            )

        self.assertEqual(raised.exception.status_code, 403)
        self.assertIn("Self-approval is not allowed", raised.exception.detail)

    async def test_revision_cannot_publish_before_approval(self) -> None:
        editor = CurrentUser(id="editor-1", email="editor@example.test", role="editor")
        article = SimpleNamespace(id=1, author_id="writer-1", status="published")
        revision = SimpleNamespace(
            id=2,
            article_id=1,
            revision_number=2,
            status="draft",
        )

        with self.assertRaises(HTTPException) as raised:
            await transition_revision(
                Mock(),
                article,
                revision,
                editor,
                target_status="published",
            )

        self.assertIn("must be approved or scheduled", raised.exception.detail)

    async def test_publishing_approved_revision_replaces_live_content(self) -> None:
        editor = CurrentUser(id="editor-1", email="editor@example.test", role="editor")
        article = SimpleNamespace(
            id=1,
            author_id="writer-1",
            status="published",
            title="Old title",
            body="Old body",
            current_revision_id=1,
            published_at=None,
            scheduled_for=None,
        )
        revision = SimpleNamespace(
            id=2,
            article_id=1,
            revision_number=2,
            status="approved",
            title="New title",
            body="New body",
            published_at=None,
            scheduled_for=None,
        )
        prior_revision = SimpleNamespace(status="published", revision_number=1)
        prior_revisions = Mock()
        prior_revisions.scalars.return_value.all.return_value = [prior_revision]
        db = Mock()
        db.execute = AsyncMock(return_value=prior_revisions)
        db.add = Mock()

        await transition_revision(
            db, article, revision, editor, target_status="published"
        )

        self.assertEqual(article.title, "New title")
        self.assertEqual(article.body, "New body")
        self.assertEqual(article.current_revision_id, revision.id)
        self.assertEqual(revision.status, "published")
        self.assertEqual(prior_revision.status, "superseded")
        self.assertEqual(db.add.call_count, 3)


if __name__ == "__main__":
    unittest.main()
