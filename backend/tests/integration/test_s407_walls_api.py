"""S407-T7: the walls in the world answer, from stored reports. Made-up companies only (D-009).

Criteria: S407-AC2, S407-AC3, S407-AC4, S407-AC5 and S407-AC13 (API half). Reports go in through the store,
the answer comes out of `GET /api/world`; outside calls are blocked.
"""

from __future__ import annotations

import socket
import uuid
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.facts.filings.extraction.ifrs_statement import Statement, StatementLine
from app.facts.filings.store import Announcement, store_report
from app.main import create_app
from app.models import Base
from app.models.world_facts import (
    Account,
    Company,
    FinancialFact,
    Position,
    PositionSnapshot,
)
from app.world.sources import RealSource, get_world_source
from tests.auth_helpers import make_session, make_settings

NOW = datetime(2026, 5, 4, 12, tzinfo=UTC)
Y25, Y24 = date(2025, 12, 31), date(2024, 12, 31)
COOKIE = "__Host-mm_session"
TODAY = NOW.date()
MILLION = Decimal(1_000_000)
AC2 = {
    "borrowings": 230,
    "cash": 50,
    "operating_profit": 70,
    "depreciation_and_impairment": 30,
    "living_stock_gains": 0,
    "interest_expense": 10,
    "total_equity": 90,
    "total_assets": 1000,
}
NO_REPORT = {
    "value": "unsurveyed",
    "reason": "no yearly report read yet",
    "source": None,
    "as_of": None,
}


@pytest.fixture(autouse=True)
def no_outside_call(monkeypatch: pytest.MonkeyPatch) -> None:
    def refuse(*_a: object, **_k: object) -> None:
        raise AssertionError("an outside call was made")

    monkeypatch.setattr(socket.socket, "connect", refuse)
    monkeypatch.setattr(socket, "create_connection", refuse)


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


Walls = Callable[..., dict[str, dict[str, object]]]


@pytest.fixture()
def walls(factory: sessionmaker[Session]) -> Iterator[Walls]:
    """Each tower's wall by company name, as the signed-in owner gets it on a day."""
    cfg = make_settings()
    app = create_app(cfg, lambda: NOW, db_factory=factory)
    day = [TODAY]

    def source() -> Iterator[RealSource]:
        with factory() as db:
            yield RealSource(db, today=lambda: day[0])

    app.dependency_overrides[get_world_source] = source
    with TestClient(app, base_url="https://testserver") as client:
        with factory() as db:
            client.cookies.set(COOKIE, make_session(db, cfg, now=NOW))

        def get(on: date = TODAY) -> dict[str, dict[str, object]]:
            day[0] = on
            answer = client.get("/api/world")
            assert answer.status_code == 200
            return {t["name"]: t["wall"] for t in answer.json()["towers"]}

        yield get


def hold(
    db: Session, name: str, *, kind: str | None = None, sector: str | None = None
) -> uuid.UUID:
    company = Company(
        name=name, ticker=name, currency="NOK", instrument_type=kind, sector=sector
    )
    account = Account(name=f"Account {name}", cash=Decimal(0), currency="NOK")
    db.add_all([company, account])
    db.flush()
    snap = PositionSnapshot(account_id=account.id, taken_at=NOW, file_hash="0" * 8)
    db.add(snap)
    db.flush()
    db.add(Position(snapshot_id=snap.id, company_id=company.id, quantity=Decimal(1)))
    db.flush()
    return company.id


def statement(
    end: date = Y25, bank: bool | None = False, without: str = "", **changed: int
) -> Statement:
    figures = {**AC2, **changed}
    lines = {
        name: StatementLine(value * MILLION, -6, "tag", "NOK")
        for name, value in figures.items()
        if name != without
    }
    return Statement(end, "NOK", lines, bank)


def report(db: Session, company: uuid.UUID, *years: Statement) -> None:
    listed = Announcement(
        "1", "https://newsweb.oslobors.no/message/1", datetime(2026, 4, 1, tzinfo=UTC)
    )
    assert store_report(
        db, company, listed, sha256="ab" * 32, statements=years, fetched_at=NOW
    )


