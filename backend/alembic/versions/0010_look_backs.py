"""The owner's look backs (S108-T2).

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-23
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from app.models.types import GUID

# revision identifiers, used by Alembic.
revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "look_backs",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("why_id", GUID(), sa.ForeignKey("whys.id"), nullable=False),
        sa.Column("seal", sa.String(10), nullable=False),
        sa.Column("choice", sa.String(10), nullable=False),
        sa.Column("answered_on", sa.Date(), nullable=False),
        sa.Column("rule_version", sa.String(40), nullable=False),
        sa.UniqueConstraint("why_id", "seal", name="uq_look_backs_why_seal"),
    )


def downgrade() -> None:
    """Drops the owner's answers. They cannot be made again: take a backup first."""
    op.drop_table("look_backs")
