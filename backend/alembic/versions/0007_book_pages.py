"""The Book of Wisdom's pages (S108-T1).

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-23
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0007"
down_revision: str | None = "0006"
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
