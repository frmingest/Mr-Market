"""S503-T3: the worth step after the weekend job, on throw-away SQLite. No network, made-up names (D-009).

Criteria: S503-AC5 (stored half), AC7, AC8 (stored half), AC9, AC12 and AC13 (log half).
"""

from __future__ import annotations

import logging
from datetime import UTC, date, datetime
from decimal import Decimal

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.engine.tables import worth_reasons_v1 as why
from app.facts.filings import worth_store
from app.facts.filings.extraction.ifrs_statement import Statement, StatementLine
from app.facts.filings.store import Announcement, store_report
from app.jobs import worth_step
from app.models.world_facts import Company, FinancialFact, PricePoint, WorthRange
from app.providers.base import MarketDataUnavailableError, SplitEvent
from app.world.gather import gather_inputs
from tests.integration.newsweb_town import (
    AMERICAN,
    DEMO1,
    DEMO2,
    PIP,
    SATURDAY,
    SUNDAY,
    Listed,
    Newsweb,
    Splits,
    hold,
    job_rows,
    packed,
    page,
    run,
)
from tests.integration.price_job_helpers import count, factory, no_outside_call
from tests.worth_years import BANK_LINES, STEADY, lines

__all__ = ["factory", "no_outside_call"]  # fixtures used by name

SPRING = date(2026, 4, 17)
NEXT_WEEK = SATURDAY.replace(day=9)
D = Decimal
Rows = list[tuple[date, tuple[str, ...] | str]]


def announced(message_id: int, published: date = SPRING) -> Announcement:
    at = datetime(published.year, published.month, published.day, 7, 30, tzinfo=UTC)
    return Announcement(
        str(message_id), f"https://newsweb.oslobors.no/message/{message_id}", at
    )


def filed(year: int, figures: dict, *, bank: bool | None = False) -> Statement:
    """A year's lines as S407 stores them; S503's helper has no total assets of its own."""
    read = {
        name: StatementLine(x.value, x.decimals, x.how, x.currency)
        for name, x in figures.items()
    }
    read["total_assets"] = StatementLine(D(9_000_000_000), -6, "tag", "NOK")
    return Statement(date(year, 12, 31), "NOK", read, bank)


def store_years(
    factory: sessionmaker[Session],
    message_id: int,
    *statements: Statement,
    ticker: str = "PIP",
    published: date = SPRING,
) -> None:
    with factory() as s:
        company = s.scalars(select(Company).where(Company.ticker == ticker)).one()
        assert store_report(
            s,
            company.id,
            announced(message_id, published),
            sha256="ab" * 32,
            statements=statements,
            fetched_at=datetime(2026, 4, 18, tzinfo=UTC),
        )
        s.commit()


def steady(factory: sessionmaker[Session]) -> Newsweb:
    """PIP's five years of S503-AC1, stored earlier; Newsweb still lists the report."""
    hold(factory, PIP)
    years = [filed(2025 - i, lines(e)) for i, e in enumerate(reversed(STEADY))]
    store_years(factory, 500, *years)
    return Newsweb([Listed(500, "PIP", SPRING, b"already read")])


def stored(factory: sessionmaker[Session], ticker: str = "PIP") -> Rows:
    """Day, then the range or the reason, oldest first."""
    with factory() as s:
        rows = s.scalars(
            select(WorthRange)
            .join(Company, Company.id == WorthRange.company_id)
            .where(Company.ticker == ticker)
            .order_by(WorthRange.as_of)
        )
        return [
            (
                r.as_of,
                r.reason
                or tuple(f"{x.normalize():f}" for x in (r.low, r.middle, r.high) if x),
            )
            for r in rows
        ]


AC1 = ("15", "17", "19.2")


# S503-AC7 ---------------------------------------------------------------------------------


