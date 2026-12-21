"""Exchange rates and job run records (S405-T2, plan "Data"). Public market data and run counts only:
no holdings, no company names. Rows are inserted once and never updated."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import JSON, Date, DateTime, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID

PRICE_TABLES: tuple[str, ...] = ("fx_rates", "job_runs")


class FxRate(Base):
    """NOK per one unit of `base` (quote is the owner currency), as the source said, on `as_of`."""

    __tablename__ = "fx_rates"
    __table_args__ = (
        UniqueConstraint("as_of", "base", "quote", name="uq_fx_rates_as_of_pair"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    as_of: Mapped[date] = mapped_column(Date, nullable=False)
    base: Mapped[str] = mapped_column(String(3), nullable=False)
    quote: Mapped[str] = mapped_column(String(3), nullable=False)
    rate: Mapped[Decimal] = mapped_column(Numeric(28, 10), nullable=False)
    source: Mapped[str] = mapped_column(String(100), nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class JobRun(Base):
    """One start of a job: the retry memory (plan decision 3). `counts` holds numbers only."""

    __tablename__ = "job_runs"
    __table_args__ = (
        UniqueConstraint("job", "day", "slot", name="uq_job_runs_job_day_slot"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    job: Mapped[str] = mapped_column(String(50), nullable=False)
    day: Mapped[date] = mapped_column(Date, nullable=False)
    slot: Mapped[str] = mapped_column(String(20), nullable=False)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    outcome: Mapped[str] = mapped_column(String(20), nullable=False)
    counts: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
