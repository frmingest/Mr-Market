"""S401-T4 (setup, no criterion): the gatherer reads stored rows into the build's own input type.

In-memory SQLite, made-up names only (docs/compliance/made-up-names.txt). No real rows anywhere.
"""

from __future__ import annotations

import socket
from datetime import UTC, date, datetime
from decimal import Decimal, localcontext

import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.models import Base
from app.models.world_facts import (
    WORLD_TABLES,
    Account,
    Company,
    FinancialFact,
    Position,
    PositionSnapshot,
    PricePoint,
    WorthRange,
)
from app.world.build import build_world
from app.world.gather import gather_inputs
from app.world.inputs import WorldInputs
from app.world.sources import RealSource

TODAY = date(2026, 12, 1)
STAMP = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)


@pytest.fixture()
def session(monkeypatch: pytest.MonkeyPatch):
    def refuse(*_a: object, **_k: object) -> None:
        raise AssertionError("outside call")

    monkeypatch.setattr(socket.socket, "connect", refuse)
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    with Session(engine) as s:
        yield s


def add_company(s: Session, ticker: str = "BRACIR", **kw: object) -> Company:
    c = Company(
        name=f"Made Up {ticker}",
        ticker=ticker,
        exchange="XMAD",
        sector=kw.pop("sector", "Industrials"),
        instrument_type="stock",
        currency="NOK",
        **kw,
    )
    s.add(c)
    s.flush()
    return c


def hold(s: Session, c: Company, qty: str, account: Account | None = None, at=STAMP):
    acct = account or Account(name="Made-up account", cash=Decimal(0), currency="NOK")
    s.add(acct)
    s.flush()
    snap = PositionSnapshot(account_id=acct.id, taken_at=at, file_hash="0" * 8)
    s.add(snap)
    s.flush()
    s.add(Position(snapshot_id=snap.id, company_id=c.id, quantity=Decimal(qty)))
    s.flush()
    return acct


def test_world_tables_names_the_seven_tables() -> None:
    assert set(WORLD_TABLES) == {
        "companies",
        "accounts",
        "position_snapshots",
        "positions",
        "price_points",
        "financial_facts",
        "worth_ranges",
    }
    assert set(WORLD_TABLES) <= set(Base.metadata.tables)


def test_money_columns_are_numeric_never_float() -> None:
    from sqlalchemy import Float, Numeric

    for name in WORLD_TABLES:
        for col in Base.metadata.tables[name].columns:
            assert not isinstance(col.type, Float), f"{name}.{col.name}"
    for table, cols in {
        "positions": ["quantity"],
        "price_points": ["value"],
        "financial_facts": ["value"],
        "worth_ranges": ["low", "middle", "high"],
        "accounts": ["cash"],
    }.items():
        for c in cols:
            assert isinstance(Base.metadata.tables[table].c[c].type, Numeric)


def test_empty_database_gives_empty_real_inputs(session: Session) -> None:
    got = gather_inputs(session, TODAY)
    assert isinstance(got, WorldInputs)
    assert got.mode == "real" and got.companies == () and got.judged_on == TODAY
    assert build_world(got).towers == []


def test_a_held_company_with_no_price_stays_unpriced(session: Session) -> None:
    hold(session, add_company(session), "10.5")
    (c,) = gather_inputs(session, TODAY).companies
    assert c.position.quantity == Decimal("10.5")
    assert c.position.price is None and c.position.price_date is None
    assert c.statement is None and c.worth_range is None


def test_unheld_company_has_no_tower(session: Session) -> None:
    add_company(session)
    assert gather_inputs(session, TODAY).companies == ()


def test_sector_none_stays_none(session: Session) -> None:
    hold(session, add_company(session, sector=None), "1")
    assert gather_inputs(session, TODAY).companies[0].sector is None


def test_latest_price_wins_and_keeps_decimal(session: Session) -> None:
    c = add_company(session)
    hold(session, c, "2")
    for d, v in ((date(2026, 11, 20), "9.10"), (date(2026, 11, 30), "9.35")):
        session.add(
            PricePoint(
                company_id=c.id,
                as_of=d,
                value=Decimal(v),
                currency="NOK",
                source="made-up",
            )
        )
    session.flush()
    p = gather_inputs(session, TODAY).companies[0].position
    assert p.price == Decimal("9.35") and isinstance(p.price, Decimal)
    assert p.price_date == date(2026, 11, 30) and p.currency == "NOK"


