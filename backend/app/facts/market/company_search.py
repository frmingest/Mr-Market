"""What a company search may show (S109 plan decision 5). Pure: outside rows in, clean listings out.

A search row is outside text: the symbol and exchange are judged by S406's rules, the name is cleaned like a name
in a broker file and stays text. A row that is not a share or a fund on Oslo or a US exchange is left out.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass

from app.facts.market.isin_symbol import clean_symbol, on_market
from app.facts.market.yahoo_symbol import Market
from app.records.imports.company_name import clean_name

MIN_TEXT = 2
MAX_TEXT = 40
MOST_LISTINGS = 8
MARKETS: tuple[Market, ...] = ("Oslo", "US")
KINDS: dict[str, str] = {"EQUITY": "stock", "ETF": "fund", "MUTUALFUND": "fund"}


@dataclass(frozen=True)
class CompanyRow:
    """One search result as received: any field may be missing or not text."""

    symbol: object
    exchange: object
    kind: object
    name: object


@dataclass(frozen=True)
class CompanyListing:
    symbol: str
    market: Market
    kind: str  # stock or fund
    name: str


def _plain(raw: str) -> str | None:
    """S404's cleaned name, with half a character pair (which no store or answer can carry) dropped."""
    return clean_name(raw.encode("utf-8", "ignore").decode("utf-8"))


def clean_text(raw: str) -> str | None:
    """The text to search for, controls dropped and trimmed; None when it is under 2 or over 40 characters."""
    text = _plain(raw)
    return text if text and MIN_TEXT <= len(text) <= MAX_TEXT else None


def _listing(row: CompanyRow) -> CompanyListing | None:
    symbol = clean_symbol(row.symbol)
    kind = KINDS.get(row.kind) if isinstance(row.kind, str) else None
    name = _plain(row.name) if isinstance(row.name, str) else None
    if symbol is None or kind is None or name is None:
        return None
    where = next((m for m in MARKETS if on_market(symbol, row.exchange, m)), None)
    return None if where is None else CompanyListing(symbol, where, kind, name)


def pick_listings(rows: Iterable[CompanyRow]) -> list[CompanyListing]:
    """The first eight that may be shown, in the source's order, no symbol twice."""
    out: dict[str, CompanyListing] = {}
    for row in rows:
        listing = _listing(row)
        if listing is not None:
            out.setdefault(listing.symbol, listing)
        if len(out) == MOST_LISTINGS:
            break
    return list(out.values())
