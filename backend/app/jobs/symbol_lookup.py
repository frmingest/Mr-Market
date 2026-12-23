"""The lookup step of the weekday job (S406-T4, plan decisions 7 to 9): a price symbol from the ISIN.

For each held company with no symbol, a valid ISIN and a known market: one search, and a symbol is
stored only when exactly one listing sits on that market. A failed search is counted by error type and
is never an outage; after a rate limit the rest of the run's searches are skipped. Found symbols are
committed here, so a later price failure keeps them. Nothing here logs: the job logs the counts.

The search is passed in: this module imports no provider.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable, Sequence
from typing import Protocol

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.facts.market.close_batch import Failed
from app.facts.market.isin_symbol import (
    Found,
    Listing,
    LookupCounts,
    isin_valid,
    pick_symbol,
)
from app.facts.market.yahoo_symbol import Market, market
from app.models.world_facts import Company
from app.world.gather import held_quantities


class Result(Protocol):
    """One search result as received (`SearchListing` in the provider)."""

    @property
    def symbol(self) -> object: ...

    @property
    def exchange(self) -> object: ...


Search = Callable[[str], Sequence[Result] | Failed]


def _to_search(
    session: Session, counts: LookupCounts
) -> list[tuple[uuid.UUID, str, Market]]:
    """(company id, ISIN, market) to search; the held, unknown ones left out are counted."""
    rows = session.execute(
        select(Company.id, Company.isin, Company.exchange).where(
            Company.id.in_(list(held_quantities(session))),
            Company.price_symbol.is_(None),
        )
    )
    wanted = []
    for company_id, isin, exchange in rows:
        where = market(exchange)
        if not isin_valid(isin):  # never sent
            counts.invalid_isin += 1
        elif where is None:
            counts.unknown_market += 1
        else:
            wanted.append((company_id, isin, where))
    return wanted


def look_up_symbols(session: Session, search: Search) -> LookupCounts:
    """Search, store what was found, commit. No transaction is open while the search is asked."""
    counts = LookupCounts()
    wanted = _to_search(session, counts)
    session.commit()

    found: dict[uuid.UUID, str] = {}
    limited: str | None = None  # the error type of a rate-limited answer
    for company_id, isin, where in wanted:
        if limited is not None:
            counts.add_error(limited)
            continue
        answer = search(isin)
        if isinstance(answer, Failed):
            counts.add_error(answer.error_type)
            limited = answer.error_type if answer.rate_limited else None
            continue
        listings = [Listing(r.symbol, r.exchange) for r in answer]
        result = pick_symbol(listings, where)
        counts.add(result)
        if isinstance(result, Found):
            found[company_id] = result.symbol

    for company_id, symbol in found.items():
        session.execute(
            update(Company).where(Company.id == company_id).values(price_symbol=symbol)
        )
    session.commit()
    return counts
