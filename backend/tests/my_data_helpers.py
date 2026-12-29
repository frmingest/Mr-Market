"""Made-up rows for every table S905 copies, made from the models, so a new table is covered without an edit."""

from __future__ import annotations

import uuid
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import (
    JSON,
    Column,
    Date,
    DateTime,
    Integer,
    Numeric,
    Table,
    create_engine,
)
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import create_app
from app.models import Base
from app.models.types import GUID
from app.records.my_data.kinds import KINDS, tables_of
from tests.auth_helpers import make_session, make_settings

URL = "/api/my-data"
COOKIE = "__Host-mm_session"
START = datetime(2026, 12, 23, 23, 30, tzinfo=UTC)  # already 24 December in Oslo
OCTETS = {"Content-Type": "application/octet-stream"}
MARK = "Pip's Lemonade"  # in every text long enough to hold it
AMOUNT = "712.5"  # in every number: a leak into a log is easy to see

FOG = {"value": None, "reason": "Not measured yet", "source": None, "as_of": None}
ENTRY = {
    "tower": str(uuid.UUID(int=1)),
    "mood": {**FOG, "value": "masked"},
    "wall": {**FOG, "value": "unsurveyed"},
    "statement_date": FOG,
    "returns_record": FOG,
    "thesis_flag": FOG,
    "analysis_date": FOG,
}


def row_id(table: Table, n: int) -> uuid.UUID:
    return uuid.uuid5(uuid.NAMESPACE_URL, f"{table.name}-{n}")


def _value(table: Table, column: Column[Any], n: int) -> Any:
    for link in column.foreign_keys:
        return row_id(link.column.table, n)
    if isinstance(column.type, GUID):
        return row_id(table, n)
    if isinstance(column.type, Numeric):
        return Decimal(AMOUNT) + n
    if isinstance(column.type, DateTime):
        return START - timedelta(days=n)
    if isinstance(column.type, Date):
        return (START - timedelta(days=n)).date()
    if isinstance(column.type, JSON):
        return [ENTRY] if table.name == "world_frames" else {"read": n}
    if isinstance(column.type, Integer):
        return n
    if column.name == "frame_version":
        return "frame_v1"
    if column.name == "seal":
        return "six"
    if column.name == "choice":
        return "stands"
    if column.name in {"currency", "base", "quote"}:
        return "NOK"
    if column.name == "url":
        return f"https://example.test/{n}/{MARK}"
    length = column.type.length or 1000  # type: ignore[attr-defined]
    return f"{n}{MARK}"[:length]


def _genie_ready(**more: Any) -> dict[str, Any]:
    line = {"text": MARK, "facts": [1]}
    return {
        "state": "ready",
        "reason": None,
        "facts_hash": "ab" * 32,
        "facts": [{"number": 1, "text": MARK, "known": True}],
        "lines": {"strong": [line], "weak": [], "missing": [], "ask_next": []},
        "left_out": 0,
        "model": "qwen3:14b",
        "prompt_version": "genie/v1",
        "lines_version": "genie_lines_v1",
        **more,
    }


def rows_for(table: Table) -> list[dict[str, Any]]:
    """Two rows: one with every field, one with every optional field unknown.
    A table may forbid some of them together: then the two rows hold every field between them."""
    full = {c.name: _value(table, c, 1) for c in table.columns}
    bare = {c.name: None if c.nullable else _value(table, c, 2) for c in table.columns}
    if (
        table.name == "worth_ranges"
    ):  # a range or the reason for none, never both (S503)
        bare["reason"], full["reason"] = full["reason"], None
    if table.name == "genie_readings":  # an answer, and a wish that failed (S408)
        company = bare["company_id"]
        full.update(_genie_ready(company_id=full["company_id"]))
        bare.update(state="failed", reason="timeout", company_id=company)
        bare.update(
            {k: full[k] for k in ("facts_hash", "prompt_version", "lines_version")}
        )
        bare["facts"] = full["facts"]
    return [full, bare]


def all_rows() -> dict[str, list[dict[str, Any]]]:
    return {t.name: rows_for(t) for t in tables_of("mine", "game")}


def fill(factory: Callable[[], Session]) -> int:
    """Fill every table a copy holds. Returns how many rows it stored."""
    count = 0
    with factory() as db:
        for table in tables_of("mine", "game"):
            rows = rows_for(table)
            db.execute(table.insert(), rows)
            count += len(rows)
        db.commit()
    return count


@dataclass
class Clock:
    now: datetime = START

    def __call__(self) -> datetime:
        return self.now


@dataclass
class Town:
    factory: sessionmaker[Session]
    app: FastAPI
    client: TestClient
    clock: Clock = field(default_factory=Clock)

    @property
    def engine(self) -> Engine:
        bind: Engine = self.factory.kw["bind"]
        return bind

    def dump(self) -> dict[str, list[tuple[Any, ...]]]:
        """Every row of every table a database has, sign-in records too (but for the last-used time)."""
        out = {}
        with self.factory() as db:
            for table in Base.metadata.sorted_tables:
                if KINDS[table.name] == "not_created":
                    continue
                cols = [c for c in table.columns if c.name != "last_used_at"]
                out[table.name] = sorted(
                    (
                        tuple(r)
                        for r in db.execute(table.select().with_only_columns(*cols))
                    ),
                    key=repr,
                )
        return out


def sqlite_factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


@contextmanager
def open_town(
    *,
    sample: bool = False,
    signed: bool = True,
    factory: sessionmaker[Session] | None = None,
) -> Iterator[Town]:
    factory = factory or sqlite_factory()
    clock = Clock()
    cfg = make_settings(sample_mode=True) if sample else make_settings()
    app = create_app(cfg, clock, db_factory=factory)
    with TestClient(
        app, base_url="https://testserver", raise_server_exceptions=False
    ) as client:
        if signed:
            with factory() as db:
                client.cookies.set(COOKIE, make_session(db, cfg, now=START))
        yield Town(factory, app, client, clock)
