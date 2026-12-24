"""Store and read the Book's pages (S108-T1, plan decision 6). Insert only: nothing here updates or deletes.

The caller owns the transaction: `open_page` flushes, never commits. Nothing here logs.
"""

from __future__ import annotations

from datetime import date
from typing import Literal, get_args

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.book import BookPage

PageKey = Literal["moods", "look_back"]
PAGES: tuple[PageKey, ...] = get_args(PageKey)  # in the Book's order


def opened_days(session: Session) -> dict[PageKey, date | None]:
    """Every page the Book has, in order, with the day it opened or None while closed."""
    rows = {row.page: row.opened_on for row in session.scalars(select(BookPage))}
    return {page: rows.get(page) for page in PAGES}


def open_page(session: Session, page: PageKey, today: date) -> tuple[date, bool]:
    """Open a page: (the day it opened, True only when this call opened it). An open page keeps its first day.

    If another device opens it between the look and the insert, the flush raises IntegrityError; the caller rolls
    back its whole transaction and runs it again, and then finds the row.
    """
    row = session.get(BookPage, page)
    if row is not None:
        return row.opened_on, False
    session.add(BookPage(page=page, opened_on=today))
    session.flush()
    return today, True
