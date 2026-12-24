"""S109-T1: migration 0008 up, down, up on throw-away SQLite (CI runs the same on Postgres 16)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import Inspector

from alembic import command
from app.facts.market.yahoo_symbol import market, price_symbol
from app.models.followed import Followed

BACKEND = Path(__file__).resolve().parents[2]


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Config]:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'f.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    yield Config(str(BACKEND / "alembic.ini"))
    settings_module.get_settings.cache_clear()


def _inspect() -> Inspector:
    return inspect(create_engine(os.environ["DATABASE_URL"]))


def test_s109_t1_migration_0008_up_down_up(cfg: Config) -> None:
    command.upgrade(cfg, "0008")
    columns = {c["name"]: c["nullable"] for c in _inspect().get_columns("followed")}
    assert columns == {"id": False, "company_id": False, "followed_at": False}
    assert columns == {c.name: c.nullable for c in Followed.__table__.columns}
    unique = _inspect().get_unique_constraints("followed")
    assert [u["column_names"] for u in unique] == [["company_id"]]
    keys = _inspect().get_foreign_keys("followed")
    assert [(k["constrained_columns"], k["referred_table"]) for k in keys] == [
        (["company_id"], "companies")
    ]
    command.downgrade(cfg, "0007")
    assert "followed" not in _inspect().get_table_names()
    assert "companies" in _inspect().get_table_names()
    command.upgrade(cfg, "head")
    assert "followed" in _inspect().get_table_names()


def test_s109_t1_both_stored_exchange_words_have_a_market() -> None:
    assert (market("OSLO"), market("US")) == ("Oslo", "US")
    assert price_symbol("demo", "US") == "DEMO"
