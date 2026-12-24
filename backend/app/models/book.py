"""The Book of Wisdom's pages (S108-T1, plan "Data" and decision 6): which page opened, and on which Oslo day.

The page is the primary key, so a page opens once ever; a repeat finds the row and leaves it. No count, no answer.
"""

from __future__ import annotations

from datetime import date

from sqlalchemy import Date, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base

BOOK_TABLES: tuple[str, ...] = ("book_pages",)


class BookPage(Base):
    __tablename__ = "book_pages"

    page: Mapped[str] = mapped_column(String(20), primary_key=True)
    opened_on: Mapped[date] = mapped_column(Date, nullable=False)  # the Oslo day
