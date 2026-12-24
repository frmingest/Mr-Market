"""What the library says of each held company (S110 plan, decisions 3, 4 and 6). Pure: stored values in, a state out.

`read` means at least one year of figures is stored from a yearly report. A state says why there is none, so an
empty place on the shelf never looks like a company with nothing to report (constitution rule 2).
"""

from __future__ import annotations

import re
from collections.abc import Collection, Iterable
from dataclasses import dataclass
from datetime import date, datetime
from typing import Literal

from app.engine.instrument_types import INSTRUMENT_TYPES, STOCK
from app.engine.world_rules.wall_lines_v1 import too_old
from app.facts.filings.newest_report import newest_first
from app.facts.market.yahoo_symbol import market

State = Literal["read", "not_read", "refused", "not_oslo", "fund", "exchange_unknown"]
Line = Literal[
    "operating_profit",
    "interest_paid",
    "profit_to_ordinary",
    "ordinary_equity",
    "total_assets",
    "cash",
    "borrowings",
    "capital_spending",
    "shares",
]

# The nine an owner reads first, in reading order; names as `statement_lines_v1` stores them.
LINES: tuple[Line, ...] = (
    "operating_profit",
    "interest_paid",
    "profit_to_ordinary",
    "ordinary_equity",
    "total_assets",
    "cash",
    "borrowings",
    "capital_spending",
    "shares",
)
SHARES: Line = "shares"  # a count: it has no currency
YEARS_SHOWN = 4

# "fund" is the marketplace's word for one it followed (`company_search.KINDS`).
_FUNDS = frozenset(INSTRUMENT_TYPES) - {STOCK} | {"fund"}
# The one host, no user part, no port, and only plain characters after it. A browser reads "\" as "/": refused.
_NEWSWEB = re.compile(r"https://newsweb\.oslobors\.no(/[!-\[\]-~]*)?")


@dataclass(frozen=True)
class Report:
    """One announcement."""

    message_id: str
    published_at: datetime
    read: bool  # it gave a figure the library shows; False: refused, or it gave none


@dataclass(frozen=True)
class Shelf:
    state: State
    year: int | None = None  # the newest year with figures; None unless read
    too_old: bool = False
    newer_refused: bool = False


def shelf(
    *,
    exchange: str | None,
    instrument_type: str | None,
    reports: Iterable[Report],
    years: Collection[date],
    today: date,
) -> Shelf:
    """`years` are the year ends with stored figures. The first rule that fits wins."""
    newest = newest_first(reports)
    if years:
        last = max(years)
        return Shelf(
            "read",
            year=last.year,
            too_old=too_old(last, today),
            newer_refused=bool(newest) and not newest[0].read,
        )
    if instrument_type in _FUNDS:
        return Shelf("fund")
    where = market(exchange)
    if where is None:
        return Shelf("exchange_unknown")
    if where != "Oslo":
        return Shelf("not_oslo")
    return Shelf("refused" if newest else "not_read")


def newsweb_link(url: str) -> str | None:
    """The stored address if it is Newsweb's own, else None. It is outside text (constitution rule 5)."""
    return url if _NEWSWEB.fullmatch(url) else None
