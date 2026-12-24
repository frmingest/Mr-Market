"""A worth row may hold a reason in place of a range (S503-T3, plan "Data").

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-23
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_AMOUNTS = ("low", "middle", "high")
_MONEY = sa.Numeric(28, 10)
_CHECK = "ck_worth_ranges_range_or_reason"
_RANGE_OR_REASON = (
    "(low IS NOT NULL AND middle IS NOT NULL AND high IS NOT NULL"
    " AND currency IS NOT NULL AND reason IS NULL)"
    " OR (low IS NULL AND middle IS NULL AND high IS NULL"
    " AND currency IS NULL AND reason IS NOT NULL)"
)


def upgrade() -> None:
    with op.batch_alter_table("worth_ranges") as table:
        for name in _AMOUNTS:
            table.alter_column(name, existing_type=_MONEY, nullable=True)
        table.alter_column("currency", existing_type=sa.String(3), nullable=True)
        table.add_column(sa.Column("reason", sa.String(200), nullable=True))
        table.add_column(sa.Column("year_end", sa.Date(), nullable=True))
        table.add_column(sa.Column("split_factor", _MONEY, nullable=True))
        table.create_check_constraint(_CHECK, _RANGE_OR_REASON)


def downgrade() -> None:
    """Deletes the rows that hold only a reason: the older shape has no place for them."""
    op.execute(sa.text("DELETE FROM worth_ranges WHERE reason IS NOT NULL"))
    with op.batch_alter_table("worth_ranges") as table:
        table.drop_constraint(_CHECK, type_="check")
        for name in ("split_factor", "year_end", "reason"):
            table.drop_column(name)
        table.alter_column("currency", existing_type=sa.String(3), nullable=False)
        for name in _AMOUNTS:
            table.alter_column(name, existing_type=_MONEY, nullable=False)
