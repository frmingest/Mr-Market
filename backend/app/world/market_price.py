"""A followed company's price as the marketplace may show it (S109). Pure: a stored close and a day in, a fact out."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from app.engine.tables.mood_v1 import PRICE_AGE_LIMIT_DAYS
from app.schemas.world_v1 import MoneyFact
from app.world.build import FUTURE_PRICE

SOURCE = "stored facts: price"


@dataclass(frozen=True)
class StoredClose:
    value: Decimal
    currency: str
    as_of: date


def price_fact(close: StoredClose | None, today: date) -> MoneyFact:
    """The newest stored close, or fog and why. Never 0, never an old price shown as today's."""
    if close is None:
        return MoneyFact(amount=None, reason="no price stored")
    if close.as_of > today:
        return MoneyFact(amount=None, reason=FUTURE_PRICE)
    if (today - close.as_of).days > PRICE_AGE_LIMIT_DAYS:
        return MoneyFact(
            amount=None, reason=f"price is older than {PRICE_AGE_LIMIT_DAYS} days"
        )
    whole, _, cents = format(close.value, "f").partition(".")
    cents = cents.rstrip("0")
    return MoneyFact(
        amount=f"{whole}.{cents}" if cents else whole,
        currency=close.currency,
        source=SOURCE,
        as_of=close.as_of,
    )
