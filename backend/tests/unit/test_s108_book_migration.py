"""S108-T1 and T2: migrations 0009 and 0011 up, down, up on throw-away SQLite (CI runs the same on Postgres 16)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import Inspector

from alembic import command
from app.models.book import BookPage, LookBack

BACKEND = Path(__file__).resolve().parents[2]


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


def test_s108_ac8_migration_0009_up_down_up(cfg: Config) -> None:
    command.upgrade(cfg, "0009")
    columns = {c["name"]: c["nullable"] for c in _inspect().get_columns("book_pages")}
    assert columns == {"page": False, "opened_on": False}  # no count and no answer
    assert columns == {c.name: c.nullable for c in BookPage.__table__.columns}
    # One row per page is what makes a page open once ever (S108-AC8).
    assert _inspect().get_pk_constraint("book_pages")["constrained_columns"] == ["page"]
    command.downgrade(cfg, "0008")
    assert "book_pages" not in _inspect().get_table_names()
    assert "whys" in _inspect().get_table_names()
    command.upgrade(cfg, "head")
    assert "book_pages" in _inspect().get_table_names()


def test_s108_ac4_migration_0011_up_down_up(cfg: Config) -> None:
    command.upgrade(cfg, "0011")
    columns = {c["name"]: c["nullable"] for c in _inspect().get_columns("look_backs")}
    names = ("id", "why_id", "seal", "choice", "answered_on", "rule_version")
    assert columns == dict.fromkeys(names, False)  # no price, mood or worth
    assert columns == {c.name: c.nullable for c in LookBack.__table__.columns}
    unique = _inspect().get_unique_constraints("look_backs")
    assert [u["column_names"] for u in unique] == [["why_id", "seal"]]
    keys = _inspect().get_foreign_keys("look_backs")
    assert [(k["constrained_columns"], k["referred_table"]) for k in keys] == [
        (["why_id"], "whys")
    ]
    command.downgrade(cfg, "0010")
    assert "look_backs" not in _inspect().get_table_names()
    assert {"whys", "book_pages"} <= set(_inspect().get_table_names())
    command.upgrade(cfg, "head")
    assert "look_backs" in _inspect().get_table_names()
