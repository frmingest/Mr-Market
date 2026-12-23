"""S108-T1: migration 0007 up, down, up on throw-away SQLite (CI runs the same on Postgres 16)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import Inspector

from alembic import command
from app.models.book import BookPage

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


def test_s108_ac8_migration_0007_up_down_up(cfg: Config) -> None:
    command.upgrade(cfg, "0007")
    columns = {c["name"]: c["nullable"] for c in _inspect().get_columns("book_pages")}
    assert columns == {"page": False, "opened_on": False}  # no count and no answer
    assert columns == {c.name: c.nullable for c in BookPage.__table__.columns}
    # One row per page is what makes a page open once ever (S108-AC8).
    assert _inspect().get_pk_constraint("book_pages")["constrained_columns"] == ["page"]
    command.downgrade(cfg, "0006")
    assert "book_pages" not in _inspect().get_table_names()
    assert "whys" in _inspect().get_table_names()
    command.upgrade(cfg, "head")
    assert "book_pages" in _inspect().get_table_names()
