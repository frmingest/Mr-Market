"""Holdings import: ISIN and price symbol on companies; unknown type and currency allowed (S404-T1).

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-20
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("companies") as batch:
        batch.add_column(sa.Column("isin", sa.String(12), nullable=True))
        batch.add_column(sa.Column("price_symbol", sa.String(30), nullable=True))
        batch.alter_column(
            "instrument_type", existing_type=sa.String(30), nullable=True
        )
    with op.batch_alter_table("accounts") as batch:
        batch.alter_column("currency", existing_type=sa.String(3), nullable=True)


def downgrade() -> None:
    """Refuses while a NULL exists: turning unknown into a made-up value would break rule 2."""
    bind = op.get_bind()
    for table, column in (("companies", "instrument_type"), ("accounts", "currency")):
        found = bind.execute(
            sa.text(f"SELECT COUNT(*) FROM {table} WHERE {column} IS NULL")  # noqa: S608
        ).scalar()
        if found:
            raise RuntimeError(
                f"cannot downgrade 0004: {found} row(s) in {table} have a NULL {column}"
            )
    with op.batch_alter_table("accounts") as batch:
        batch.alter_column("currency", existing_type=sa.String(3), nullable=False)
    with op.batch_alter_table("companies") as batch:
        batch.alter_column(
            "instrument_type", existing_type=sa.String(30), nullable=False
        )
        batch.drop_column("price_symbol")
        batch.drop_column("isin")
