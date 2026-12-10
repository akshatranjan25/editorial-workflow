"""Prevent duplicate open alerts for one scheduled publication."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b37ae9f1c842"
down_revision: Union[str, Sequence[str], None] = "719c52d901af"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        "uq_publish_alerts_open_article_schedule",
        "publish_alerts",
        ["article_id", "scheduled_for_snapshot"],
        unique=True,
        postgresql_where=sa.text("dismissed_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_index(
        "uq_publish_alerts_open_article_schedule",
        table_name="publish_alerts",
    )
