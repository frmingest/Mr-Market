"""The marketplace answer, shape v1 (S109-T1, plan "API contracts").

The price is the world answer's own `MoneyFact`, so a price that is neither known nor honest fog is refused on the
way out (constitution rule 2). No price change and no order by price (ET-9).
"""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.world_v1 import MoneyFact

MarketError = Literal[
    "confirm_needed",
    "not_found",
    "not_valid",
    "too_big",
    "length",
    "wait",
    "held",
    "followed",
    "full",
    "search_again",
    "no_price",
    "no_answer",
]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class FollowedV1(_Model):
    id: str
    name: str
    symbol: str | None  # None: a later upload moved the company to an unknown market
    market: Literal["Oslo", "US"] | None
    price: MoneyFact
    held: bool  # one of his towers now, so no stall stands (S109-AC10)


class MarketV1(_Model):
    """Every followed company, in name order."""

    rules_version: str  # whose age limit makes an old price unknown (ET-3)
    as_of: date | None  # the newest price shown; None: none is known
    followed: list[FollowedV1]


class FindV1(_Model):
    """What the browser sends to search. The text is never logged or echoed (S109-AC12)."""

    text: str = Field(repr=False)


class ListingV1(_Model):
    """One company found. No price is shown before a follow (S109-AC2)."""

    name: str
    symbol: str
    market: Literal["Oslo", "US"]


class ListingsV1(_Model):
    """At most eight, in the source's order."""

    listings: list[ListingV1]


class FollowV1(_Model):
    """What the browser sends to follow: a symbol only, from its last search."""

    symbol: str = Field(repr=False)


class MarketRefusedV1(_Model):
    """A refusal is a code only."""

    error: MarketError
