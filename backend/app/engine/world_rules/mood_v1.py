"""Mood rule v1: Mr Market's mood from a worth range, a price and today.

Pure: values in, a mood out. No clock (today is passed in), no database, no
float, no schema import. Amounts are parsed once, then compared as exact
`Decimal`s: no rounding. Unknown stays unknown: fog is Masked or Asleep with a
reason, never one of the four moods (constitution rule 2).

The nine rows run in order; the first that applies decides (spec S501, "Mood
rule (v1)"). Edges, limits and currencies live in `tables/mood_v1.py`.
Frozen with that table as one rule version.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Any

from app.engine.tables import mood_v1 as t

_PLAIN = re.compile(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?", re.ASCII)

NO_RANGE = "No worth guess yet"
RANGE_UNUSABLE = "Worth guess not usable"
RANGE_CURRENCY = "Worth currency unknown"
RANGE_DISORDER = "Worth guesses are not low to high"
RANGE_UNDATED = "Worth guess date not stored"
RANGE_FUTURE = "Worth guess dated after today"
PRICE_CURRENCY = "Price currency unknown"
CURRENCY_MISMATCH = "Price and worth are in different currencies"
NO_PRICE = "No price yet"
PRICE_UNDATED = "Price date not stored"
PRICE_FUTURE = "Price dated after today"


@dataclass(frozen=True)
class RangeInput:
    low: Any
    middle: Any
    high: Any
    currency: Any
    as_of: date | None
    withheld: bool = False  # the range guard held it back


@dataclass(frozen=True)
class PriceInput:
    amount: Any
    currency: Any
    as_of: date | None


@dataclass(frozen=True)
class MoodInputs:
    range: RangeInput | None
    price: PriceInput | None


@dataclass(frozen=True)
class MoodResult:
    mood: str  # one of tables.mood_v1.MOOD_VALUES
    reason: str | None  # Masked and Asleep only
    as_of: date | None  # the four moods only: the older input date


def parse_amount(raw: object) -> Decimal | None:
    """An exact decimal above zero, finite and within the size limit; else None.

    Only `str` and `Decimal` are read. A float, int, bool or None is not usable.
    """
    try:
        if isinstance(raw, str):
            if _PLAIN.fullmatch(raw) is None:
                return None
            value = Decimal(raw)
        elif isinstance(raw, Decimal):
            value = raw
        else:
            return None
        if not value.is_finite():  # before any compare: NaN compares raise
            return None
        if abs(value.adjusted()) > t.MAX_ADJUSTED_EXPONENT:
            return None
        return value if value > 0 else None
    except (InvalidOperation, ValueError):
        return None


def _currency(raw: object) -> str | None:
    """The code if accepted; None if empty or not accepted (same fog either way)."""
    if isinstance(raw, str) and raw in t.ACCEPTED_CURRENCIES:
        return raw
    return None


def _masked(reason: str) -> MoodResult:
    return MoodResult("masked", reason, None)


def _asleep(reason: str) -> MoodResult:
    return MoodResult("asleep", reason, None)


def _zone(price: Decimal, edges: dict[str, Decimal]) -> str:
    for name, inclusive, mood in t.BAND_SIDES:
        edge = edges[name]
        if price < edge or (inclusive and price == edge):
            return mood
    return t.ABOVE_HIGH_MOOD


def mood_for(inputs: MoodInputs, today: date) -> MoodResult:
    rng, price = inputs.range, inputs.price
    if rng is None or rng.withheld:  # 1
        return _masked(NO_RANGE)
    low, middle, high = (parse_amount(v) for v in (rng.low, rng.middle, rng.high))
    if low is None or middle is None or high is None:  # 2
        return _masked(RANGE_UNUSABLE)
    range_currency = _currency(rng.currency)
    if range_currency is None:  # 3
        return _masked(RANGE_CURRENCY)
    if low > middle or middle > high:  # 4
        return _masked(RANGE_DISORDER)
    if rng.as_of is None:  # 5
        return _masked(RANGE_UNDATED)
    range_age = (today - rng.as_of).days
    if range_age < 0:
        return _masked(RANGE_FUTURE)
    if range_age > t.RANGE_AGE_LIMIT_DAYS:
        return _masked(f"Worth guess is {range_age} days old")
    amount = parse_amount(price.amount) if price is not None else None
    if price is not None and amount is not None:  # 6
        price_currency = _currency(price.currency)
        if price_currency is None:
            return _masked(PRICE_CURRENCY)
        if price_currency != range_currency:
            return _masked(CURRENCY_MISMATCH)
    if price is None or amount is None:  # 7
        return _asleep(NO_PRICE)
    if price.as_of is None:
        return _asleep(PRICE_UNDATED)
    price_age = (today - price.as_of).days
    if price_age < 0:
        return _asleep(PRICE_FUTURE)
    if price_age > t.PRICE_AGE_LIMIT_DAYS:  # 8
        return _asleep(f"Price is {price_age} days old")
    mood = _zone(amount, {"low": low, "middle": middle, "high": high})  # 9
    return MoodResult(mood, None, min(rng.as_of, price.as_of))
