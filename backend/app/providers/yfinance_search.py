"""Yahoo's search: one ISIN for the price job (S406 plan decisions 5, 6 and 8), or the words the owner typed in the
marketplace (S109 plan decision 4). The only calls that send an ISIN or typed text out.

The answer is outside text. For an ISIN only each result's symbol and exchange code are copied; for typed words the kind
and the name too. All uninspected; news and links are asked for as little as possible and never read. The rest is dropped.

The `yfinance` logger is muted here, at import: yfinance logs the query, so the ISIN or the typed words, at ERROR on a
bad answer. Muting it where the search lives covers every process that can search.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

from app.facts.market.close_batch import Failed, is_rate_limited
from app.facts.market.company_search import CompanyRow

logging.getLogger("yfinance").setLevel(logging.CRITICAL)

MAX_RESULTS = 10
MAX_COMPANY_RESULTS = 25  # most are other markets, left out later
COMPANY_TIMEOUT_SECONDS = 8  # he is waiting


@dataclass(frozen=True)
class SearchListing:
    """One search result as received: either field may be missing or not text.

    Same two fields as `Listing` in `facts/market/isin_symbol.py` (S406-T1); S406-T4 maps or merges them.
    """

    symbol: object
    exchange: object


def _quotes(query: str, **options: int) -> list[Any] | Failed:
    """The raw results, or `Failed` (error type name and rate-limit flag only, never the message, which may
    hold the query)."""
    import yfinance as yf

    search = yf.Search(
        query,
        news_count=0,
        lists_count=0,
        recommended=0,
        include_cb=False,
        enable_fuzzy_query=False,
        **options,
    )
    # yfinance turns a bad answer into {}, and `quotes` is [] for that and for no match alike.
    response = search.response
    if not isinstance(response, dict) or not isinstance(response.get("quotes"), list):
        return Failed("FaultyAnswer")
    quotes: list[Any] = search.quotes
    return quotes


def search_listings(isin: str) -> list[SearchListing] | Failed:
    """The results for `isin`, or `Failed`. Never raises."""
    try:
        quotes = _quotes(isin, max_results=MAX_RESULTS)
        if isinstance(quotes, Failed):
            return quotes
        return [SearchListing(q.get("symbol"), q.get("exchange")) for q in quotes]
    except Exception as exc:  # noqa: BLE001 - vendor SDK can raise anything; classified, not leaked
        return Failed(type(exc).__name__, rate_limited=is_rate_limited(exc))


def search_companies(text: str) -> list[CompanyRow] | Failed:
    """The results for the words he typed, or `Failed`. Never raises. `pick_listings` judges the rows."""
    try:
        quotes = _quotes(
            text, max_results=MAX_COMPANY_RESULTS, timeout=COMPANY_TIMEOUT_SECONDS
        )
        if isinstance(quotes, Failed):
            return quotes
        return [
            CompanyRow(
                q.get("symbol"),
                q.get("exchange"),
                q.get("quoteType"),
                q.get("longname") or q.get("shortname"),
            )
            for q in quotes
        ]
    except Exception as exc:  # noqa: BLE001 - vendor SDK can raise anything; classified, not leaked
        return Failed(type(exc).__name__, rate_limited=is_rate_limited(exc))
