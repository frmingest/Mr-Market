"""Judging one pass over the price source (S405 plan decisions 4 to 7). Pure: no network, no database.

A symbol answers with a close, an empty history, a refused number, or a failure. A rate-limited failure, or no share
priced at all, is an outage (nothing stored, the run fails). An empty answer while another share priced
is an unknown ticker (nothing stored, not a failure). Any other failure fails the run. Failure kinds are
error type names only, never a ticker or a number.
"""

from __future__ import annotations

from collections.abc import Collection
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import ROUND_HALF_EVEN, Decimal, InvalidOperation

DECIMALS = Decimal("1e-10")
RATE_FLOOR = Decimal(1)  # NOK per USD below this is refused (S405 decision 6)
OWNER_QUOTE = "NOK"
FLOORED_BASE = "USD"


@dataclass(frozen=True)
class Close:
    value: Decimal
    currency: str | None
    trading_date: date


@dataclass(frozen=True)
class Empty:
    """The source knew no history for the symbol."""


@dataclass(frozen=True)
class Refused:
    """The source gave history but every number was refused (NaN, zero, negative, too large)."""


@dataclass(frozen=True)
class Failed:
    error_type: str
    rate_limited: bool = False


def is_rate_limited(exc: Exception) -> bool:
    """Judged by the error's type name, never its message. One rule for prices and search."""
    name = type(exc).__name__
    return "RateLimit" in name or "TooManyRequests" in name


@dataclass(frozen=True)
class Bar:
    value: Decimal
    currency: str | None
    trading_date: date
    session_end: datetime | None  # aware UTC; None when the source did not say


@dataclass
class Verdict:
    priced: list[str] = field(default_factory=list)
    unknown: list[str] = field(default_factory=list)
    refused: list[str] = field(
        default_factory=list
    )  # counted, never stored (decision 6)
    failed: list[str] = field(default_factory=list)
    error_counts: dict[str, int] = field(default_factory=dict)
    outage: bool = False

    @property
    def run_failed(self) -> bool:
        return self.outage or bool(self.failed)


def judge_batch(
    results: dict[str, Close | Empty | Refused | Failed],
    rates: Collection[str] = (),
) -> Verdict:
    """`rates` names the exchange rates among the symbols: one that answers does not hide that no share
    was priced. Asked for by themselves, they are judged like any symbol."""
    v = Verdict()
    limited = False
    for symbol, r in results.items():
        if isinstance(r, Close):
            v.priced.append(symbol)
        elif isinstance(r, Empty):
            v.unknown.append(symbol)
        elif isinstance(r, Refused):
            v.refused.append(symbol)
        else:
            v.failed.append(symbol)
            v.error_counts[r.error_type] = v.error_counts.get(r.error_type, 0) + 1
            limited = limited or r.rate_limited
    shares = [symbol for symbol in results if symbol not in rates]
    if limited or (results and not set(v.priced) & set(shares or results)):
        v.outage = True
    return v


def last_closed_bar(bars: list[Bar], now_utc: datetime) -> Bar | None:
    """Newest bar whose session has ended. An open session, or an unknown end, is dropped."""
    closed = [b for b in bars if b.session_end is not None and b.session_end <= now_utc]
    return max(closed, key=lambda b: b.trading_date, default=None)


def currency_matches(price_currency: str | None, file_currency: str | None) -> bool:
    """Exact match. Yahoo's 'GBp' (pence) never equals 'GBP': a mismatch."""
    return (
        price_currency is not None
        and file_currency is not None
        and price_currency == file_currency
    )


def _clean(x: object) -> Decimal | None:
    if isinstance(x, bool) or not isinstance(x, (int, float, Decimal)):
        return None
    try:
        d = Decimal(str(x))
    except InvalidOperation:
        return None
    if not d.is_finite() or d <= 0:
        return None
    try:
        d = d.quantize(DECIMALS, rounding=ROUND_HALF_EVEN)
    except InvalidOperation:  # too large for the 28-digit context
        return None
    if d <= 0:
        return None
    d = d.normalize()  # 10.9, not 10.9000000000
    return d.quantize(Decimal(1)) if d.as_tuple().exponent > 0 else d  # type: ignore[operator]


def clean_price(x: object) -> Decimal | None:
    """Decimal(str(x)), finite, above 0, 10 decimals half-even; else None (never 0)."""
    return _clean(x)


def clean_rate(x: object, base: str, quote: str) -> Decimal | None:
    """As clean_price; NOK per USD below 1 is refused. Other pairs have no floor."""
    d = _clean(x)
    if (
        d is not None
        and base == FLOORED_BASE
        and quote == OWNER_QUOTE
        and d < RATE_FLOOR
    ):
        return None
    return d
