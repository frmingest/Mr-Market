"""Yahoo's search for one ISIN (S406 plan decisions 5, 6 and 8). The only call that sends an ISIN out.

The answer is outside text. Only each result's symbol and exchange code are copied, uninspected; news,
names and links are asked for as little as possible and never read. The answer is then dropped.

The `yfinance` logger is muted here, at import: yfinance logs the query, so the ISIN, at ERROR on a
bad answer. Muting it where the search lives covers every process that can search.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

from app.facts.market.close_batch import Failed, is_rate_limited

logging.getLogger("yfinance").setLevel(logging.CRITICAL)

MAX_RESULTS = 10


@dataclass(frozen=True)
class SearchListing:
    """One search result as received: either field may be missing or not text.

    Same two fields as `Listing` in `facts/market/isin_symbol.py` (S406-T1); S406-T4 maps or merges them.
    """

    symbol: object
    exchange: object


def search_listings(isin: str) -> list[SearchListing] | Failed:
    """The results for `isin`, or `Failed` (error type name and rate-limit flag only, never the
    message, which may hold the ISIN). Never raises."""
    try:
        import yfinance as yf

        search = yf.Search(
            isin,
            max_results=MAX_RESULTS,
            news_count=0,
            lists_count=0,
            recommended=0,
            include_cb=False,
            enable_fuzzy_query=False,
        )
        # yfinance turns a bad answer into {}, and `quotes` is [] for that and for no match alike.
        response = search.response
        if not isinstance(response, dict) or not isinstance(
            response.get("quotes"), list
        ):
            return Failed("FaultyAnswer")
        return [
            SearchListing(q.get("symbol"), q.get("exchange")) for q in search.quotes
        ]
    except Exception as exc:  # noqa: BLE001 - vendor SDK can raise anything; classified, not leaked
        return Failed(type(exc).__name__, rate_limited=is_rate_limited(exc))
