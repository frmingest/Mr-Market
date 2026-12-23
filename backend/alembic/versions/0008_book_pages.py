"""The Book of Wisdom's pages (S108-T1).

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-23
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "book_pages",
        sa.Column("page", sa.String(20), primary_key=True),
        sa.Column("opened_on", sa.Date(), nullable=False),
    )


def downgrade() -> None:
    """Closes every page. The days cannot be made again: take a backup first."""
    op.drop_table("book_pages")
