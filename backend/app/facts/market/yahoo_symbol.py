"""The one price symbol rule (S404 plan decision 5). Pure: text in, text or None out.

Oslo gives the ticker plus ".OL", a US listing gives the ticker, any other or missing market gives
None, which is stored as NULL and means unknown (S405 then marks the price unknown, never 0).
S405 builds its FX symbols here too, so there is one rule and one home.

The exchange words are the ones a broker file may carry, and "US", the word a followed company is stored with (S109). `format_v1.py` (S404-T4) maps its own column
to one of these; an exchange not listed here stays unknown rather than guessed.
"""

from __future__ import annotations

from typing import Literal

Market = Literal["Oslo", "US"]

OSLO_EXCHANGES: frozenset[str] = frozenset(
    {"XOSL", "OSL", "OSE", "OSLO", "OSLO BORS", "OSLO BØRS"}
)
US_EXCHANGES: frozenset[str] = frozenset(
    {"XNAS", "XNYS", "XASE", "NASDAQ", "NYSE", "AMEX", "NYSE AMERICAN", "ARCA", "US"}
)

OSLO_SUFFIX = ".OL"


def market(exchange: str | None) -> Market | None:
    """Oslo or US for the exchange words a broker file carries, or None when unknown."""
    if exchange is None:
        return None
    words = " ".join(exchange.upper().split())
    if words in OSLO_EXCHANGES:
        return "Oslo"
    if words in US_EXCHANGES:
        return "US"
    return None


def price_symbol(ticker: str | None, exchange: str | None) -> str | None:
    """The Yahoo-style symbol for a ticker on an exchange, or None when unknown."""
    if ticker is None:
        return None
    base = ticker.strip().upper()
    where = market(exchange)
    if not base or where is None:
        return None
    return base + OSLO_SUFFIX if where == "Oslo" else base


def fx_symbol(base: str, quote: str) -> str:
    """The Yahoo-style symbol for one unit of `base` priced in `quote` (USD, NOK: "USDNOK=X")."""
    return f"{base.upper()}{quote.upper()}=X"
