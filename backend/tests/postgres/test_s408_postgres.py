"""S408-T4 on the live kind of database: two asks and two helpers at once (S408-AC5, S408-AC9).

Set MY_DATA_TEST_DATABASE_URL to a throw-away database after `alembic upgrade head`; without it these are skipped.
They empty every table, so any address but this machine's is refused. Companies and figures are made up.
"""

from __future__ import annotations

import os
import threading
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.models import Base
from app.models.genie import GenieReading
from app.records import genie
from app.records.my_data.kinds import KINDS
from tests.api.library_town import hold, report, year
from tests.api.test_s404_holdings_route import Town

ADDRESS = os.environ.get("MY_DATA_TEST_DATABASE_URL", "")
TODAY = date(2026, 12, 7)
NOW = datetime(2026, 12, 7, 12, tzinfo=UTC)
MODEL = "qwen3:14b"

pytestmark = pytest.mark.skipif(not ADDRESS, reason="no Postgres address given")


def _empty(factory: sessionmaker[Session]) -> None:
    with factory() as db:
        for table in reversed(Base.metadata.sorted_tables):
            if KINDS[table.name] != "not_created":
                db.execute(table.delete())
        db.commit()


@pytest.fixture()
def town() -> Iterator[Town]:
    if make_url(ADDRESS).host not in {"localhost", "127.0.0.1"}:
        pytest.fail("these tests empty the database: localhost only")
    engine = create_engine(ADDRESS)
    made = sessionmaker(bind=engine)
    _empty(made)
    yield Town(made, None)  # type: ignore[arg-type]
    _empty(made)
    engine.dispose()


def two_companies(t: Town) -> list[Any]:
    ids = hold(t, "Pip's Lemonade", "Plum Ferry")
    for n, company in enumerate(ids.values()):
        out = datetime(2026, 3, 20, 7, tzinfo=UTC)
        report(t, company, f"10{n}", out, year(date(2025, 12, 31)))
    return list(ids.values())


def beside(work: Callable[[Session], object], t: Town) -> tuple[threading.Thread, list]:
    got: list[object] = []

    def run() -> None:
        with t.factory() as db:
            got.append(work(db))
            db.commit()

    thread = threading.Thread(target=run, daemon=True)
    thread.start()
    return thread, got


def test_s408_ac5_two_asks_at_once_ask_once_on_postgres(town: Town) -> None:
    company = two_companies(town)[0]
    with town.factory() as first:
        assert genie.ask_one(first, company, TODAY, NOW) == "asked"
        second, got = beside(lambda db: genie.ask_one(db, company, TODAY, NOW), town)
        second.join(0.5)
        assert second.is_alive()  # it waits for the company's row
        first.commit()
    second.join(10)
    assert got == ["waiting"]
    with town.factory() as db:
        assert db.scalar(select(func.count()).select_from(GenieReading)) == 1


def test_s408_ac5_two_presses_of_all_at_once_on_postgres(town: Town) -> None:
    two_companies(town)
    with town.factory() as first:
        assert genie.ask_all(first, TODAY, NOW) == 2
        second, got = beside(lambda db: genie.ask_all(db, TODAY, NOW), town)
        second.join(0.5)
        assert second.is_alive()
        first.commit()
    second.join(10)
    assert got == [0]


def test_s408_ac9_two_helpers_never_take_one_wish_on_postgres(town: Town) -> None:
    ids = two_companies(town)
    with town.factory() as db:
        genie.ask_one(db, ids[0], TODAY, NOW)
        genie.ask_one(db, ids[1], TODAY, NOW + timedelta(seconds=1))
        db.commit()
    with town.factory() as first:
        mine = genie.next_wish(first, MODEL, NOW)
        second, got = beside(lambda db: genie.next_wish(db, MODEL, NOW), town)
        second.join(0.5)
        assert second.is_alive()  # it waits to see whether the first keeps the wish
        first.commit()
    second.join(10)
    assert mine is not None and len(got) == 1 and got[0] is not None
    assert got[0].id != mine.id