def test_only_latest_snapshot_per_account_counts(session: Session) -> None:
    c = add_company(session)
    acct = hold(session, c, "100", at=datetime(2026, 11, 1, tzinfo=UTC))
    snap = PositionSnapshot(account_id=acct.id, taken_at=STAMP, file_hash="1" * 8)
    session.add(snap)
    session.flush()
    session.add(Position(snapshot_id=snap.id, company_id=c.id, quantity=Decimal(3)))
    session.flush()
    assert gather_inputs(session, TODAY).companies[0].position.quantity == Decimal(3)


def test_two_accounts_quantities_add_exactly(session: Session) -> None:
    c = add_company(session)
    hold(session, c, "0.1")
    hold(session, c, "0.2")
    assert gather_inputs(session, TODAY).companies[0].position.quantity == Decimal(
        "0.3"
    )


def test_statement_unknown_lines_stay_none_not_zero(session: Session) -> None:
    c = add_company(session)
    hold(session, c, "1")
    session.add_all(
        [
            FinancialFact(
                company_id=c.id,
                kind="net_debt",
                as_of=date(2026, 9, 30),
                value=Decimal(120),
                currency="NOK",
                source="made-up",
            ),
            FinancialFact(
                company_id=c.id,
                kind="ebitda",
                as_of=date(2026, 9, 30),
                value=None,
                currency="NOK",
                source="made-up",
            ),
        ]
    )
    session.flush()
    s = gather_inputs(session, TODAY).companies[0].statement
    assert s is not None
    assert s.net_debt is not None and s.net_debt.value == Decimal(120)
    assert s.ebitda is None and s.equity is None and s.interest_cover is None
    assert s.no_interest_paid is False and s.as_of == date(2026, 9, 30)


def test_statement_as_of_is_oldest_input_and_ratio_has_no_currency(
    session: Session,
) -> None:
    c = add_company(session)
    hold(session, c, "1")
    session.add_all(
        [
            FinancialFact(
                company_id=c.id,
                kind="net_debt",
                as_of=date(2026, 9, 30),
                value=Decimal(1),
                currency="NOK",
                source="m",
            ),
            FinancialFact(
                company_id=c.id,
                kind="interest_cover",
                as_of=date(2026, 6, 30),
                value=Decimal("4.5"),
                currency=None,
                source="m",
            ),
            FinancialFact(
                company_id=c.id,
                kind="no_interest_paid",
                as_of=date(2026, 9, 30),
                value=Decimal(1),
                currency=None,
                source="m",
            ),
        ]
    )
    session.flush()
    s = gather_inputs(session, TODAY).companies[0].statement
    assert s is not None
    assert s.interest_cover == Decimal("4.5") and s.no_interest_paid is True
    assert s.as_of == date(2026, 6, 30)


def test_worth_range_latest_and_absent_is_none(session: Session) -> None:
    c = add_company(session)
    hold(session, c, "1")
    assert gather_inputs(session, TODAY).companies[0].worth_range is None
    for d, m in ((date(2026, 10, 1), "5"), (date(2026, 11, 1), "6")):
        session.add(
            WorthRange(
                company_id=c.id,
                as_of=d,
                low=Decimal(4),
                middle=Decimal(m),
                high=Decimal(9),
                currency="NOK",
                source="m",
                rule_version="v1",
            )
        )
    session.flush()
    w = gather_inputs(session, TODAY).companies[0].worth_range
    assert w is not None and w.middle == Decimal(6) and w.as_of == date(2026, 11, 1)


def test_build_world_works_on_gathered_rows(session: Session) -> None:
    c = add_company(session)
    hold(session, c, "10")
    session.add(
        PricePoint(
            company_id=c.id,
            as_of=date(2026, 11, 30),
            value=Decimal(2),
            currency="NOK",
            source="made-up",
        )
    )
    session.flush()
    world = build_world(gather_inputs(session, TODAY))
    assert world.mode == "real" and len(world.towers) == 1


def test_real_source_reads_with_its_own_day(session: Session) -> None:
    hold(session, add_company(session), "1")
    got = RealSource(session, today=lambda: TODAY).inputs()
    assert got.judged_on == TODAY and len(got.companies) == 1


