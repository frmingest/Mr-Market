"""The Book of Wisdom (S108, plan "Data" and decisions 4 to 6): which page opened on which Oslo day, and the look backs.

A page is its own primary key, so it opens once ever; a repeat finds the row and leaves it. A look back is one row per
why and seal: a private opinion, never logged, with the rule version that said it was due. No count, no price.
"""

from __future__ import annotations

import uuid
from datetime import date

from sqlalchemy import Date, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID

BOOK_TABLES: tuple[str, ...] = ("book_pages", "look_backs")


class BookPage(Base):
    __tablename__ = "book_pages"

    page: Mapped[str] = mapped_column(String(20), primary_key=True)
    opened_on: Mapped[date] = mapped_column(Date, nullable=False)  # the Oslo day


class LookBack(Base):
    __tablename__ = "look_backs"
    __table_args__ = (
        UniqueConstraint("why_id", "seal", name="uq_look_backs_why_seal"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    why_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("whys.id"), nullable=False
    )
    seal: Mapped[str] = mapped_column(String(10), nullable=False)
    choice: Mapped[str] = mapped_column(String(10), nullable=False)
    answered_on: Mapped[date] = mapped_column(Date, nullable=False)  # the Oslo day
    rule_version: Mapped[str] = mapped_column(String(40), nullable=False)

    def __repr__(self) -> str:
        return f"<LookBack {self.id}>"  # never the choice
