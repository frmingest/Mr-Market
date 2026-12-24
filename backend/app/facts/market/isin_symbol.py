"""The pure parts of the ISIN lookup (S406 plan decisions 3 and 4). No network, no database, no clock.

A search result is outside text. Only its symbol and exchange code are looked at, and only compared
or shape-checked. Exactly one matching listing gives a symbol; none or two leave it unknown.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass, field

from app.facts.market.yahoo_symbol import OSLO_SUFFIX, Market

_ISIN = re.compile(r"[A-Z]{2}[A-Z0-9]{9}[0-9]")
_SYMBOL = re.compile(r"[A-Z0-9.-]{1,20}")

# NYSE, Nasdaq's three tiers, NYSE American, NYSE Arca (D-067). Over-the-counter never matches.
US_LISTING_CODES: frozenset[str] = frozenset({"NYQ", "NMS", "NGM", "NCM", "ASE", "PCX"})


@dataclass(frozen=True)
class Listing:
    """One search result, as received: either field may be missing or not text."""

    symbol: object
    exchange: object


@dataclass(frozen=True)
class Found:
    symbol: str
    refused: int = 0  # result symbols dropped for their shape


@dataclass(frozen=True)
class NoMatch:
    refused: int = 0


@dataclass(frozen=True)
class Many:
    refused: int = 0


def isin_valid(isin: object) -> bool:
    """ISO 6166: the shape, then the check digit (letters as 10 to 35, then Luhn)."""
    if not isinstance(isin, str) or not _ISIN.fullmatch(isin):
        return False
    digits = "".join(str(int(char, 36)) for char in isin)
    total = 0
    for place, digit in enumerate(reversed(digits)):
        total += sum(divmod(int(digit) * (1 + place % 2), 10))
    return total % 10 == 0


def clean_symbol(raw: object) -> str | None:
    """Upper-cased letters, digits, dot and dash, 1 to 20 characters; else None."""
    # ASCII is checked first: some other letters upper-case into ASCII ones.
    if not isinstance(raw, str) or not raw.isascii():
        return None
    symbol = raw.upper()
    return symbol if _SYMBOL.fullmatch(symbol) else None


def on_market(symbol: str, exchange: object, market: Market | None) -> bool:
    """Is a cleaned symbol, with the exchange code it came with, a listing on this market?"""
    if market == "Oslo":
        return symbol.endswith(OSLO_SUFFIX) and len(symbol) > len(OSLO_SUFFIX)
    if market == "US":
        return (
            "." not in symbol
            and isinstance(exchange, str)
            and exchange in US_LISTING_CODES
        )
    return False


def pick_symbol(
    listings: Iterable[Listing], market: Market | None
) -> Found | NoMatch | Many:
    """The one listing on the market. The same symbol twice is one; two never pick the first."""
    matches: set[str] = set()
    refused = 0
    for listing in listings:
        symbol = clean_symbol(listing.symbol)
        if symbol is None:
            refused += 1
        elif on_market(symbol, listing.exchange, market):
            matches.add(symbol)
    if not matches:
        return NoMatch(refused)
    if len(matches) > 1:
        return Many(refused)
    return Found(matches.pop(), refused)


@dataclass
class LookupCounts:
    """Outcome counts of one run. Numbers and error type names only (S406-AC9)."""

    found: int = 0
    none: int = 0
    many: int = 0
    invalid_isin: int = 0  # a missing ISIN counts here
    unknown_market: int = 0
    refused_shape: int = 0
    errors: dict[str, int] = field(default_factory=dict)

    def add(self, result: Found | NoMatch | Many) -> None:
        if isinstance(result, Found):
            self.found += 1
        elif isinstance(result, NoMatch):
            self.none += 1
        else:
            self.many += 1
        self.refused_shape += result.refused

    def add_error(self, error_type: str) -> None:
        self.errors[error_type] = self.errors.get(error_type, 0) + 1

    def as_counts(self) -> dict[str, int]:
        """The `lookup_` keys for the log line and `job_runs.counts`."""
        return {
            "lookup_found": self.found,
            "lookup_none": self.none,
            "lookup_many": self.many,
            "lookup_invalid_isin": self.invalid_isin,
            "lookup_unknown_market": self.unknown_market,
            "lookup_refused_shape": self.refused_shape,
            **{f"lookup_error_{name}": n for name, n in self.errors.items()},
        }