def test_s503_ac7_one_row_a_run_day(factory: sessionmaker[Session]) -> None:
    newsweb = steady(factory)
    assert run(factory, newsweb) == 0
    assert run(factory, newsweb, NEXT_WEEK) == 0
    assert stored(factory) == [(date(2026, 5, 2), AC1), (date(2026, 5, 9), AC1)]
    with factory() as s:
        row = s.scalars(select(WorthRange)).first()
        assert row is not None
        assert (row.rule_version, row.year_end) == ("worth_v1", date(2025, 12, 31))
        assert (row.currency, row.split_factor) == ("NOK", D(1))
        assert row.source == worth_store.SOURCE
    counts = job_rows(factory)[0].counts
    assert (counts["worth_ranges"], counts["worth_reasons"]) == (1, 0)


def test_s503_ac7_a_rerun_that_day_adds_nothing(factory: sessionmaker[Session]) -> None:
    newsweb = steady(factory)
    assert run(factory, newsweb) == 0
    with factory() as s:
        (holding,) = worth_step_companies(s)
    tally = worth_step.judge_worth(factory, [holding], Splits, date(2026, 5, 2))
    assert (tally.ranges, tally.reasons, tally.not_judged) == (0, 0, 0)
    assert len(stored(factory)) == 1


def worth_step_companies(session: Session) -> list[worth_step.Judged]:
    return [
        worth_step.Judged(c.id, worth_step.Outcome.READ, c.price_symbol)
        for c in session.scalars(select(Company))
    ]


def test_s503_ac7_every_company_without_a_range_gets_its_reason(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP, DEMO1, DEMO2, AMERICAN, funds=("DEMO1",))
    newsweb = Newsweb([Listed(500, "PIP", SPRING, packed(page(2025, 2024)))])
    splits = Splits()
    assert run(factory, newsweb, splits=splits) == 0
    day = date(2026, 5, 2)
    assert stored(factory, "DEMO1") == [(day, why.FUND)]
    assert stored(factory, "DEMO2") == [(day, why.NO_REPORT)]
    assert stored(factory, "DEMO-3") == [(day, why.NOT_ASKED)]
    # the made-up report has no capital spending and no payments: read, and not enough
    assert stored(factory) == [(day, why.NEWEST_NOT_FULL)]
    assert splits.asked == ["PIP.OL"], "once a company, and only one with a report"
    assert job_rows(factory)[0].counts["worth_reasons"] == 4


def test_s503_ac7_a_bank_is_judged_as_a_bank(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP)
    years = [filed(y, BANK_LINES, bank=True) for y in (2025, 2024, 2023)]
    store_years(factory, 500, *years)
    newsweb = Newsweb([Listed(500, "PIP", SPRING, b"already read")])
    assert run(factory, newsweb) == 0
    assert stored(factory) == [(date(2026, 5, 2), ("100", "127", "153"))]


# S503-AC8 ---------------------------------------------------------------------------------


def test_s503_ac8_reason_row_wins(factory: sessionmaker[Session]) -> None:
    newsweb = steady(factory)
    assert run(factory, newsweb) == 0
    assert shown_of(factory, "Pip's Lemonade", date(2026, 5, 3)) is not None
    store_years(
        factory, 501, filed(2025, lines("-5")), published=date(2026, 5, 5)
    )  # a corrected report shows a loss
    newsweb.reports.append(Listed(501, "PIP", date(2026, 5, 5), b"already read"))
    assert run(factory, newsweb, NEXT_WEEK) == 0
    assert stored(factory) == [
        (date(2026, 5, 2), AC1),
        (date(2026, 5, 9), why.NEWEST_A_LOSS),
    ]
    assert shown_of(factory, "Pip's Lemonade", date(2026, 5, 10)) is None


def test_s503_ac8_a_report_past_its_age_ends_the_range(
    factory: sessionmaker[Session],
) -> None:
    newsweb = steady(factory)
    last, after = (datetime(2027, *d, 6, tzinfo=UTC) for d in ((6, 30), (7, 1)))
    assert run(factory, newsweb, last) == 0
    assert run(factory, newsweb, after) == 0
    assert [x for _, x in stored(factory)] == [AC1, why.too_old(date(2025, 12, 31))]


