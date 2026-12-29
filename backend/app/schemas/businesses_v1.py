"""The shapes of `GET /api/businesses` and `PUT /api/businesses/{company_id}` (S323-T3, plan "API contracts").

Apart from the world answer and the frame, which carry no business (S323-AC4). The twelve names are
`engine/sectors.py`'s; a test holds this list to it. Null is unknown.
"""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.engine.business import Origin

BusinessName = Literal[
    "Energy",
    "Materials",
    "Industrials",
    "Consumer Discretionary",
    "Consumer Staples",
    "Health Care",
    "Financials",
    "Information Technology",
    "Communication Services",
    "Utilities",
    "Real Estate",
    "Diversified Fund",
]


class BusinessV1(BaseModel):
    """One held company. `looked_up` is what the source said, kept beside a pick so it can be taken back."""

    model_config = ConfigDict(extra="forbid")

    id: str
    business: BusinessName | None
    origin: Origin | None
    on: date | None  # the day of the pick or the lookup shown
    old: bool  # looked up over 400 days ago; never a pick
    looked_up: BusinessName | None


class BusinessesV1(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rules_version: str
    as_of: date
    companies: list[BusinessV1]


class NewBusinessV1(BaseModel):
    """A pick, or null for "Use the looked-up one"."""

    model_config = ConfigDict(extra="forbid")

    business: BusinessName | None


BusinessError = Literal["not_held", "too_big", "not_valid"]


class BusinessRefusedV1(BaseModel):
    model_config = ConfigDict(extra="forbid")

    error: BusinessError
