"""The Genie's wishes and readings (S408-T4, plan "Data"): one row for each request, kept until deleted.

A row holds the facts that were sent (public report figures), the lines that passed and fixed codes. No name,
no quantity, no words of the owner's. The database itself refuses a second waiting wish for one company.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Final, Literal, get_args

from sqlalchemy import (
    JSON,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID

GENIE_TABLES: tuple[str, ...] = ("genie_readings",)

State = Literal["asked", "running", "ready", "failed"]
# Why a wish failed (S408-AC10, AC13). "restored": it was waiting in a copy that was brought back.
Reason = Literal["timeout", "ollama_failed", "cut_short", "bad_shape", "restored"]
STATES: Final[tuple[State, ...]] = get_args(State)
REASONS: Final[tuple[Reason, ...]] = get_args(Reason)
WAITING: Final[tuple[State, ...]] = ("asked", "running")


def _listed(values: tuple[str, ...]) -> str:
    return "(" + ", ".join(f"'{v}'" for v in values) + ")"


_WAITING_SQL = f"state IN {_listed(WAITING)}"


class GenieReading(Base):
    __tablename__ = "genie_readings"
    __table_args__ = (
        CheckConstraint(f"state IN {_listed(STATES)}", name="ck_genie_readings_state"),
        CheckConstraint(
            f"(state = 'failed' AND reason IS NOT NULL AND reason IN {_listed(REASONS)})"
            " OR (state <> 'failed' AND reason IS NULL)",
            name="ck_genie_readings_reason",
        ),
        Index(
            "uq_genie_readings_waiting",
            "company_id",
            unique=True,
            sqlite_where=text(_WAITING_SQL),
            postgresql_where=text(_WAITING_SQL),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("companies.id"), nullable=False
    )
    asked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    state: Mapped[str] = mapped_column(String(10), nullable=False)
    reason: Mapped[str | None] = mapped_column(String(20))
    facts_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    facts: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON(none_as_null=True), nullable=False
    )
    lines: Mapped[dict[str, Any] | None] = mapped_column(JSON(none_as_null=True))
    left_out: Mapped[int | None] = mapped_column(Integer)  # NULL: no answer yet
    model: Mapped[str | None] = mapped_column(String(80))
    prompt_version: Mapped[str] = mapped_column(String(40), nullable=False)
    lines_version: Mapped[str] = mapped_column(String(40), nullable=False)

    def __repr__(self) -> str:
        return f"<GenieReading {self.id}>"  # never a fact or a line
