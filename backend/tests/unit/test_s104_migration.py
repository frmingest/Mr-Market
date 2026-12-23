"""S104-T1: migration 0006 up, down, up on throw-away SQLite (CI runs the same on Postgres 16)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import Inspector

from alembic import command
from app.models.whys import Why

BACKEND = Path(__file__).resolve().parents[2]


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Config]:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'w.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    yield Config(str(BACKEND / "alembic.ini"))
    settings_module.get_settings.cache_clear()


def _inspect() -> Inspector:
    return inspect(create_engine(os.environ["DATABASE_URL"]))


def test_s104_ac4_migration_0006_up_down_up(cfg: Config) -> None:
    command.upgrade(cfg, "0006")
    columns = {c["name"]: c["nullable"] for c in _inspect().get_columns("whys")}
    # Exactly these: no price, mood, size, worth or quantity is ever kept with a why.
    assert columns == {
        "id": False,
        "company_id": False,
        "why": False,
        "wrong_if": False,
        "written_on": False,
        "written_at": False,
        "wall_value": False,
        "wall_reason": True,
        "wall_source": True,
        "wall_as_of": True,
        "world_rules": False,
    }
    assert columns == {c.name: c.nullable for c in Why.__table__.columns}
    keys = _inspect().get_foreign_keys("whys")
    assert [(k["constrained_columns"], k["referred_table"]) for k in keys] == [
        (["company_id"], "companies")
    ]
    command.downgrade(cfg, "0005")
    assert "whys" not in _inspect().get_table_names()
    assert "companies" in _inspect().get_table_names()
    command.upgrade(cfg, "head")
    assert "whys" in _inspect().get_table_names()


def test_s104_ac7_a_row_does_not_show_its_words_when_printed() -> None:
    row = Why(why="private words", wrong_if="more private words")
    assert "private" not in repr(row)
