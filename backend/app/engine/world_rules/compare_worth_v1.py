"""Worth beside Mr Market's price: one currency for the two, and the belief limit. Version 1 (S503-T4).

S503 plan, decisions 11 and 12. Pure: amounts, currencies and rates in, no clock and no database. Only a
copy is changed, for the comparison: the stored range and the amounts shown never are (S503-AC5).

- Two currencies: each side is multiplied into the owner's currency, exactly. Nothing is divided or
  rounded. Without a rate for one side both are left as they are, and `mood_v1` says that they differ.
- The belief limit: a middle worth of more than three times the price, or a price of more than three times
  the middle worth, holds the range back. Exactly three times does not. It is judged only in one currency.

One rule version with `tables/worth_v1.py`. Once frozen, a change is `compare_worth_v2.py`.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from decimal import Context, Decimal, Inexact, InvalidOperation, Overflow

from app.engine.tables import worth_v1 as t
from app.engine.world_rules.mood_v1 import parse_amount

# Wide enough for any stored amount times any stored rate. It raises rather than round.
_EXACT = Context(prec=120, traps=[Inexact, InvalidOperation, Overflow])


@dataclass(frozen=True)
class Rate:
    """The owner's currency for one unit of another."""

    value: Decimal
    as_of: date | None  # None: the owner's currency itself, always 1


@dataclass(frozen=True)
class Compared:
    """Worth and price as `mood_v1` is to read them."""

    low: Decimal
    middle: Decimal
    high: Decimal
    worth_currency: str
    price: Decimal | None
    price_currency: str
    withheld: bool  # past the belief limit
    rate_date: date | None  # the oldest rate used; None: none was needed


def _past_belief(middle: Decimal, price: Decimal | None) -> bool:
    """False without a usable price: there is nothing to judge by."""
    worth, paid = parse_amount(middle), parse_amount(price)
    if worth is None or paid is None:
        return False
    return worth > _EXACT.multiply(
        t.BELIEF_LIMIT_TIMES, paid
    ) or paid > _EXACT.multiply(t.BELIEF_LIMIT_TIMES, worth)


def compare_worth(
    worth: tuple[Decimal, Decimal, Decimal],
    worth_currency: str,
    price: Decimal | None,
    price_currency: str,
    *,
    owner_currency: str,
    rate_for: Callable[[str], Rate | None],
) -> Compared:
    """`rate_for` gives a currency's rate into `owner_currency`, or None when none is fresh enough."""
    low, middle, high = worth
    if price is None or worth_currency == price_currency:
        held = _past_belief(middle, price)
        return Compared(
            low, middle, high, worth_currency, price, price_currency, held, None
        )
    of_worth, of_price = rate_for(worth_currency), rate_for(price_currency)
    if of_worth is None or of_price is None:
        return Compared(
            low, middle, high, worth_currency, price, price_currency, False, None
        )
    low, middle, high = (_EXACT.multiply(x, of_worth.value) for x in worth)
    price = _EXACT.multiply(price, of_price.value)
    dates = [r.as_of for r in (of_worth, of_price) if r.as_of is not None]
    return Compared(
        low,
        middle,
        high,
        owner_currency,
        price,
        owner_currency,
        _past_belief(middle, price),
        min(dates, default=None),
    )
