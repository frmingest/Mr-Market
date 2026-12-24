"""S905-T5 on the live kind of database: what SQLite cannot show (one moment, every digit, links, the lock).

Set MY_DATA_TEST_DATABASE_URL to a throw-away database after `alembic upgrade head`; without it these are skipped.
They empty every table, so any address but this machine's is refused.
"""

from __future__ import annotations

import os
import threading
from collections.abc import Iterator
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, event, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, sessionmaker

from app.models import Base
from app.records.my_data import store
from app.records.my_data.kinds import KINDS, tables_of
from tests.my_data_helpers import OCTETS, URL, Town, fill, open_town, rows_for

ADDRESS = os.environ.get("MY_DATA_TEST_DATABASE_URL", "")
CONFIRM = URL + "?confirm=true"
EVERY_DIGIT = Decimal("123456789012345678.0123456789")

pytestmark = pytest.mark.skipif(not ADDRESS, reason="no Postgres address given")


def _empty(factory: sessionmaker[Session]) -> None:
    with factory() as db:
        for table in reversed(Base.metadata.sorted_tables):
            if KINDS[table.name] != "not_created":
                db.execute(table.delete())
        db.commit()


@pytest.fixture()
def factory() -> Iterator[sessionmaker[Session]]:
    if make_url(ADDRESS).host not in {"localhost", "127.0.0.1"}:
        pytest.fail("these tests empty the database: localhost only")
    engine = create_engine(ADDRESS)
    made = sessionmaker(bind=engine)
    _empty(made)
    yield made
    _empty(made)
    engine.dispose()


@pytest.fixture()
def town(factory: sessionmaker[Session]) -> Iterator[Town]:
    with open_town(factory=factory) as t:
        yield t


def test_s905_ac6_there_and_back_on_postgres(town: Town) -> None:
    fill(town.factory)
    with town.factory() as db:
        db.execute(text("update positions set quantity = :q"), {"q": EVERY_DIGIT})
        db.commit()
    before = town.dump()
    first = town.client.get(URL)
    assert str(EVERY_DIGIT) in first.text
    assert town.client.delete(CONFIRM).status_code == 200
    r = town.client.post(CONFIRM, content=first.content, headers=OCTETS)
    assert (r.status_code, r.json()["outcome"]) == (200, "restored")
    assert town.dump() == before
    assert town.client.get(URL).json()["tables"] == first.json()["tables"]


def test_s905_ac1_one_moment(factory: sessionmaker[Session]) -> None:
    """A job stores a rate and a run while the copy is being read: neither may be in it."""
    late = [t for t in tables_of("game") if t.name in {"fx_rates", "job_runs"}]
    wrote = []

    def write_beside(conn, cursor, statement, parameters, context, many):  # type: ignore[no-untyped-def]
        if statement.lstrip().startswith("SELECT") and not wrote:
            wrote.append(True)
            with factory() as other:
                for table in late:
                    other.execute(table.insert(), rows_for(table)[:1])
                other.commit()

    engine = factory.kw["bind"]
    with factory() as session:
        event.listen(engine, "after_cursor_execute", write_beside)
        try:
            rows = store.read_everything(session)
        finally:
            event.remove(engine, "after_cursor_execute", write_beside)
    assert wrote
    assert all(rows[t.name] == [] for t in late)
    with factory() as session:  # and the next copy has them
        rows = store.read_everything(session)
        assert all(rows[t.name] for t in late)


def test_s905_ac5_a_row_added_during_a_delete_rolls_it_back(town: Town) -> None:
    """A price stored after the prices were deleted still points to its company: nothing is deleted."""
    fill(town.factory)
    before = town.dump()
    price = next(t for t in tables_of("mine") if t.name == "price_points")
    late = {k: v for k, v in rows_for(price)[0].items() if k != "id"}
    late["as_of"] = late["as_of"].replace(year=2020)

    def store_a_price(conn, cursor, statement, parameters, context, many):  # type: ignore[no-untyped-def]
        if statement.startswith("DELETE FROM price_points"):
            with town.factory() as other:
                other.execute(price.insert(), late)
                other.commit()

    event.listen(town.engine, "after_cursor_execute", store_a_price)
    r = town.client.delete(CONFIRM)
    event.remove(town.engine, "after_cursor_execute", store_a_price)
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    after = town.dump()
    assert len(after.pop("price_points")) == len(before.pop("price_points")) + 1
    assert after == before


def test_s905_ac5_one_change_at_a_time(factory: sessionmaker[Session]) -> None:
    with factory() as first, factory() as second:
        store.take_lock(first)
        second.execute(text("set local lock_timeout = '200ms'"))
        with pytest.raises(OperationalError):
            store.take_lock(second)
        second.rollback()
        done = threading.Event()

        def wait() -> None:
            with factory() as third:
                store.take_lock(third)
                done.set()

        waiting = threading.Thread(target=wait, daemon=True)
        waiting.start()
        assert not done.wait(0.3)
        first.rollback()  # the lock goes with the transaction
        assert done.wait(5)
        waiting.join(5)
