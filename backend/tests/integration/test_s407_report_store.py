"""S407-T4: a report's lines and the wall lines from it, in the database. Made-up company PIP (D-009)."""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.engine.world_rules.wall_lines_v1 import WALL_KINDS
from app.facts.filings import store
from app.facts.filings.extraction.ifrs_statement import Statement, StatementLine
from app.facts.filings.store import (
    Announcement,
    filing_for_each_year,
    known_reports,
    store_refusal,
    store_report,
)
from app.models import Base
from app.models.filings import Filing, FilingLine
from app.models.world_facts import Company, FinancialFact

Y25, Y24, Y23 = date(2025, 12, 31), date(2024, 12, 31), date(2023, 12, 31)
SPRING = datetime(2026, 4, 1, 8, tzinfo=UTC)
FETCHED = datetime(2026, 4, 4, 6, tzinfo=UTC)
HASH = "ab" * 32


@pytest.fixture()
def db() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session


@pytest.fixture()
def pip(db: Session) -> uuid.UUID:
    return company(db, "PIP")


def company(db: Session, ticker: str) -> uuid.UUID:
    made_up = Company(name=f"Made-up {ticker}", ticker=ticker, currency="NOK")
    db.add(made_up)
    db.flush()
    return made_up.id


def listed(message_id: str, days_later: int = 0) -> Announcement:
    url = f"https://newsweb.oslobors.no/message/{message_id}"
    return Announcement(message_id, url, SPRING + timedelta(days=days_later))


def year(
    end: date, profit: int, *, without: str = "", currency: str | None = "NOK"
) -> Statement:
    """AC2's figures with another operating profit."""
    figures = {
        "borrowings": 230,
        "cash": 50,
        "operating_profit": profit,
        "depreciation_and_impairment": 30,
        "living_stock_gains": 0,
        "interest_expense": 10,
        "total_equity": 400,
        "total_assets": 1000,
        "shares": 7,
    }
    lines = {
        name: StatementLine(
            Decimal(value), -6, "tag", None if name == "shares" else currency
        )
        for name, value in figures.items()
        if name != without
    }
    return Statement(
        end, currency, lines if currency else {}, False if currency else None
    )


def save(
    db: Session, to: uuid.UUID, report: Announcement, *statements: Statement
) -> bool:
    stored = store_report(
        db, to, report, sha256=HASH, statements=statements, fetched_at=FETCHED
    )
    db.commit()
    return stored


def walls(db: Session, of: uuid.UUID, end: date) -> dict[str, Decimal | None]:
    rows = db.scalars(
        select(FinancialFact).where(
            FinancialFact.company_id == of, FinancialFact.as_of == end
        )
    ).all()
    assert len(rows) in (0, len(WALL_KINDS))
    assert len({row.source for row in rows}) <= 1, "one year, one report"
    return {row.kind: row.value for row in rows}


def said(db: Session, message_id: str) -> dict[tuple[date, str], Decimal]:
    rows = db.execute(
        select(FilingLine.year_end, FilingLine.line, FilingLine.value)
        .join(Filing, Filing.id == FilingLine.filing_id)
        .where(Filing.message_id == message_id)
    )
    return {(end, line): value for end, line, value in rows}


def test_s407_ac8_a_report_is_stored_with_both_its_years(db: Session, pip: uuid.UUID):
    assert save(db, pip, listed("500"), year(Y25, 70), year(Y24, 60))
    filing = db.scalars(select(Filing)).one()
    assert (filing.message_id, filing.sha256, filing.outcome) == ("500", HASH, "read")
    assert filing.url == "https://newsweb.oslobors.no/message/500"
    assert (filing.year_end, filing.currency) == (Y25, "NOK")
    assert filing.reader_version == "ifrs_lines_v1+tax_lines_v1"
    assert walls(db, pip, Y25) == {
        "net_debt": 180,
        "ebitda": 100,
        "interest_cover": 7,
        "no_interest_paid": 0,
        "equity": 400,
        "total_assets": 1000,
        "bank_or_insurer": 0,
    }
    assert walls(db, pip, Y24)["ebitda"] == 90
    shares = db.scalars(select(FilingLine).where(FilingLine.line == "shares")).first()
    assert shares is not None
    assert (shares.value, shares.currency, shares.decimals, shares.how) == (
        7,
        None,
        -6,
        "tag",
    )
    source = db.scalars(select(FinancialFact.source).distinct()).all()
    assert source == ["newsweb:500"]


def test_s407_ac5_a_missing_line_is_stored_as_unknown(db: Session, pip: uuid.UUID):
    this_year = year(Y25, 70, without="depreciation_and_impairment")
    save(db, pip, listed("500"), this_year, year(Y24, 60))
    now = walls(db, pip, Y25)
    assert set(now) == set(WALL_KINDS)
    assert now["ebitda"] is None and now["net_debt"] == 180
    assert walls(db, pip, Y24)["ebitda"] == 90
    assert (Y25, "depreciation_and_impairment") not in said(db, "500")


