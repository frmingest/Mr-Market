"""Yearly reports read, and what each one said: filings, filing_lines (S407-T4).

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-22
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from app.models.types import GUID

# revision identifiers, used by Alembic.
revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "filings",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("company_id", GUID(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("message_id", sa.String(20), nullable=False),
        sa.Column("url", sa.String(200), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("sha256", sa.String(64), nullable=True),
        sa.Column("year_end", sa.Date(), nullable=True),
        sa.Column("currency", sa.String(3), nullable=True),
        sa.Column("outcome", sa.String(20), nullable=False),
        sa.Column("reader_version", sa.String(30), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint(
            "company_id",
            "message_id",
            "reader_version",
            name="uq_filings_company_message_reader",
        ),
    )
    op.create_table(
        "filing_lines",
        sa.Column("id", GUID(), primary_key=True),
        sa.Column("filing_id", GUID(), sa.ForeignKey("filings.id"), nullable=False),
        sa.Column("year_end", sa.Date(), nullable=False),
        sa.Column("line", sa.String(40), nullable=False),
        sa.Column("value", sa.Numeric(28, 10), nullable=False),
        sa.Column("currency", sa.String(3), nullable=True),
        sa.Column("decimals", sa.Integer(), nullable=True),
        sa.Column("how", sa.String(20), nullable=False),
        sa.UniqueConstraint(
            "filing_id", "year_end", "line", name="uq_filing_lines_filing_year_line"
        ),
    )


def downgrade() -> None:
    """Drops both tables: what the reports said is lost, and can be read again. The wall lines stay."""
    op.drop_table("filing_lines")
    op.drop_table("filings")
