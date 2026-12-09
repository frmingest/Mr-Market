"""S901-T2: the owner-auth migration goes up, down, up with rows in both tables. Criteria: S901-AC5, S901-AC6.

Runs the real alembic scripts on a throw-away SQLite file; CI's migrations job runs the same on Postgres 16.
"""

from __future__ import annotations

import os
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text

from alembic import command

BACKEND = Path(__file__).resolve().parents[2]
NEW = {"owner_sessions", "login_failures"}


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Config:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'm.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    c = Config(str(BACKEND / "alembic.ini"))
    yield c
    settings_module.get_settings.cache_clear()


def tables(url: str) -> set[str]:
    return set(inspect(create_engine(url)).get_table_names())


def test_s901_ac6_migration_up_down_up_with_rows(cfg: Config) -> None:
    url = os.environ["DATABASE_URL"]
    command.upgrade(cfg, "head")
    assert NEW <= tables(url)
    eng = create_engine(url)
    with eng.begin() as c:
        c.execute(
            text(
                "INSERT INTO owner_sessions (id, token_hash, passphrase_tag, created_at, last_used_at) "
                "VALUES ('0123456789abcdef0123456789abcdef', 'h', 't', '2026-12-01 12:00:00', '2026-12-01 12:00:00')"
            )
        )
        c.execute(
            text(
                "INSERT INTO login_failures (id, at, caller_hash, passphrase_tag) "
                "VALUES ('0123456789abcdef0123456789abcdef', '2026-12-01 12:00:00', 'c', 't')"
            )
        )
    command.downgrade(
        cfg, "0000"
    )  # past later migrations, which do not touch these tables
    assert not NEW & tables(url)
    command.upgrade(cfg, "head")
    assert NEW <= tables(url)
    with create_engine(url).connect() as c:
        assert c.execute(text("SELECT count(*) FROM owner_sessions")).scalar() == 0
