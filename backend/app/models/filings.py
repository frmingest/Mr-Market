"""Yearly reports read, and what each one said (S407-T4, plan "Data").

`filings` holds one row for each report read or refused, by one version of the reading rules. `filing_lines`
is append-only: a newer report never changes what an older one said. Public figures only; no title, no
text and no file is kept.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID

FILING_TABLES: tuple[str, ...] = ("filings", "filing_lines")


class Filing(Base):
    __tablename__ = "filings"
    __table_args__ = (
        UniqueConstraint(
            "company_id",
            "message_id",
            "reader_version",
            name="uq_filings_company_message_reader",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("companies.id"), nullable=False
    )
    message_id: Mapped[str] = mapped_column(String(20), nullable=False)
    url: Mapped[str] = mapped_column(String(200), nullable=False)
    published_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    # NULL: the report was refused
    sha256: Mapped[str | None] = mapped_column(String(64))
    year_end: Mapped[date | None] = mapped_column(Date)
    # NULL: refused, or its own year has no clear balance sheet
    currency: Mapped[str | None] = mapped_column(String(3))
    outcome: Mapped[str] = mapped_column(String(20), nullable=False)
    reader_version: Mapped[str] = mapped_column(String(30), nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class FilingLine(Base):
    __tablename__ = "filing_lines"
    __table_args__ = (
        UniqueConstraint(
            "filing_id", "year_end", "line", name="uq_filing_lines_filing_year_line"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    filing_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("filings.id"), nullable=False
    )
    year_end: Mapped[date] = mapped_column(Date, nullable=False)
    line: Mapped[str] = mapped_column(String(40), nullable=False)
    value: Mapped[Decimal] = mapped_column(Numeric(28, 10), nullable=False)
    currency: Mapped[str | None] = mapped_column(String(3))  # NULL: a count of shares
    decimals: Mapped[int | None] = mapped_column(Integer)  # NULL: exact, or not stated
    how: Mapped[str] = mapped_column(String(20), nullable=False)
