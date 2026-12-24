"""Stored facts the world is built from (S401-T4, plan "Data").

Seven tables. Money and quantities are `Numeric`, read back as `Decimal`, never float. A column that may be
unknown is nullable: the gatherer turns NULL into fog, never into 0. No account number and no cost basis
are stored (docs/compliance/data-map.md). No real rows are written outside tests.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID

# The AC5 watcher (tests/integration/world_town.py) fails a write that names one of these.
WORLD_TABLES: tuple[str, ...] = (
    "companies",
    "accounts",
    "position_snapshots",
    "positions",
    "price_points",
    "financial_facts",
    "worth_ranges",
)

# 28 digits, 10 after the point: exact for any share count or price a statement holds.
_MONEY = Numeric(28, 10)


def _id() -> Mapped[uuid.UUID]:
    return mapped_column(GUID(), primary_key=True, default=uuid.uuid4)


def _company_fk() -> Mapped[uuid.UUID]:
    return mapped_column(GUID(), ForeignKey("companies.id"), nullable=False)


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[uuid.UUID] = _id()
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    ticker: Mapped[str] = mapped_column(String(20), nullable=False)
    exchange: Mapped[str | None] = mapped_column(String(20))
    sector: Mapped[str | None] = mapped_column(String(100))  # NULL: sector not stored
    instrument_type: Mapped[str | None] = mapped_column(
        String(30)
    )  # NULL: unknown, never "stock"
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    isin: Mapped[str | None] = mapped_column(String(12))  # NULL: file had none
    price_symbol: Mapped[str | None] = mapped_column(String(30))  # NULL: unknown market


class Account(Base):
    __tablename__ = "accounts"

    id: Mapped[uuid.UUID] = _id()
    name: Mapped[str] = mapped_column(
        String(100), nullable=False
    )  # a label, never an account number
    cash: Mapped[Decimal | None] = mapped_column(_MONEY)  # NULL: cash not stored
    currency: Mapped[str | None] = mapped_column(
        String(3)
    )  # NULL: cash currency unknown


class PositionSnapshot(Base):
    __tablename__ = "position_snapshots"
    __table_args__ = (
        UniqueConstraint(
            "account_id", "taken_at", name="uq_position_snapshots_account_taken"
        ),
    )

    id: Mapped[uuid.UUID] = _id()
    account_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("accounts.id"), nullable=False
    )
    taken_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    file_hash: Mapped[str] = mapped_column(
        String(64), nullable=False
    )  # the hash, never the file


class Position(Base):
    __tablename__ = "positions"

    id: Mapped[uuid.UUID] = _id()
    snapshot_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("position_snapshots.id"), nullable=False
    )
    company_id: Mapped[uuid.UUID] = _company_fk()
    quantity: Mapped[Decimal] = mapped_column(_MONEY, nullable=False)


class PricePoint(Base):
    __tablename__ = "price_points"
    __table_args__ = (
        UniqueConstraint("company_id", "as_of", name="uq_price_points_company_as_of"),
    )

    id: Mapped[uuid.UUID] = _id()
    company_id: Mapped[uuid.UUID] = _company_fk()
    as_of: Mapped[date] = mapped_column(Date, nullable=False)
    value: Mapped[Decimal] = mapped_column(_MONEY, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    source: Mapped[str] = mapped_column(String(100), nullable=False)
    # When the source was asked (S405). NULL on rows that came before it.
    fetched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class FinancialFact(Base):
    """One statement line. `kind` is net_debt, ebitda, interest_cover, equity, total_assets or
    no_interest_paid (value 1 means true). NULL value: the line is unknown. NULL currency: a ratio."""

    __tablename__ = "financial_facts"
    __table_args__ = (
        UniqueConstraint(
            "company_id", "kind", "as_of", name="uq_financial_facts_company_kind_as_of"
        ),
    )

    id: Mapped[uuid.UUID] = _id()
    company_id: Mapped[uuid.UUID] = _company_fk()
    kind: Mapped[str] = mapped_column(String(30), nullable=False)
    as_of: Mapped[date] = mapped_column(Date, nullable=False)
    value: Mapped[Decimal | None] = mapped_column(_MONEY)
    currency: Mapped[str | None] = mapped_column(String(3))
    source: Mapped[str] = mapped_column(String(100), nullable=False)


class WorthRange(Base):
    """One company on one run day: a range, or the reason for none (S503)."""

    __tablename__ = "worth_ranges"
    __table_args__ = (
        UniqueConstraint("company_id", "as_of", name="uq_worth_ranges_company_as_of"),
        CheckConstraint(
            "(low IS NOT NULL AND middle IS NOT NULL AND high IS NOT NULL"
            " AND currency IS NOT NULL AND reason IS NULL)"
            " OR (low IS NULL AND middle IS NULL AND high IS NULL"
            " AND currency IS NULL AND reason IS NOT NULL)",
            name="ck_worth_ranges_range_or_reason",
        ),
    )

    id: Mapped[uuid.UUID] = _id()
    company_id: Mapped[uuid.UUID] = _company_fk()
    as_of: Mapped[date] = mapped_column(Date, nullable=False)
    low: Mapped[Decimal | None] = mapped_column(_MONEY)
    middle: Mapped[Decimal | None] = mapped_column(_MONEY)
    high: Mapped[Decimal | None] = mapped_column(_MONEY)
    currency: Mapped[str | None] = mapped_column(String(3))
    reason: Mapped[str | None] = mapped_column(String(200))
    year_end: Mapped[date | None] = mapped_column(Date)  # the newest filed year
    split_factor: Mapped[Decimal | None] = mapped_column(
        _MONEY
    )  # what later splits multiplied the share count by
    source: Mapped[str] = mapped_column(String(100), nullable=False)
    rule_version: Mapped[str] = mapped_column(String(30), nullable=False)
