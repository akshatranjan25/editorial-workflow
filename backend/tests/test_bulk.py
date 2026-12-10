import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

from app.api.v1.bulk import bulk_article_action
from app.core.security import CurrentUser
from app.schemas.editorial import BulkActionRequest


class BulkUnpublishTests(unittest.IsolatedAsyncioTestCase):
    async def test_unpublish_rejects_articles_outside_publish_queue(self) -> None:
        user = CurrentUser(id="editor-1", email="editor@example.test", role="editor")

        for article_status in ("draft", "in_review", "approved"):
            with self.subTest(status=article_status):
                db = Mock()
                db.get = AsyncMock(
                    return_value=SimpleNamespace(id=1, status=article_status)
                )
                db.commit = AsyncMock()
                payload = BulkActionRequest(article_ids=[1], action="unpublish")

                result = await bulk_article_action(payload, user, db)

                self.assertEqual(result.failed, 1)
                self.assertFalse(result.results[0].success)
                self.assertIn("Only scheduled or published", result.results[0].reason)
                db.commit.assert_not_awaited()

    async def test_unpublish_accepts_scheduled_articles(self) -> None:
        user = CurrentUser(id="editor-1", email="editor@example.test", role="editor")
        article = SimpleNamespace(
            id=1,
            status="scheduled",
            scheduled_for=None,
            published_at=None,
            author_id="writer-1",
        )
        db = Mock()
        db.get = AsyncMock(return_value=article)
        db.add = Mock()
        db.commit = AsyncMock()
        payload = BulkActionRequest(article_ids=[1], action="unpublish")

        result = await bulk_article_action(payload, user, db)

        self.assertEqual(result.succeeded, 1)
        self.assertTrue(result.results[0].success)
        self.assertEqual(result.results[0].status, "approved")
        db.commit.assert_awaited_once()


if __name__ == "__main__":
    unittest.main()