def test_gather_only_selects(session: Session) -> None:
    hold(session, add_company(session), "1")
    seen: list[str] = []
    event.listen(
        session.get_bind(),
        "before_cursor_execute",
        lambda _c, _cur, stmt, *_a: seen.append(stmt.split()[0].upper()),
    )
    gather_inputs(session, TODAY)
    assert seen and set(seen) == {"SELECT"}


def _fact(
    c: Company,
    kind: str,
    value: str | None,
    currency: str | None,
    as_of=date(2026, 9, 30),
):
    return FinancialFact(
        company_id=c.id,
        kind=kind,
        as_of=as_of,
        value=None if value is None else Decimal(value),
        currency=currency,
        source="made-up",
    )


@pytest.mark.parametrize("stored", ["0", "0.5", "2", None])
def test_no_interest_paid_only_true_for_exactly_one(session: Session, stored) -> None:
    c = add_company(session)
    hold(session, c, "1")
    session.add(_fact(c, "no_interest_paid", stored, None))
    session.flush()
    s = gather_inputs(session, TODAY).companies[0].statement
    assert s is not None and s.no_interest_paid is False


@pytest.mark.parametrize(
    ("stored", "read"), [("1", True), ("0", False), ("2", None), (None, None)]
)
def test_s407_ac3_only_a_stored_one_or_zero_is_a_class(
    session: Session, stored: str | None, read: bool | None
) -> None:
    c = add_company(session)
    hold(session, c, "1")
    session.add(_fact(c, "bank_or_insurer", stored, None))
    session.flush()
    s = gather_inputs(session, TODAY).companies[0].statement
    assert s is not None and s.bank_or_insurer is read


# SQLite keeps Numeric as a float, so the test uses a float-exact value; Postgres is exact.
def test_plain_ignores_ambient_decimal_precision(session: Session) -> None:
    c = add_company(session)
    hold(session, c, "12345678901234.5")
    session.flush()
    with localcontext() as ctx:
        ctx.prec = 10
        got = gather_inputs(session, TODAY).companies[0].position.quantity
    assert got == Decimal("12345678901234.5")


def test_mixed_statement_currencies_use_company_currency_lines_keep_own(
    session: Session,
) -> None:
    c = add_company(session)  # company currency NOK
    hold(session, c, "1")
    session.add_all([_fact(c, "net_debt", "5", "EUR"), _fact(c, "ebitda", "7", "USD")])
    session.flush()
    s = gather_inputs(session, TODAY).companies[0].statement
    assert s is not None and s.currency == "NOK"
    assert s.net_debt is not None and s.net_debt.currency == "EUR"
    assert s.ebitda is not None and s.ebitda.currency == "USD"


def test_duplicate_price_date_is_refused(session: Session) -> None:
    c = add_company(session)
    for _ in range(2):
        session.add(
            PricePoint(
                company_id=c.id,
                as_of=date(2026, 9, 1),
                value=Decimal(1),
                currency="NOK",
                source="m",
            )
        )
    with pytest.raises(IntegrityError):
        session.flush()


def test_duplicate_worth_date_is_refused(session: Session) -> None:
    c = add_company(session)
    for _ in range(2):
        session.add(
            WorthRange(
                company_id=c.id,
                as_of=date(2026, 9, 1),
                low=Decimal(1),
                middle=Decimal(2),
                high=Decimal(3),
                currency="NOK",
                source="m",
                rule_version="v1",
            )
        )
    with pytest.raises(IntegrityError):
        session.flush()


def test_duplicate_fact_kind_date_is_refused_but_other_kind_is_fine(
    session: Session,
) -> None:
    c = add_company(session)
    session.add_all([_fact(c, "net_debt", "1", "NOK"), _fact(c, "ebitda", "1", "NOK")])
    session.flush()
    session.add(_fact(c, "net_debt", "2", "NOK"))
    with pytest.raises(IntegrityError):
        session.flush()


def test_duplicate_snapshot_time_is_refused(session: Session) -> None:
    c = add_company(session)
    acct = hold(session, c, "1")
    session.add(PositionSnapshot(account_id=acct.id, taken_at=STAMP, file_hash="1" * 8))
    with pytest.raises(IntegrityError):
        session.flush()
