"""The library's two answers, shape v1 (S110-T1, plan "API contracts").

A figure is a decimal string or null with its reason, never both and never a made-up 0 (constitution rule 2).
"""

from __future__ import annotations

from datetime import date
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, model_validator

from app.records.library import Line, State


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class PlaceV1(_Model):
    id: str
    name: str
    state: State
    year: int | None  # the newest year read; None unless the state is read
    too_old: bool
    newer_refused: bool


class LibraryV1(_Model):
    companies: list[PlaceV1]


class FigureV1(_Model):
    line: Line
    value: str | None
    reason: Literal["not_found"] | None

    @model_validator(mode="after")
    def _known_or_said(self) -> Self:
        if (self.value is None) == (self.reason is None):
            raise ValueError("a figure has a value or a reason")
        return self


class YearV1(_Model):
    year_end: date
    currency: str | None  # None: no money line was found for this year
    source: str  # the announcement it was read from
    figures: list[FigureV1]


class LibraryBookV1(_Model):
    id: str
    name: str
    newer_refused: bool
    published_on: date  # the newest read report's day, in Oslo
    link: str | None  # None: the stored address is not Newsweb's own
    years: list[YearV1]
