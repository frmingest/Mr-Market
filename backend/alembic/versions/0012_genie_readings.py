"""The Genie's wishes and readings (S408-T4).

Revision ID: 0012
Revises: 0011
Create Date: 2026-12-27
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from app.models.types import GUID

# revision identifiers, used by Alembic.
revision: str = "0012"
down_revision: str | None = "0011"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_STATE = "state IN ('asked', 'running', 'ready', 'failed')"
_REASON = (
    "(state = 'failed' AND reason IS NOT NULL AND reason IN"
    " ('timeout', 'ollama_failed', 'cut_short', 'bad_shape', 'restored'))"
    " OR (state <> 'failed' AND reason IS NULL)"
)
_WAITING = "state IN ('asked', 'running')"


def upgrade() -> None:
    op.create_table(
        "genie_readings",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("company_id", GUID(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("asked_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("state", sa.String(10), nullable=False),
        sa.Column("reason", sa.String(20), nullable=True),
        sa.Column("facts_hash", sa.String(64), nullable=False),
        sa.Column("facts", sa.JSON(), nullable=False),
        sa.Column("lines", sa.JSON(), nullable=True),
        sa.Column("left_out", sa.Integer(), nullable=True),
        sa.Column("model", sa.String(80), nullable=True),
        sa.Column("prompt_version", sa.String(40), nullable=False),
        sa.Column("lines_version", sa.String(40), nullable=False),
        sa.CheckConstraint(_STATE, name="ck_genie_readings_state"),
        sa.CheckConstraint(_REASON, name="ck_genie_readings_reason"),
    )
    # At most one waiting wish a company, whatever the code does.
    op.create_index(
        "uq_genie_readings_waiting",
        "genie_readings",
        ["company_id"],
        unique=True,
        sqlite_where=sa.text(_WAITING),
        postgresql_where=sa.text(_WAITING),
    )


def downgrade() -> None:
    """Drops the readings. Each can be asked again."""
    op.drop_table("genie_readings")
