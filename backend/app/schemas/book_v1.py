"""The Book's answers, shape v1 (S108-T1, plan "API contracts"). Written new; nothing is copied from Aladdin."""

from __future__ import annotations

from datetime import date

from pydantic import BaseModel, ConfigDict

from app.records.book import PageKey


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class BookPageV1(_Model):
    page: PageKey
    opened_on: date | None  # the Oslo day; null while the page is closed


class BookV1(_Model):
    """Every page, open or closed, in the Book's order."""

    pages: list[BookPageV1]


class PageOpenedV1(_Model):
    opened_on: date
    opened: bool  # true only for the call that opened it, so one cheer shows (S108-AC8)
