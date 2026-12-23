"""The owner's whys (S104-T1).

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-23
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from app.models.types import GUID

# revision identifiers, used by Alembic.
revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "whys",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("company_id", GUID(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("why", sa.String(280), nullable=False),
        sa.Column("wrong_if", sa.String(280), nullable=False),
        sa.Column("written_on", sa.Date(), nullable=False),
        sa.Column("written_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("wall_value", sa.String(30), nullable=False),
        sa.Column("wall_reason", sa.Text(), nullable=True),
        sa.Column("wall_source", sa.String(100), nullable=True),
        sa.Column("wall_as_of", sa.Date(), nullable=True),
        sa.Column("world_rules", sa.String(40), nullable=False),
    )
    op.create_index("ix_whys_company_written", "whys", ["company_id", "written_at"])


def downgrade() -> None:
    """Drops the owner's own words. They cannot be made again: take a backup first."""
    op.drop_index("ix_whys_company_written", table_name="whys")
    op.drop_table("whys")
