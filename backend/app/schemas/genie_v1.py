"""The Genie's three answers to the owner, shape v1 (S408-T6, plan "API contracts"). Codes only, never words.

A company's `state` and `reason`:
    can      may be studied: never asked, or its reading is not current
    cannot   not_read, refused, not_oslo, fund, exchange_unknown (S110's states), or too_old
    current  studied, nothing new since
    asked    a wish waits
    running  the helper has it
    failed   timeout, ollama_failed, cut_short, bad_shape, restored; a press asks again
`reading_on` is set whenever a stored reading can be opened, whatever the state.
"""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.models.genie import Reason
from app.records.genie_panel import Cannot, PanelState
from app.records.helper_word import Shown

_CLOSED = ConfigDict(extra="forbid", frozen=True)


class GenieCompanyV1(BaseModel):
    model_config = _CLOSED

    id: str
    name: str
    state: PanelState
    reason: Cannot | Reason | None
    year: int | None  # the newest year with figures; None: none is read
    reading_on: date | None


class GenieV1(BaseModel):
    model_config = _CLOSED

    on: bool  # a helper key is set
    helper: Shown
    companies: list[GenieCompanyV1]


class GenieLineV1(BaseModel):
    model_config = _CLOSED

    text: str
    facts: list[int]


class GeniePartsV1(BaseModel):
    model_config = _CLOSED

    strong: list[GenieLineV1]
    weak: list[GenieLineV1]
    missing: list[GenieLineV1]
    ask_next: list[GenieLineV1]


class GenieFactV1(BaseModel):
    model_config = _CLOSED

    number: int
    text: str
    known: bool


class GenieReadingV1(BaseModel):
    model_config = _CLOSED

    made_on: date
    model: str
    current: bool
    older: bool  # other facts or question, or past 18 months: "From older figures"
    left_out: int
    parts: GeniePartsV1
    facts: list[GenieFactV1]


class WishCompanyV1(BaseModel):
    model_config = _CLOSED

    company: str


class WishAllV1(BaseModel):
    model_config = _CLOSED

    all: Literal[True]


class GenieAskedV1(BaseModel):
    model_config = _CLOSED

    asked: int


GenieError = Literal[
    "off",
    "cannot",
    "nothing_new",
    "not_held",
    "no_reading",
    "too_big",
    "not_valid",
    "failed",
]


class GenieRefusedV1(BaseModel):
    model_config = _CLOSED

    error: GenieError
