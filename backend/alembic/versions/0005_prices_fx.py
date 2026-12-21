"""Prices and rates: fetched_at on price_points, fx_rates, job_runs (S405-T2).

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-20
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from app.models.types import GUID

# revision identifiers, used by Alembic.
revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("price_points") as batch:
        batch.add_column(
            sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=True)
        )
    op.create_table(
        "fx_rates",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("as_of", sa.Date(), nullable=False),
        sa.Column("base", sa.String(3), nullable=False),
        sa.Column("quote", sa.String(3), nullable=False),
        sa.Column("rate", sa.Numeric(28, 10), nullable=False),
        sa.Column("source", sa.String(100), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("as_of", "base", "quote", name="uq_fx_rates_as_of_pair"),
    )
    op.create_table(
        "job_runs",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("job", sa.String(50), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("slot", sa.String(20), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("outcome", sa.String(20), nullable=False),
        sa.Column("counts", sa.JSON(), nullable=False),
        sa.UniqueConstraint("job", "day", "slot", name="uq_job_runs_job_day_slot"),
    )


def downgrade() -> None:
    """Drops the two new tables and the column: stored rates and run records are lost, prices stay."""
    op.drop_table("job_runs")
    op.drop_table("fx_rates")
    with op.batch_alter_table("price_points") as batch:
        batch.drop_column("fetched_at")
