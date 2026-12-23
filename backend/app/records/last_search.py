"""The last search's listings, per signed-in session, in this server's memory (S109 plan decision 6).

A follow names only a symbol; the name and the market come from here, so the browser can never make them up. A
restart clears it, and the owner then searches again. Never logged.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime, timedelta
from threading import Lock

from app.facts.market.company_search import CompanyListing

KEPT = timedelta(minutes=30)


class LastSearch:
    def __init__(self) -> None:
        self._found: dict[str, tuple[datetime, dict[str, CompanyListing]]] = {}
        self._lock = Lock()

    def keep(
        self, session_id: str, listings: Iterable[CompanyListing], now: datetime
    ) -> None:
        """Replaces the session's earlier listings, and drops every session's that are too old."""
        with self._lock:
            self._found = {
                k: v for k, v in self._found.items() if now - v[0] < KEPT
            } | {session_id: (now, {x.symbol: x for x in listings})}

    def find(
        self, session_id: str, symbol: str, now: datetime
    ) -> CompanyListing | None:
        with self._lock:
            at, listings = self._found.get(session_id, (now, {}))
        return listings.get(symbol) if now - at < KEPT else None
