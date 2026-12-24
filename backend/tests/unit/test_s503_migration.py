"""S503-T3: migration 0010 up, down, up on throw-away SQLite (CI runs the same on Postgres 16)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text

from alembic import command
from app.models.base import Base

BACKEND = Path(__file__).resolve().parents[2]
COMPANY = "00000000000000000000000000000001"


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Config]:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'f.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    yield Config(str(BACKEND / "alembic.ini"))
    settings_module.get_settings.cache_clear()


def _columns() -> dict[str, bool]:
    engine = create_engine(os.environ["DATABASE_URL"])
    return {
        c["name"]: c["nullable"] for c in inspect(engine).get_columns("worth_ranges")
    }


def test_s503_ac8_migration_0010_keeps_ranges_and_drops_reasons_on_the_way_down(
    cfg: Config,
) -> None:
    command.upgrade(cfg, "0010")
    model = {c.name: c.nullable for c in Base.metadata.tables["worth_ranges"].columns}
    assert _columns() == model
    engine = create_engine(os.environ["DATABASE_URL"])
    with engine.begin() as db:
        db.execute(
            text(
                "INSERT INTO companies (id, name, ticker, currency)"
                f" VALUES ('{COMPANY}', 'Made up', 'PIP', 'NOK')"
            )
        )
        row = (
            "INSERT INTO worth_ranges (id, company_id, as_of, low, middle, high, currency,"
            " reason, source, rule_version) VALUES "
        )
        range_ = (
            f"('1', '{COMPANY}', '2026-05-02', 1, 2, 3, 'NOK', NULL, 'x', 'worth_v1')"
        )
        reason = f"('2', '{COMPANY}', '2026-05-09', NULL, NULL, NULL, NULL, 'why', 'x', 'worth_v1')"
        db.execute(text(row + range_))
        db.execute(text(row + reason))
    command.downgrade(cfg, "0009")
    assert not {"reason", "year_end", "split_factor"} & set(_columns())
    assert _columns()["low"] is False
    with engine.connect() as db:
        assert db.execute(text("SELECT id FROM worth_ranges")).scalars().all() == ["1"]
    command.upgrade(cfg, "0010")
    assert _columns() == model
