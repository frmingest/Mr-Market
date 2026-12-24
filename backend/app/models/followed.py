"""The companies the owner follows in the marketplace (S109-T1, plan "Data"): one row per company, no quantity.

A follow points at a `companies` row and never enters the town, which is built from positions (S109-AC8).
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID

FOLLOW_TABLES: tuple[str, ...] = ("followed",)


class Followed(Base):
    __tablename__ = "followed"
    __table_args__ = (UniqueConstraint("company_id", name="uq_followed_company"),)

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("companies.id"), nullable=False
    )
    followed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
