"""World frames: one saved snapshot of every tower, each night (S403-T2).

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-13
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from app.models.types import GUID

# revision identifiers, used by Alembic.
revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "world_frames",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("frame_version", sa.String(20), nullable=False),
        sa.Column("world_rules_version", sa.String(40), nullable=False),
        sa.Column("mood_version", sa.String(40), nullable=False),
        sa.Column("built_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.UniqueConstraint("day", name="uq_world_frames_day"),
    )


def downgrade() -> None:
    op.drop_table("world_frames")
