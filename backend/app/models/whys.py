"""The owner's whys (S104-T1, plan "Data"): private text, one dated row per pin.

Rows are inserted and never updated: the newest `written_at` per company is the current why (S104-AC5). The
wall is a copy of the world answer's wall fact of that moment, with the rule version that made it. No price,
mood, size, worth or quantity (S104-AC4). `__repr__` names the row only, never its words (S104-AC7).
"""

from __future__ import annotations

import uuid
from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID
from app.records.why_text import MAX_LINE

WHY_TABLES: tuple[str, ...] = ("whys",)


class Why(Base):
    __tablename__ = "whys"
    __table_args__ = (Index("ix_whys_company_written", "company_id", "written_at"),)

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("companies.id"), nullable=False
    )
    why: Mapped[str] = mapped_column(String(MAX_LINE), nullable=False)
    wrong_if: Mapped[str] = mapped_column(String(MAX_LINE), nullable=False)
    written_on: Mapped[date] = mapped_column(Date, nullable=False)  # the Oslo day
    written_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    wall_value: Mapped[str] = mapped_column(String(30), nullable=False)
    # A known wall has a source and a date; an unsurveyed or not-applicable one has a reason only.
    wall_reason: Mapped[str | None] = mapped_column(Text)
    wall_source: Mapped[str | None] = mapped_column(String(100))
    wall_as_of: Mapped[date | None] = mapped_column(Date)
    world_rules: Mapped[str] = mapped_column(String(40), nullable=False)

    def __repr__(self) -> str:
        return f"<Why {self.id}>"
