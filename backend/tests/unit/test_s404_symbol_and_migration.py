"""S404-AC11 (T1): the price symbol rule, and migration 0004 on throw-away SQLite (CI runs Postgres 16)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect

from alembic import command
from app.facts.market.yahoo_symbol import price_symbol

BACKEND = Path(__file__).resolve().parents[2]


@pytest.mark.parametrize(
    ("ticker", "exchange", "expected"),
    [
        ("ZZAA", "XOSL", "ZZAA.OL"),
        ("zzaa", "OSL", "ZZAA.OL"),
        (" ZZAA ", "Oslo Bors", "ZZAA.OL"),
        ("QQBB", "NASDAQ", "QQBB"),
        ("qqbb", "NYSE", "QQBB"),
        ("QQBB", "XNYS", "QQBB"),
        ("ZZAA", "XETR", None),
        ("ZZAA", "", None),
        ("ZZAA", None, None),
        ("", "XOSL", None),
        ("   ", "NYSE", None),
        (None, "XOSL", None),
    ],
)
def test_s404_ac11_symbol_rule(
    ticker: str | None, exchange: str | None, expected: str | None
) -> None:
    assert price_symbol(ticker, exchange) == expected


def test_s404_ac11_symbol_rule_unknown_is_none_never_empty() -> None:
    assert price_symbol("ZZAA", "MARS") is None


@pytest.fixture()
def cfg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Config]:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'f.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    yield Config(str(BACKEND / "alembic.ini"))
    settings_module.get_settings.cache_clear()


def _cols(url: str, table: str) -> dict[str, bool]:
    insp = inspect(create_engine(url))
    return {c["name"]: bool(c["nullable"]) for c in insp.get_columns(table)}


def test_s404_ac11_migration_0004_up_down_up(cfg: Config) -> None:
    url = os.environ["DATABASE_URL"]
    command.upgrade(cfg, "head")
    comp = _cols(url, "companies")
    assert comp["isin"] and comp["price_symbol"] and comp["instrument_type"]
    assert _cols(url, "accounts")["currency"]
    assert not comp["currency"]
    command.downgrade(cfg, "0003")
    assert "isin" not in _cols(url, "companies")
    assert "price_symbol" not in _cols(url, "companies")
    assert not _cols(url, "companies")["instrument_type"]
    assert not _cols(url, "accounts")["currency"]
    command.upgrade(cfg, "head")
    assert "price_symbol" in _cols(url, "companies")


def test_s404_ac11_migration_0004_down_refuses_while_a_null_exists(
    cfg: Config,
) -> None:
    from sqlalchemy import text

    url = os.environ["DATABASE_URL"]
    command.upgrade(cfg, "head")
    with create_engine(url).begin() as c:
        c.execute(
            text(
                "INSERT INTO accounts (id, name, cash, currency) "
                "VALUES ('00000000000000000000000000000001', 'Broker', NULL, NULL)"
            )
        )
    with pytest.raises(Exception, match="NULL"):
        command.downgrade(cfg, "0003")
