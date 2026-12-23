"""S403-AC15 (T2): the world_frames migration goes up, down, up on throw-away SQLite (CI runs Postgres 16)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect

from alembic import command
from app.models.world_facts import WORLD_TABLES
from app.models.world_frames import FRAME_TABLES

BACKEND = Path(__file__).resolve().parents[2]


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Config]:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'f.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    yield Config(str(BACKEND / "alembic.ini"))
    settings_module.get_settings.cache_clear()


def tables(url: str) -> set[str]:
    return set(inspect(create_engine(url)).get_table_names())


def test_s403_ac15_frames_migration_up_down_up(cfg: Config) -> None:
    url = os.environ["DATABASE_URL"]
    command.upgrade(cfg, "head")
    assert set(FRAME_TABLES) <= tables(url)
    command.downgrade(cfg, "0002")
    assert not set(FRAME_TABLES) & tables(url)
    assert set(WORLD_TABLES) <= tables(url)
    command.upgrade(cfg, "head")
    assert set(FRAME_TABLES) <= tables(url)


def test_s403_ac15_frames_migration_matches_the_model_and_its_unique_day(
    cfg: Config,
) -> None:
    from app.models import Base

    url = os.environ["DATABASE_URL"]
    command.upgrade(cfg, "head")
    insp = inspect(create_engine(url))
    got = {c["name"]: c["nullable"] for c in insp.get_columns("world_frames")}
    want = {c.name: c.nullable for c in Base.metadata.tables["world_frames"].columns}
    assert got == want
    uniques = {
        (u["name"], tuple(u["column_names"]))
        for u in insp.get_unique_constraints("world_frames")
    }
    assert uniques == {("uq_world_frames_day", ("day",))}