@pytest.mark.parametrize("case", ["splits", "refused", "newsweb"])
def test_s503_ac8_a_report_past_its_age_ends_the_range_whatever_fails(
    factory: sessionmaker[Session], case: str
) -> None:
    newsweb = steady(factory)
    hold(factory, PIP, DEMO1)
    splits = Splits()
    if case == "splits":
        splits.error = MarketDataUnavailableError("no answer")
    elif case == "refused":
        newsweb.reports.append(Listed(501, "PIP", date(2027, 5, 5), b"broken"))
    else:
        newsweb.down_for = {"PIP"}
    assert (
        run(factory, newsweb, datetime(2027, 7, 1, 6, tzinfo=UTC), splits=splits) == 0
    )
    assert stored(factory) == [(date(2027, 7, 1), why.too_old(date(2025, 12, 31)))]
    with factory() as s:
        company = select(Company.id).where(Company.ticker == "PIP").scalar_subquery()
        row = s.scalars(
            select(WorthRange).where(WorthRange.company_id == company)
        ).one()
        assert (row.rule_version, row.source) == ("worth_v1", worth_store.SOURCE)
        assert (row.year_end, row.currency) == (date(2025, 12, 31), None)


# S503-AC9 ---------------------------------------------------------------------------------


@pytest.mark.parametrize("case", ["newsweb", "splits", "refused"])
def test_s503_ac9_failure_keeps_old_date(
    factory: sessionmaker[Session], case: str
) -> None:
    newsweb = steady(factory)
    hold(factory, PIP, DEMO1)  # one that works, so the run goes on to the worth step
    assert run(factory, newsweb) == 0
    splits = Splits()
    if case == "newsweb":
        newsweb.down_for = {"PIP"}
    elif case == "splits":
        splits.error = MarketDataUnavailableError("no answer for PIP.OL")
    else:
        newsweb.reports.append(Listed(501, "PIP", date(2026, 5, 5), b"broken"))
    assert run(factory, newsweb, NEXT_WEEK, splits=splits) == 0
    assert stored(factory) == [(date(2026, 5, 2), AC1)]
    kept = shown_of(factory, "Pip's Lemonade", date(2026, 5, 10))
    assert kept.as_of == date(2026, 5, 2)
    counts = job_rows(factory)[1].counts
    assert (counts["worth_not_judged"], counts["worth_reasons"]) == (1, 1)


def shown_of(factory: sessionmaker[Session], name: str, day: date):
    with factory() as s:
        companies = gather_inputs(s, day).companies
    return next(c.worth_range for c in companies if c.name == name)


def test_s503_ac9_a_worth_step_that_breaks_keeps_the_reports(
    factory: sessionmaker[Session], monkeypatch: pytest.MonkeyPatch
) -> None:
    hold(factory, PIP, DEMO1)
    newsweb = Newsweb([Listed(500, "PIP", SPRING, packed(page(2025, 2024)))])
    real, seen = worth_step.store_worth, []

    def second_fails(*args: object) -> bool:
        seen.append(1)
        if len(seen) == 2:
            raise RuntimeError("the disk is full")
        return real(*args)  # type: ignore[arg-type]

    monkeypatch.setattr(worth_step, "store_worth", second_fails)
    assert run(factory, newsweb) == 1
    assert count(factory, FinancialFact) > 0 and count(factory, WorthRange) == 0
    row = job_rows(factory)[0]
    assert (row.outcome, row.counts["errors.RuntimeError"]) == ("failed", 1)


def test_s503_ac9_odd_figures_stop_one_company_only(
    factory: sessionmaker[Session],
) -> None:
    """A worth no column can hold: not stored, and the next company is still judged."""
    tiny = lines("10", shares=lines("10")["shares"].__class__(D("1E-10"), None, 0))
    hold(factory, PIP, DEMO1)
    store_years(factory, 500, *(filed(y, tiny) for y in (2025, 2024, 2023)))
    newsweb = Newsweb([Listed(500, "PIP", SPRING, b"already read")])
    assert run(factory, newsweb) == 0
    assert stored(factory) == [] and len(stored(factory, "DEMO1")) == 1


