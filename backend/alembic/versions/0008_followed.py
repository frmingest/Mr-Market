"""Companies the owner follows in the marketplace: followed (S109-T1).

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-23
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from app.models.types import GUID

# revision identifiers, used by Alembic.
revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "followed",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("company_id", GUID(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("followed_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("company_id", name="uq_followed_company"),
    )


def downgrade() -> None:
    """Drops the table: which companies he follows is lost. The companies and their prices stay."""
    op.drop_table("followed")
