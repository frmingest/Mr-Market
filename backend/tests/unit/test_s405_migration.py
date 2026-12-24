"""S405-T2: migration 0005 up, down, up on throw-away SQLite (CI runs the same on Postgres 16)."""

from __future__ import annotations

import logging
import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect

from alembic import command

BACKEND = Path(__file__).resolve().parents[2]


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Config]:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'f.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    yield Config(str(BACKEND / "alembic.ini"))
    settings_module.get_settings.cache_clear()


def test_s405_ac18_migration_0005_up_down_up(cfg: Config) -> None:
    insp = lambda: inspect(create_engine(os.environ["DATABASE_URL"]))
    command.upgrade(cfg, "head")
    i = insp()
    cols = {c["name"]: c["nullable"] for c in i.get_columns("price_points")}
    assert cols["fetched_at"] is True
    assert {c["name"] for c in i.get_columns("fx_rates")} == {
        "id",
        "as_of",
        "base",
        "quote",
        "rate",
        "source",
        "fetched_at",
    }
    assert {c["name"] for c in i.get_columns("job_runs")} == {
        "id",
        "job",
        "day",
        "slot",
        "started_at",
        "finished_at",
        "outcome",
        "counts",
    }
    uq = {
        tuple(u["column_names"])
        for t in ("fx_rates", "job_runs")
        for u in i.get_unique_constraints(t)
    }
    assert ("as_of", "base", "quote") in uq and ("job", "day", "slot") in uq
    command.downgrade(cfg, "0004")
    i = insp()
    assert (
        "fx_rates" not in i.get_table_names() and "job_runs" not in i.get_table_names()
    )
    assert "fetched_at" not in {c["name"] for c in i.get_columns("price_points")}
    command.upgrade(cfg, "head")
    assert "fx_rates" in insp().get_table_names()


def test_s405_ac4_migration_leaves_app_loggers_on(cfg: Config) -> None:
    """Alembic's logging config must not silence the job's outcome line."""
    log = logging.getLogger("app.jobs.prices_daily")
    command.upgrade(cfg, "head")
    assert log.disabled is False
