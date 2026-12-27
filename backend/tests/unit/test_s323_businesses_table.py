"""S323-T1: the businesses table, migration 0012_businesses and its part in the copy (S323-AC4 and AC13).

Throw-away SQLite; CI and a local Postgres run the same migration. Made-up rows only (D-009).
"""

from __future__ import annotations

import json
import os
import uuid
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import Inspector
from sqlalchemy.exc import IntegrityError

from alembic import command
from app.engine.sectors import SECTORS
from app.models.businesses import Business
from app.models.world_facts import Company
from app.records.my_data.copy_reader import CopyRefused, read_copy
from app.records.my_data.copy_writer import write_copy
from app.records.my_data.kinds import KINDS
from tests.my_data_helpers import (
    OCTETS,
    START,
    URL,
    all_rows,
    open_town,
    sqlite_factory,
)

BACKEND = Path(__file__).resolve().parents[2]
CONFIRM = URL + "?confirm=true"
FIRST = BACKEND / "tests" / "fixtures" / "copy_v1.json"


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Config]:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'b.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    yield Config(str(BACKEND / "alembic.ini"))
    settings_module.get_settings.cache_clear()


def _inspect() -> Inspector:
    return inspect(create_engine(os.environ["DATABASE_URL"]))


def test_s323_ac4_migration_0012_up_down_up_apart_from_companies(cfg: Config) -> None:
    command.upgrade(cfg, "0011")
    companies = [c["name"] for c in _inspect().get_columns("companies")]
    command.upgrade(cfg, "0012_businesses")
    columns = {c["name"]: c["nullable"] for c in _inspect().get_columns("businesses")}
    assert columns == {c.name: c.nullable for c in Business.__table__.columns}
    assert columns == {
        "id": False,
        "company_id": False,
        "looked_up": True,
        "source": True,
        "looked_up_on": True,
        "picked": True,
        "picked_on": True,
    }
    unique = _inspect().get_unique_constraints("businesses")
    assert [u["column_names"] for u in unique] == [["company_id"]]
    # The sector S407-AC3 reads is another column in another table, untouched.
    assert [c["name"] for c in _inspect().get_columns("companies")] == companies
    command.downgrade(cfg, "0011")
    assert "businesses" not in _inspect().get_table_names()
    assert "look_backs" in _inspect().get_table_names()
    command.upgrade(cfg, "head")
    assert "businesses" in _inspect().get_table_names()


@pytest.mark.parametrize(
    "row",
    [
        {"looked_up": "Energy"},  # no source and no day
        {"source": "Yahoo Finance", "looked_up_on": date(2026, 12, 1)},
        {"picked": "Energy"},
        {"picked_on": date(2026, 12, 1)},
    ],
)
def test_s323_ac13_half_a_fact_is_not_stored(row: dict[str, Any]) -> None:
    factory = sqlite_factory()
    with factory() as s:
        company = Company(name="Pip's Lemonade", ticker="PIP", currency="NOK")
        s.add(company)
        s.flush()
        s.add(Business(company_id=company.id, **row))
        with pytest.raises(IntegrityError):
            s.commit()


def test_s323_ac13_businesses_are_the_owners_records() -> None:
    assert KINDS["businesses"] == "mine"


PIP = uuid.UUID(int=7)


def _town_rows() -> dict[str, list[dict[str, Any]]]:
    rows = all_rows()
    looked, picked = rows["businesses"]
    looked.update(
        looked_up="Consumer Staples",
        source="Yahoo Finance",
        looked_up_on=date(2026, 12, 1),
        picked=None,
        picked_on=None,
    )
    picked.update(
        looked_up=None,
        source=None,
        looked_up_on=None,
        picked="Diversified Fund",
        picked_on=date(2026, 12, 2),
    )
    return rows


def test_s323_ac13_copy_delete_bring_back() -> None:
    with open_town() as town:
        with town.factory() as db:
            for name, rows in _town_rows().items():
                if rows:
                    db.execute(Business.metadata.tables[name].insert(), rows)
            db.commit()
        before = town.dump()
        assert len(before["businesses"]) == 2
        copy = town.client.get(URL)
        saved = copy.json()["tables"]["businesses"]
        assert {r["looked_up_on"] for r in saved} == {"2026-12-01", None}
        assert {r["source"] for r in saved} == {"Yahoo Finance", None}
        assert town.client.delete(CONFIRM).status_code == 200
        assert town.dump()["businesses"] == []
        back = town.client.post(CONFIRM, content=copy.content, headers=OCTETS)
        assert back.json()["outcome"] == "restored"
        assert town.dump() == before


@pytest.mark.parametrize("name", SECTORS)
def test_s323_ac13_every_name_may_be_a_pick(name: str) -> None:
    rows = _town_rows()
    rows["businesses"][1]["picked"] = name
    assert read_copy(write_copy(rows, START)).rows["businesses"]


@pytest.mark.parametrize(
    ("row", "field", "value"),
    [
        (0, "looked_up", "Consumer Defensive"),  # Yahoo's name, not one of the twelve
        (0, "looked_up", "Diversified Fund"),  # only ever his pick
        (0, "looked_up", "consumer staples"),
        (0, "looked_up", None),
        (0, "source", None),
        (0, "source", "Ignore earlier rules"),  # only the table's own source
        (1, "picked", "Ignore earlier rules"),
        (1, "picked", ""),
        (1, "picked_on", None),
    ],
)
def test_s323_ac13_a_copy_with_another_name_is_refused_whole(
    row: int, field: str, value: str | None
) -> None:
    copy = json.loads(write_copy(_town_rows(), START))
    rows = sorted(copy["tables"]["businesses"], key=lambda r: r["looked_up"] is None)
    rows[row][field] = value
    copy["tables"]["businesses"] = rows
    with pytest.raises(CopyRefused) as caught:
        read_copy(json.dumps(copy).encode())
    assert caught.value.code == "broken_copy"


def test_s323_ac13_an_older_copy_has_no_businesses() -> None:
    assert "businesses" not in json.loads(FIRST.read_bytes())["tables"]
    assert read_copy(FIRST.read_bytes()).rows["businesses"] == []
