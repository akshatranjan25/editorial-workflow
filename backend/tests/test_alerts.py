import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, Mock

from sqlalchemy.dialects import postgresql

from app.api.v1.alerts import sync_overdue_alerts
from app.core.security import CurrentUser
from app.models.editorial import PublishAlert


class OverdueAlertSyncTests(unittest.IsolatedAsyncioTestCase):
    async def test_sync_uses_conflict_safe_insert_for_open_schedule(self) -> None:
        user = CurrentUser(id="writer-1", email="writer@example.test", role="writer")
        article = Mock(
            id=10,
            scheduled_for=datetime.now(timezone.utc) - timedelta(minutes=1),
        )
        overdue_result = Mock()
        overdue_result.scalars.return_value.all.return_value = [article]
        existing_result = Mock()
        existing_result.all.return_value = []
        db = Mock()
        db.execute = AsyncMock(side_effect=[overdue_result, existing_result, Mock()])
        db.commit = AsyncMock()

        await sync_overdue_alerts(db, user)

        self.assertEqual(db.execute.await_count, 3)
        statement = db.execute.await_args_list[2].args[0]
        compiled = str(statement.compile(dialect=postgresql.dialect()))
        self.assertIn("ON CONFLICT (article_id, scheduled_for_snapshot)", compiled)
        self.assertIn("WHERE dismissed_at IS NULL DO NOTHING", compiled)
        self.assertEqual(db.commit.await_count, 1)

    async def test_dismissed_schedule_is_not_recreated(self) -> None:
        user = CurrentUser(id="writer-1", email="writer@example.test", role="writer")
        scheduled_for = datetime.now(timezone.utc) - timedelta(minutes=1)
        article = Mock(id=10, scheduled_for=scheduled_for)
        overdue_result = Mock()
        overdue_result.scalars.return_value.all.return_value = [article]
        existing_result = Mock()
        existing_result.all.return_value = [(10, scheduled_for)]
        db = Mock()
        db.execute = AsyncMock(side_effect=[overdue_result, existing_result])
        db.commit = AsyncMock()

        await sync_overdue_alerts(db, user)

        self.assertEqual(db.execute.await_count, 2)
        db.commit.assert_not_awaited()

    def test_open_alerts_have_a_partial_unique_index(self) -> None:
        index = next(
            item
            for item in PublishAlert.__table__.indexes
            if item.name == "uq_publish_alerts_open_article_schedule"
        )

        self.assertTrue(index.unique)
        self.assertEqual(
            str(index.dialect_options["postgresql"]["where"]),
            "dismissed_at IS NULL",
        )
