"""Add scheduling to article revisions."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "719c52d901af"
down_revision: Union[str, Sequence[str], None] = "63b3aa83cbf6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "article_revisions",
        sa.Column("scheduled_for", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("article_revisions", "scheduled_for")
