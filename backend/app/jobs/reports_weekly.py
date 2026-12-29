"""The weekend job that reads yearly reports from Newsweb (S407-T6, plan decisions 1, 11, 12 and 13).

Order: sample mode ends it first; then one start a UTC day; then the held companies with an Oslo price
symbol, funds left out. For each: list its yearly reports, take the newest four not read or refused
before, download, read in memory, store one report a commit. Then the worth step (S503, `worth_step.py`,
its own commit), unless every company failed. Last, the businesses from Yahoo (S323, `business_step.py`,
its own list, saves and catch): it runs when Newsweb fails and never changes the exit code. One `job_runs`
row at the end. Exit 1 only when every company asked about failed, or the worth step or the database did.
This is the only code that calls Newsweb.

A failure stores nothing about the report, so the next run tries again (Sunday after Saturday). A refused
report is remembered and not downloaded again until the reading rules change.

Log lines and `job_runs.counts` hold the day, the outcome, counts and error type names only: never a
company, issuer sign, announcement or figure, and never an error's message (S407-AC14, rule 9).
"""

from __future__ import annotations

import logging
import uuid
from collections import Counter
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from hashlib import sha256
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config.log_hygiene import quiet_noisy_libraries
from app.engine.instrument_types import INSTRUMENT_TYPES, STOCK
from app.facts.filings.extraction.ifrs_statement import Statement, read_statement
from app.facts.filings.extraction.ix_document import read_report
from app.facts.filings.extraction.ix_file import ReportUnreadableError
from app.facts.filings.extraction.ix_package import unpack_report
from app.facts.filings.newest_report import newest_first, reports_to_read
from app.facts.filings.store import (
    READ,
    REFUSED,
    Announcement,
    known_reports,
    store_refusal,
    store_report,
)
from app.facts.market.oslo_clock import oslo_time
from app.facts.market.yahoo_symbol import OSLO_SUFFIX
from app.jobs import runs
from app.jobs.business_step import BusinessTally, look_up_businesses, yahoo_business
from app.jobs.worth_step import (
    Judged,
    Outcome,
    SplitSource,
    WorthTally,
    judge_worth,
    yahoo_splits,
)
from app.models.world_facts import Company
from app.providers.newsweb_filing_provider import (
    NewswebFilingProvider,
    ReportFile,
    ReportRefusedError,
    YearlyReport,
)
from app.providers.yfinance_business import Lookup
from app.world.gather import held_quantities

JOB = "reports-weekly"
SLOT = "weekend"
EXIT_OK = 0
EXIT_FAILED = 1
# Four yearly reports fit well inside, with room for late and corrected ones.
LOOK_BACK = timedelta(days=6 * 366)

log = logging.getLogger("app.jobs.reports_weekly")


class ReportsGoneError(Exception):
    """Newsweb lists no report where it listed some before."""


class ModeSettings(Protocol):
    @property
    def sample_mode(self) -> bool: ...


class ReportSource(Protocol):
    def list_yearly_reports(
        self, issuer_sign: str, *, since: date, today: date
    ) -> list[YearlyReport]: ...

    def fetch_report_file(self, message_id: str, *, issuer_sign: str) -> ReportFile: ...


@dataclass(frozen=True)
class Holding:
    company_id: uuid.UUID
    issuer_sign: str | None  # None: no Oslo price symbol, never looked up
    is_fund: bool


@dataclass
class Tally:
    """Numbers only."""

    stored: int = 0
    refused: int = 0
    errors: Counter[str] = field(default_factory=Counter)


def newsweb_source() -> ReportSource:
    return NewswebFilingProvider()


def read_holdings(session: Session) -> list[Holding]:
    """The companies in the newest snapshot of each account."""
    rows = session.execute(
        select(Company.id, Company.price_symbol, Company.instrument_type)
        .where(Company.id.in_(list(held_quantities(session))))
        .order_by(Company.id)
    )
    return [
        Holding(
            company_id,
            symbol.removesuffix(OSLO_SUFFIX) or None
            if symbol and symbol.endswith(OSLO_SUFFIX)
            else None,
            kind in INSTRUMENT_TYPES and kind != STOCK,
        )
        for company_id, symbol, kind in rows
    ]


def _statements(file: ReportFile) -> list[Statement]:
    page = unpack_report(file.content) if file.packed else file.content
    report = read_report(page)
    return [read_statement(report, year_end) for year_end in report.year_ends]


def _read_one(
    factory: Callable[[], Session],
    source: ReportSource,
    company_id: uuid.UUID,
    issuer_sign: str,
    listed: YearlyReport,
    tally: Tally,
) -> str:
    """Download, read and store one report: read or refused. A refusal is stored too; any other error is
    the caller's."""
    report = Announcement(listed.message_id, listed.url, listed.published_at)
    statements: Sequence[Statement] | None
    digest = ""
    try:
        file = source.fetch_report_file(listed.message_id, issuer_sign=issuer_sign)
        digest = sha256(file.content).hexdigest()
        statements = _statements(file)
    except (ReportRefusedError, ReportUnreadableError):
        statements = None
    fetched_at = datetime.now(UTC)
    stored = False
    with factory() as session:  # opened only now: none is held while Newsweb is asked
        if statements is None:
            store_refusal(session, company_id, report, fetched_at=fetched_at)
        else:
            stored = store_report(
                session,
                company_id,
                report,
                sha256=digest,
                statements=statements,
                fetched_at=fetched_at,
            )
        session.commit()
    if stored:
        tally.stored += 1
        return READ
    tally.refused += 1
    return REFUSED


