"""World facts: the seven tables the world state is built from (S401-T4).

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from app.models.types import GUID

# revision identifiers, used by Alembic.
revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

MONEY = sa.Numeric(28, 10)


def _pk() -> sa.Column:
    return sa.Column("id", GUID(), primary_key=True)


def _company() -> sa.Column:
    return sa.Column("company_id", GUID(), sa.ForeignKey("companies.id"), nullable=False)


def upgrade() -> None:
    op.create_table(
        "companies",
        _pk(),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("ticker", sa.String(20), nullable=False),
        sa.Column("exchange", sa.String(20)),
        sa.Column("sector", sa.String(100)),
        sa.Column("instrument_type", sa.String(30), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
    )
    op.create_table(
        "accounts",
        _pk(),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("cash", MONEY),
        sa.Column("currency", sa.String(3), nullable=False),
    )
    op.create_table(
        "position_snapshots",
        _pk(),
        sa.Column("account_id", GUID(), sa.ForeignKey("accounts.id"), nullable=False),
        sa.Column("taken_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("file_hash", sa.String(64), nullable=False),
    )
    op.create_table(
        "positions",
        _pk(),
        sa.Column(
            "snapshot_id", GUID(), sa.ForeignKey("position_snapshots.id"), nullable=False
        ),
        _company(),
        sa.Column("quantity", MONEY, nullable=False),
    )
    op.create_table(
        "price_points",
        _pk(),
        _company(),
        sa.Column("as_of", sa.Date(), nullable=False),
        sa.Column("value", MONEY, nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("source", sa.String(100), nullable=False),
    )
    op.create_index(
        "ix_price_points_company_as_of", "price_points", ["company_id", "as_of"]
    )
    op.create_table(
        "financial_facts",
        _pk(),
        _company(),
        sa.Column("kind", sa.String(30), nullable=False),
        sa.Column("as_of", sa.Date(), nullable=False),
        sa.Column("value", MONEY),
        sa.Column("currency", sa.String(3)),
        sa.Column("source", sa.String(100), nullable=False),
    )
    op.create_index(
        "ix_financial_facts_company_kind",
        "financial_facts",
        ["company_id", "kind", "as_of"],
    )
    op.create_table(
        "worth_ranges",
        _pk(),
        _company(),
        sa.Column("as_of", sa.Date(), nullable=False),
        sa.Column("low", MONEY, nullable=False),
        sa.Column("middle", MONEY, nullable=False),
        sa.Column("high", MONEY, nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("source", sa.String(100), nullable=False),
        sa.Column("rule_version", sa.String(30), nullable=False),
    )
    op.create_index(
        "ix_worth_ranges_company_as_of", "worth_ranges", ["company_id", "as_of"]
    )


def downgrade() -> None:
    op.drop_index("ix_worth_ranges_company_as_of", table_name="worth_ranges")
    op.drop_table("worth_ranges")
    op.drop_index("ix_financial_facts_company_kind", table_name="financial_facts")
    op.drop_table("financial_facts")
    op.drop_index("ix_price_points_company_as_of", table_name="price_points")
    op.drop_table("price_points")
    op.drop_table("positions")
    op.drop_table("position_snapshots")
    op.drop_table("accounts")
    op.drop_table("companies")
