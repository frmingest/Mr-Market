"""S401-T4: the world-tables migration goes up, down, up on throw-away SQLite (CI runs Postgres 16)."""

from __future__ import annotations

import os
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import UniqueConstraint, create_engine, inspect

from alembic import command
from app.models.world_facts import WORLD_TABLES

BACKEND = Path(__file__).resolve().parents[2]


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Config:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'w.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    yield Config(str(BACKEND / "alembic.ini"))
    settings_module.get_settings.cache_clear()


def tables(url: str) -> set[str]:
    return set(inspect(create_engine(url)).get_table_names())


def test_world_tables_migration_up_down_up_empty(cfg: Config) -> None:
    url = os.environ["DATABASE_URL"]
    command.upgrade(cfg, "head")
    assert set(WORLD_TABLES) <= tables(url)
    command.downgrade(cfg, "0001")
    assert not set(WORLD_TABLES) & tables(url)
    assert {"owner_sessions", "login_failures"} <= tables(url)
    command.upgrade(cfg, "head")
    assert set(WORLD_TABLES) <= tables(url)


def test_migration_columns_match_models(cfg: Config) -> None:
    from app.models import Base

    url = os.environ["DATABASE_URL"]
    command.upgrade(cfg, "head")
    insp = inspect(create_engine(url))
    for name in WORLD_TABLES:
        got = {c["name"]: c["nullable"] for c in insp.get_columns(name)}
        want = {c.name: c.nullable for c in Base.metadata.tables[name].columns}
        assert got == want, name


def test_migration_unique_constraints_match_models(cfg: Config) -> None:
    from app.models import Base

    url = os.environ["DATABASE_URL"]
    command.upgrade(cfg, "head")
    insp = inspect(create_engine(url))
    for name in WORLD_TABLES:
        got = {
            (u["name"], tuple(u["column_names"]))
            for u in insp.get_unique_constraints(name)
        }
        want = {
            (c.name, tuple(col.name for col in c.columns))
            for c in Base.metadata.tables[name].constraints
            if isinstance(c, UniqueConstraint)
        }
        assert got == want, name
