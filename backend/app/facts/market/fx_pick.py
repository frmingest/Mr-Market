"""Which stored exchange rate to use (S405 plan decision 10). Pure."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

MAX_AGE_DAYS = 5  # S501's limit: 5 whole calendar days accepted, 6 not


@dataclass(frozen=True)
class FxRate:
    as_of: date
    base: str
    quote: str
    rate: Decimal


def pick_dated_rate(
    rates: Iterable[FxRate], pair: tuple[str, str], today: date
) -> FxRate | None:
    """Newest rate for the pair dated on or before today, if at most 5 days old; else None."""
    ok = [r for r in rates if (r.base, r.quote) == pair and r.as_of <= today]
    if not ok:
        return None
    best = max(ok, key=lambda r: r.as_of)
    return best if (today - best.as_of).days <= MAX_AGE_DAYS else None


def pick_rate(
    rates: Iterable[FxRate], pair: tuple[str, str], today: date
) -> Decimal | None:
    """The same pick, the number alone."""
    best = pick_dated_rate(rates, pair, today)
    return None if best is None else best.rate
