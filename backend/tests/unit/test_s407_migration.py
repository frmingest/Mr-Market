"""S407-T4: migration 0006 up, down, up on throw-away SQLite (CI runs the same on Postgres 16)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlalchemy.engine.reflection import Inspector

from alembic import command
from app.models.base import Base
from app.models.filings import FILING_TABLES

BACKEND = Path(__file__).resolve().parents[2]


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Config]:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'f.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    yield Config(str(BACKEND / "alembic.ini"))
    settings_module.get_settings.cache_clear()


def _now() -> Inspector:
    return inspect(create_engine(os.environ["DATABASE_URL"]))


def test_s407_ac8_migration_0006_up_down_up_matches_the_models(cfg: Config) -> None:
    command.upgrade(cfg, "0006")
    for _ in range(2):
        found = _now()
        for table in FILING_TABLES:
            model = Base.metadata.tables[table]
            assert {
                (c["name"], c["nullable"], str(c["type"]))
                for c in found.get_columns(table)
            } == {
                (c.name, c.nullable, str(c.type.compile(found.bind.dialect)))
                for c in model.columns
            }
            assert len(found.get_unique_constraints(table)) == 1
            assert len(found.get_foreign_keys(table)) == 1
        command.downgrade(cfg, "0005")
        assert not set(FILING_TABLES) & set(_now().get_table_names())
        assert "financial_facts" in _now().get_table_names()
        command.upgrade(cfg, "0006")