def test_s407_ac8_newest_report_wins(db: Session, pip: uuid.UUID):
    save(db, pip, listed("100", -365), year(Y24, 60), year(Y23, 50))
    before = said(db, "100")
    save(db, pip, listed("200"), year(Y25, 70), year(Y24, 55))
    assert [walls(db, pip, y)["ebitda"] for y in (Y25, Y24, Y23)] == [100, 85, 80]
    save(db, pip, listed("201", 9), year(Y25, 71), year(Y24, 56))
    assert [walls(db, pip, y)["ebitda"] for y in (Y25, Y24, Y23)] == [101, 86, 80]
    chosen = filing_for_each_year(db, pip)
    assert {y: f.message_id for y, f in chosen.items()} == {
        Y25: "201",
        Y24: "201",
        Y23: "100",
    }
    assert said(db, "100") == before, "an older report's lines stay"
    assert said(db, "200")[(Y25, "operating_profit")] == 70


def test_s407_ac8_the_order_of_reading_does_not_matter(db: Session, pip: uuid.UUID):
    save(db, pip, listed("201", 9), year(Y25, 71), year(Y24, 56))
    save(db, pip, listed("200"), year(Y25, 70), year(Y24, 55))
    save(db, pip, listed("100", -365), year(Y24, 60), year(Y23, 50))
    assert [walls(db, pip, y)["ebitda"] for y in (Y25, Y24, Y23)] == [101, 86, 80]


def test_s407_ac8_a_year_without_one_clear_line_still_belongs_to_the_newest(
    db: Session, pip: uuid.UUID
):
    unclear = year(Y25, 70, currency=None)
    save(db, pip, listed("201", 9), unclear)
    assert set(walls(db, pip, Y25).values()) == {None}
    save(db, pip, listed("200"), year(Y25, 70))
    assert walls(db, pip, Y25)["ebitda"] is None
    assert filing_for_each_year(db, pip)[Y25].message_id == "201"


def test_s407_ac8_companies_do_not_touch_each_other(db: Session, pip: uuid.UUID):
    demo = company(db, "DEMO-1")
    save(db, pip, listed("200"), year(Y25, 70))
    save(db, demo, listed("300", 5), year(Y25, 10))
    assert walls(db, pip, Y25)["ebitda"] == 100
    assert walls(db, demo, Y25)["ebitda"] == 40
    assert set(filing_for_each_year(db, pip)) == {Y25}
    assert known_reports(db, pip) == {"200": "read"}


def test_s407_ac12_a_refused_report_leaves_no_line_and_is_known(
    db: Session, pip: uuid.UUID
):
    save(db, pip, listed("200"), year(Y25, 70))
    store_refusal(db, pip, listed("201", 9), fetched_at=FETCHED)
    db.commit()
    refused = db.scalars(select(Filing).where(Filing.message_id == "201")).one()
    assert refused.outcome == "refused"
    assert (refused.sha256, refused.year_end, refused.currency) == (None, None, None)
    assert said(db, "201") == {}
    assert walls(db, pip, Y25)["ebitda"] == 100
    assert known_reports(db, pip) == {"200": "read", "201": "refused"}


def test_s407_ac12_a_report_that_covers_no_year_is_refused(db: Session, pip: uuid.UUID):
    assert not save(db, pip, listed("200"), year(date(2026, 12, 31), 70))
    assert not save(db, pip, listed("202"))
    assert {f.outcome for f in db.scalars(select(Filing))} == {"refused"}
    assert db.scalars(select(FinancialFact)).all() == []


def test_s407_ac12_new_reading_rules_read_the_same_report_again(
    db: Session, pip: uuid.UUID, monkeypatch: pytest.MonkeyPatch
):
    save(db, pip, listed("200"), year(Y25, 70))
    with pytest.raises(IntegrityError):
        save(db, pip, listed("200"), year(Y25, 70))
    db.rollback()
    monkeypatch.setattr(store, "READER_VERSION", "ifrs_lines_v2")
    assert known_reports(db, pip) == {}
    save(db, pip, listed("200"), year(Y25, 75))
    assert walls(db, pip, Y25)["ebitda"] == 105
    assert filing_for_each_year(db, pip)[Y25].reader_version == "ifrs_lines_v2"


def test_s407_ac12_a_later_refusal_does_not_hide_the_report_that_was_read(
    db: Session, pip: uuid.UUID, monkeypatch: pytest.MonkeyPatch
):
    save(db, pip, listed("200"), year(Y25, 70))
    monkeypatch.setattr(store, "READER_VERSION", "ifrs_lines_v2")
    store_refusal(db, pip, listed("200"), fetched_at=FETCHED)
    db.commit()
    assert walls(db, pip, Y25)["ebitda"] == 100
    assert filing_for_each_year(db, pip)[Y25].outcome == "read"


def test_s407_ac12_a_year_the_new_rules_no_longer_find_is_unknown(
    db: Session, pip: uuid.UUID, monkeypatch: pytest.MonkeyPatch
):
    save(db, pip, listed("100", -365), year(Y23, 50))
    save(db, pip, listed("200"), year(Y25, 70), year(Y24, 60))
    monkeypatch.setattr(store, "READER_VERSION", "ifrs_lines_v2")
    save(db, pip, listed("200"), year(Y25, 75))
    assert walls(db, pip, Y25)["ebitda"] == 105
    assert set(walls(db, pip, Y24).values()) == {None}
    assert walls(db, pip, Y23)["ebitda"] == 80


def test_s407_ac5_a_sum_too_big_to_store_is_left_out(db: Session, pip: uuid.UUID):
    save(db, pip, listed("200"), year(Y25, 10**18))
    assert (Y25, "operating_profit") not in said(db, "200")
    assert (Y25, "cash") in said(db, "200")
    assert walls(db, pip, Y25)["ebitda"] is None