def test_s407_ac2_brick_wall_from_report(
    factory: sessionmaker[Session], walls: Walls
) -> None:
    with factory.begin() as db:
        report(db, hold(db, "PIP"), statement(), statement(Y24, borrowings=900))
    assert walls()["PIP"] == {
        "value": "brick",
        "reason": "net debt is 1.8x EBITDA (brick: up to 2.5x); interest cover is 7x (3x or more)",
        "source": "stored facts: statement",
        "as_of": "2025-12-31",
    }


def test_s407_ac3_stored_sector_wins(
    factory: sessionmaker[Session], walls: Walls
) -> None:
    """The report's class picks the ladder only when no sector is stored."""
    with factory.begin() as db:
        report(db, hold(db, "PIP"), statement(bank=True))
        report(db, hold(db, "DEMO-1"), statement(bank=False))
        report(db, hold(db, "DEMO-2", sector="Industrials"), statement(bank=True))
        report(db, hold(db, "DEMO-3", sector="Financials"), statement(bank=False))
        report(db, hold(db, "DEMO-4"), statement(bank=None))
    got = walls()
    by_equity = "equity is 9% of assets (brick: 7% or more)"
    assert got["PIP"]["reason"] == got["DEMO-3"]["reason"] == by_equity
    for name in ("DEMO-1", "DEMO-2"):
        assert str(got[name]["reason"]).startswith("net debt is 1.8x EBITDA")
    assert got["DEMO-4"]["value"] == "unsurveyed"
    assert got["DEMO-4"]["reason"] == "sector not stored"


def test_s407_ac4_report_shows_company(
    factory: sessionmaker[Session], walls: Walls
) -> None:
    with factory.begin() as db:
        report(db, hold(db, "PIP", kind=None), statement())
        report(db, hold(db, "DEMO-1", kind="equity_fund"), statement())
    got = walls()
    assert got["PIP"]["value"] == "brick"
    assert got["DEMO-1"]["value"] == "not_applicable", "a stored type wins"


def test_s407_ac4_fund_and_no_report(
    factory: sessionmaker[Session], walls: Walls
) -> None:
    with factory.begin() as db:
        hold(db, "DEMO-1", kind="equity_fund")
        hold(db, "DEMO-2")
        hold(db, "DEMO-3", kind="stock", sector="Industrials")
    got = walls()
    assert got["DEMO-1"]["value"] == "not_applicable"
    assert got["DEMO-2"] == got["DEMO-3"] == NO_REPORT


def test_s407_ac5_older_year_never_borrowed(
    factory: sessionmaker[Session], walls: Walls
) -> None:
    with factory.begin() as db:
        new = statement(without="depreciation_and_impairment")
        report(db, hold(db, "PIP"), new, statement(Y24))
        kinds = {f.kind for f in db.query(FinancialFact).filter_by(as_of=Y24)}
        assert "ebitda" in kinds, "2024 has the figure"
    assert walls()["PIP"] == {
        "value": "unsurveyed",
        "reason": "EBITDA not stored",
        "source": None,
        "as_of": None,
    }


def test_s407_ac13_the_wall_ages_without_a_new_run(
    factory: sessionmaker[Session], walls: Walls
) -> None:
    with factory.begin() as db:
        report(db, hold(db, "PIP"), statement())
        report(db, hold(db, "DEMO-1", kind="bond_fund"), statement())
    last_day = walls(on=date(2027, 6, 30))["PIP"]
    assert (last_day["value"], last_day["as_of"]) == ("brick", "2025-12-31")
    after = walls(on=date(2027, 7, 1))
    assert after["PIP"]["value"] == "unsurveyed"
    assert (
        after["PIP"]["reason"] == "last yearly report is for 2025-12-31, too old"
    ) and after["PIP"]["as_of"] is None
    assert after["DEMO-1"]["value"] == "not_applicable"
