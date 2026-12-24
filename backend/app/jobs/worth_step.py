"""The worth step at the end of the weekend job (S503-T3, plan decisions 8, 9 and 10).

One row a company a run day. The newest report read, now or earlier: a range, or the rule's reason for
none. A fund, a listing nobody looks up, no report: the reason. The newest report refused, or anything that
failed (Newsweb, or Yahoo's splits): no row, so the older range keeps its older date and ages. But once
the newest stored report is past its age limit, that is the reason, whatever failed (S503-AC8).

Splits are asked for once a company, before the database is opened. The whole step is one commit. No price
is read. It logs nothing: the job logs the counts and error type names.
"""

from __future__ import annotations

import logging
import uuid
from collections import Counter
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date
from enum import StrEnum

from sqlalchemy.orm import Session

from app.engine.tables import worth_reasons_v1 as why
from app.engine.world_rules.share_count_v1 import Split
from app.engine.world_rules.wall_lines_v1 import too_old
from app.engine.world_rules.worth_for_v1 import WorthResult, worth_for
from app.facts.filings.worth_store import filed_years, store_worth
from app.providers.base import SplitEvent

SplitSource = Callable[[str], Sequence[SplitEvent]]


class Outcome(StrEnum):
    """What the weekend job knows about one company once its reports are read."""

    FUND = "fund"  # no reports of its own: not asked about
    NOT_ASKED = "not_asked"  # no Oslo price symbol
    NO_REPORT = "no_report"  # Newsweb lists none
    READ = "read"  # the newest report is stored, now or earlier
    REFUSED = "refused"  # the newest report will not do; an older one may be stored
    FAILED = "failed"  # something went wrong: tried again next run


@dataclass(frozen=True)
class Judged:
    company_id: uuid.UUID
    outcome: Outcome
    price_symbol: str | None  # what the split source knows it by


@dataclass
class WorthTally:
    """Numbers only."""

    ranges: int = 0
    reasons: int = 0
    not_judged: int = 0
    errors: Counter[str] = field(default_factory=Counter)

    def counts(self) -> dict[str, int]:
        return {
            "worth_ranges": self.ranges,
            "worth_reasons": self.reasons,
            "worth_not_judged": self.not_judged,
        }


_REASONS = {
    Outcome.FUND: why.FUND,
    Outcome.NOT_ASKED: why.NOT_ASKED,
    Outcome.NO_REPORT: why.NO_REPORT,
}


def yahoo_splits() -> SplitSource:
    from app.providers.yfinance_provider import YFinanceMarketDataProvider

    # yfinance logs the symbol it failed on; no vendor line may reach the job's log.
    logging.getLogger("yfinance").setLevel(logging.CRITICAL + 1)
    return YFinanceMarketDataProvider().get_split_history


def _splits(
    companies: Sequence[Judged],
    make_source: Callable[[], SplitSource],
    tally: WorthTally,
) -> dict[uuid.UUID, list[Split]]:
    """The splits of each company with a report. One that failed is left out."""
    found: dict[uuid.UUID, list[Split]] = {}
    source: SplitSource | None = None
    for c in companies:
        if c.outcome is not Outcome.READ or c.price_symbol is None:
            continue
        try:
            source = source or make_source()
            events = source(c.price_symbol)
            found[c.company_id] = [Split(e.ex_date.date(), e.ratio) for e in events]
        except Exception as error:  # noqa: BLE001  (one company's failure stops nothing else)
            tally.errors[type(error).__name__] += 1
    return found


def _judge(
    db: Session,
    company: Judged,
    splits: Mapping[uuid.UUID, Sequence[Split]],
    run_day: date,
) -> WorthResult | None:
    if company.outcome in _REASONS:
        return WorthResult(None, _REASONS[company.outcome], None)
    years = filed_years(db, company.company_id)
    if company.company_id in splits:
        return worth_for(years, splits[company.company_id], run_day)
    newest = max((year.year_end for year in years), default=None)
    if newest is None or not too_old(newest, run_day):
        return None
    return WorthResult(None, why.too_old(newest), newest)


def judge_worth(
    factory: Callable[[], Session],
    companies: Sequence[Judged],
    make_source: Callable[[], SplitSource],
    run_day: date,
) -> WorthTally:
    """Judge and store every company, one failure stopping nothing else. Raises only when the database fails; then no row is stored."""
    tally = WorthTally()
    splits = _splits(companies, make_source, tally)
    with factory() as db:
        for company in companies:
            try:
                result = _judge(db, company, splits, run_day)
                new = result and store_worth(db, company.company_id, result, run_day)
            except (ValueError, ArithmeticError) as error:  # odd figures: not judged
                tally.errors[type(error).__name__] += 1
                result, new = None, False
            if result is None:
                tally.not_judged += 1
            elif new and result.worth is None:
                tally.reasons += 1
            elif new:
                tally.ranges += 1
        db.commit()
    return tally