# S503-AC5 ---------------------------------------------------------------------------------


def test_s503_ac5_two_prices_same_rows(factory: sessionmaker[Session]) -> None:
    newsweb = steady(factory)
    for now, price in ((SATURDAY, "1"), (SUNDAY, "900")):
        with factory() as s:
            company = s.scalars(select(Company)).one()
            s.add(
                PricePoint(
                    company_id=company.id,
                    as_of=now.date(),
                    value=D(price),
                    currency="NOK",
                    source="made up",
                )
            )
            s.commit()
        assert run(factory, newsweb, now) == 0
    assert [x for _, x in stored(factory)] == [AC1, AC1]


# S503-AC12 --------------------------------------------------------------------------------


def test_s503_ac12_split_after_and_before(factory: sessionmaker[Session]) -> None:
    newsweb = steady(factory)

    def two_for_one(day: date) -> Splits:
        at = datetime(day.year, day.month, day.day, tzinfo=UTC)
        return Splits(PIP=[SplitEvent(at, D(2))])

    assert run(factory, newsweb, splits=two_for_one(date(2025, 6, 2))) == 0
    after = two_for_one(date(2026, 3, 2))
    assert run(factory, newsweb, SUNDAY, splits=after) == 0
    assert [x for _, x in stored(factory)] == [AC1, ("7.52", "8.5", "9.6")]
    with factory() as s:
        rows = s.scalars(select(WorthRange).order_by(WorthRange.as_of))
        assert [r.split_factor for r in rows] == [D(1), D(2)]


# S503-AC13 --------------------------------------------------------------------------------


def test_s503_ac13_logs_name_nothing(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture
) -> None:
    newsweb = steady(factory)
    hold(factory, PIP, DEMO1, AMERICAN)
    splits = Splits()
    with caplog.at_level(logging.DEBUG):
        assert run(factory, newsweb, splits=splits) == 0
        splits.error = MarketDataUnavailableError("no answer for PIP.OL")
        assert run(factory, newsweb, SUNDAY, splits=splits) == 0
    told = caplog.text + str([r.counts for r in job_rows(factory)])
    assert "worth_ranges=1" in told and "errors.MarketDataUnavailableError" in told
    for secret in ("PIP", "Pip", "DEMO", "Made Up", "NOK", "17", "report is", "profit"):
        assert secret not in told.replace(str(SATURDAY.date()), ""), secret


def test_s503_ac13_yahoos_own_log_is_silenced(caplog: pytest.LogCaptureFixture) -> None:
    logger = logging.getLogger("yfinance")
    before = logger.level
    try:
        logger.setLevel(logging.INFO)
        worth_step.yahoo_splits()  # asks nothing yet
        logger.critical("PIP.OL: possibly delisted")
        assert caplog.text == ""
    finally:
        logger.setLevel(before)


# The table --------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "columns",
    [
        {},
        {"low": D(1), "middle": D(2), "high": D(3)},
        {"low": D(1), "middle": D(2), "high": D(3), "currency": "NOK", "reason": "x"},
        {"currency": "NOK", "reason": "x"},
    ],
    ids=["neither", "no currency", "both", "a reason with a currency"],
)
def test_s503_ac8_a_row_is_a_range_or_a_reason(
    factory: sessionmaker[Session], columns: dict
) -> None:
    hold(factory, PIP)
    with factory() as s:
        company = s.scalars(select(Company)).one()
        s.add(
            WorthRange(
                company_id=company.id,
                as_of=SPRING,
                source="made up",
                rule_version="worth_v1",
                **columns,
            )
        )
        with pytest.raises(IntegrityError):
            s.flush()
