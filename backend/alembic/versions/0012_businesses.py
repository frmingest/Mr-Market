"""Each company's business, looked up and picked (S323-T1).

Revision ID: 0012_businesses
Revises: 0011
Create Date: 2026-12-27
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from app.models.types import GUID

# revision identifiers, used by Alembic.
revision: str = "0012_businesses"
down_revision: str | None = "0011"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "businesses",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("company_id", GUID(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("looked_up", sa.String(30)),
        sa.Column("source", sa.String(40)),
        sa.Column("looked_up_on", sa.Date()),
        sa.Column("picked", sa.String(30)),
        sa.Column("picked_on", sa.Date()),
        sa.UniqueConstraint("company_id", name="uq_businesses_company"),
        sa.CheckConstraint(
            "(looked_up IS NULL AND source IS NULL AND looked_up_on IS NULL) OR "
            "(looked_up IS NOT NULL AND source IS NOT NULL AND looked_up_on IS NOT NULL)",
            name="ck_businesses_lookup",
        ),
        sa.CheckConstraint(
            "(picked IS NULL) = (picked_on IS NULL)", name="ck_businesses_pick"
        ),
    )


def downgrade() -> None:
    """Drops the owner's picks. They cannot be made again: save a copy first."""
    op.drop_table("businesses")