def _known(factory: Callable[[], Session], company_id: uuid.UUID) -> dict[str, str]:
    with factory() as session:
        return known_reports(session, company_id)


def _read_company(
    factory: Callable[[], Session],
    source: ReportSource,
    company_id: uuid.UUID,
    issuer_sign: str,
    today: date,
    tally: Tally,
) -> Outcome:
    failed = False
    try:
        listed = source.list_yearly_reports(
            issuer_sign, since=today - LOOK_BACK, today=today
        )
        done = _known(factory, company_id)
        if done and not listed:  # they were there before: an odd answer, not a fact
            raise ReportsGoneError
    except Exception as error:  # noqa: BLE001  (one company's failure stops nothing else)
        tally.errors[type(error).__name__] += 1
        return Outcome.FAILED
    for report in reports_to_read(listed, done):
        try:
            done[report.message_id] = _read_one(
                factory, source, company_id, issuer_sign, report, tally
            )
        except Exception as error:  # noqa: BLE001  (nor does one report's)
            tally.errors[type(error).__name__] += 1
            failed = True
    if failed:
        return Outcome.FAILED
    if not listed:
        return Outcome.NO_REPORT
    newest = newest_first(listed)[0].message_id
    return Outcome.READ if done.get(newest) == READ else Outcome.REFUSED


def read_reports(
    factory: Callable[[], Session],
    source: Callable[[], ReportSource],
    holdings: Sequence[Holding],
    today: date,
    tally: Tally,
) -> dict[uuid.UUID, Outcome]:
    """Every held company's outcome, one company after another. The source is made only if one is asked."""
    outcomes: dict[uuid.UUID, Outcome] = {}
    newsweb: ReportSource | None = None
    for h in holdings:
        if h.is_fund:
            outcomes[h.company_id] = Outcome.FUND
        elif h.issuer_sign is None:
            outcomes[h.company_id] = Outcome.NOT_ASKED
        else:
            newsweb = newsweb or source()
            outcomes[h.company_id] = _read_company(
                factory, newsweb, h.company_id, h.issuer_sign, today, tally
            )
    return outcomes


def _to_judge(
    holdings: Sequence[Holding], outcomes: Mapping[uuid.UUID, Outcome]
) -> list[Judged]:
    return [
        Judged(
            h.company_id,
            outcomes[h.company_id],
            f"{h.issuer_sign}{OSLO_SUFFIX}" if h.issuer_sign else None,
        )
        for h in holdings
    ]


def _counts(
    outcomes: Mapping[uuid.UUID, Outcome],
    tally: Tally,
    worth: WorthTally,
    business: BusinessTally,
) -> dict[str, int]:
    by_outcome = Counter(outcomes.values())
    return {
        "companies": len(outcomes),
        **{outcome.value: by_outcome[outcome] for outcome in Outcome},
        "reports_stored": tally.stored,
        "reports_refused": tally.refused,
        **worth.counts(),
        **business.counts(),
        **{f"errors.{name}": n for name, n in sorted(tally.errors.items())},
    }


def _all_failed(outcomes: Mapping[uuid.UUID, Outcome]) -> bool:
    asked = [o for o in outcomes.values() if o not in (Outcome.FUND, Outcome.NOT_ASKED)]
    return bool(asked) and all(o is Outcome.FAILED for o in asked)


def run(
    factory: Callable[[], Session] | None,
    now: datetime,
    cfg: ModeSettings,
    make_source: Callable[[], ReportSource] = newsweb_source,
    make_splits: Callable[[], SplitSource] = yahoo_splits,
    make_lookup: Callable[[], Lookup] = yahoo_business,
) -> int:
    """One start. 0: done, or nothing to do. 1: every company asked about failed, or the worth step or the
    database did."""
    day = now.astimezone(UTC).date()
    if cfg.sample_mode:
        log.info("%s %s: nothing called or stored, sample mode is on", JOB, day)
        return EXIT_OK
    if factory is None:
        log.error("%s %s: failed, no database configured", JOB, day)
        return EXIT_FAILED
    quiet_noisy_libraries()  # httpx logs each address, issuer sign and all, at INFO
    try:
        with factory() as session:
            if runs.has_run(session, JOB, day):
                log.info("%s %s: no run, already started today", JOB, day)
                return EXIT_OK
            holdings = read_holdings(session)
        tally = Tally()
        outcomes = read_reports(factory, make_source, holdings, day, tally)
        failed = _all_failed(outcomes)
        worth = WorthTally()
        if not failed:
            try:
                worth = judge_worth(
                    factory, _to_judge(holdings, outcomes), make_splits, day
                )
            except Exception as error:  # noqa: BLE001  (the reports stay; the run says it failed)
                tally.errors[type(error).__name__] += 1
                failed = True
        tally.errors.update(worth.errors)
        business = look_up_businesses(factory, make_lookup, oslo_time(now).date())
        tally.errors.update(business.errors)
        counts = _counts(outcomes, tally, worth, business)
        outcome = runs.FAILED if failed else runs.OK
        with factory() as session:
            runs.record(
                session,
                JOB,
                day,
                SLOT,
                started_at=now,
                finished_at=datetime.now(UTC),
                outcome=outcome,
                counts=counts,
            )
            session.commit()
    except Exception as error:  # noqa: BLE001  (reports already stored stay)
        log.error("%s %s: failed, %s", JOB, day, type(error).__name__)
        return EXIT_FAILED
    text = " ".join(f"{key}={n}" for key, n in counts.items())
    log.info("%s %s: %s, %s", JOB, day, outcome, text)
    return EXIT_OK if outcome == runs.OK else EXIT_FAILED
