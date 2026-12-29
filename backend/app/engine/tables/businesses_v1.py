"""Frozen: Yahoo's sector names and the game's business for each, with the two age limits (S323-T2, plan decision 3).

Exact match only: a name that is not a key here is not one of ours, so nothing is stored. Six names differ; five
are the same. "Diversified Fund" is not here on purpose: it is only ever the owner's pick. The names on the right
are `engine/sectors.py`'s. The left side is yfinance 1.7.0's own list (`yfinance.const`, "sector").

Provenance: a rewrite of Aladdin `backend/app/domain/ticker_catalogue.py` (restarts at v1, D-R1). A change is
`businesses_v2.py` (constitution rule 3).
"""

from __future__ import annotations

from types import MappingProxyType

RULES_VERSION = "businesses_v1"
SOURCE = "Yahoo Finance"

YAHOO_BUSINESSES = MappingProxyType(
    {
        "Basic Materials": "Materials",
        "Consumer Cyclical": "Consumer Discretionary",
        "Consumer Defensive": "Consumer Staples",
        "Financial Services": "Financials",
        "Healthcare": "Health Care",
        "Technology": "Information Technology",
        "Energy": "Energy",
        "Industrials": "Industrials",
        "Communication Services": "Communication Services",
        "Utilities": "Utilities",
        "Real Estate": "Real Estate",
    }
)

LOOK_AGAIN_DAYS = 365  # one looked up is left alone this long: day 366 asks
OLD_AFTER_DAYS = 400  # past this the card says "old"; never said of a pick
