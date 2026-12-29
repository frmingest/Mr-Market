"""Yahoo's business for one price symbol (S323-T2, plan "The lookup"). Only the weekend job calls it.

It reads one field, `sector`, of yfinance's `Ticker(symbol).info`; the rest is dropped unread. Sent: the price symbol,
in up to three small requests. The answer is outside text: the caller matches it against a fixed table and keeps no
other form of it.

The `yfinance` logger is muted here, at import, as in `yfinance_search.py`: it logs the symbol and the answer's text.
"""

from __future__ import annotations

import logging
from collections.abc import Callable

from app.facts.market.close_batch import Failed, is_rate_limited

logging.getLogger("yfinance").setLevel(logging.CRITICAL)

Lookup = Callable[[str], str | Failed | None]


def look_up_business(symbol: str) -> str | Failed | None:
    """The sector name as sent, None when there is none, or `Failed` (type name and rate-limit flag only).
    Never raises."""
    try:
        import yfinance as yf

        info = yf.Ticker(symbol).info
        sector = info.get("sector") if isinstance(info, dict) else None
        return sector if isinstance(sector, str) and sector else None
    except Exception as exc:  # noqa: BLE001 - vendor SDK can raise anything; classified, not leaked
        return Failed(type(exc).__name__, rate_limited=is_rate_limited(exc))
