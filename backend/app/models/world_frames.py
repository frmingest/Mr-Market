"""Nightly frames: one row per night (S403-T2, plan decision 1 and "Data").

The row holds the frame day (unique: once a night is a database fact), the shape and rule
versions, when it was built, and the entries as one JSON payload (`sa.JSON`: SQLite in tests,
Postgres live). No price, amount, name or ticker (S403-AC2). Rows are inserted, never updated; only
the owner's full delete and bring back (S905) remove any (S403-AC15); no pruning until a thinning spec (plan decision 8).
"""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import JSON, Date, DateTime, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID

FRAME_TABLES: tuple[str, ...] = ("world_frames",)


class WorldFrame(Base):
    __tablename__ = "world_frames"
    __table_args__ = (UniqueConstraint("day", name="uq_world_frames_day"),)

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    day: Mapped[date] = mapped_column(Date(), nullable=False)
    frame_version: Mapped[str] = mapped_column(String(20), nullable=False)
    world_rules_version: Mapped[str] = mapped_column(String(40), nullable=False)
    mood_version: Mapped[str] = mapped_column(String(40), nullable=False)
    built_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    payload: Mapped[list[dict[str, Any]]] = mapped_column(JSON(), nullable=False)
