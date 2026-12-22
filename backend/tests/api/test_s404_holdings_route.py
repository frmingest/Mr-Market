"""S404-T5: `POST /api/holdings/file`. Criteria: S404-AC1 to AC6, AC8, AC9, AC12 and AC16, at the API.

TestClient on https://testserver, in-memory SQLite, a clock that moves one minute per upload, a session made in code.
Files are made-up Nordnet-layout bytes (D-009); quantities are distinctive so a leak into a log is visible.
"""

from __future__ import annotations

import hashlib
import logging
import tempfile
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, inspect, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.api import holdings as holdings_api
from app.auth.gate import require_owner
from app.main import create_app
from app.models import Base
from app.models.world_facts import Account, Company, Position, PositionSnapshot
from app.records.imports.positions import store_holdings
from app.world.sample_guard import REFUSED
from tests.auth_helpers import make_session, make_settings
from tests.route_walk import all_routes
from tests.statement_watch import StatementWatcher
from tests.unit.test_s404_parser import HEAD, blob, line

URL = "/api/holdings/file"
CONFIRM = URL + "?confirm=true"
COOKIE = "__Host-mm_session"
START = datetime(2026, 12, 7, 12, 0, tzinfo=UTC)
CAP = 1_048_576
OCTETS = {"Content-Type": "application/octet-stream"}

PIP = line("Pip's Lemonade ASA", "4113", "NO0000000011")
DEMO1 = line("Demo One AS", "712,5", "NO0000000022")
DEMO2 = line("Demo Two AS", "3907", "NO0000000033")
FILE_A = blob([PIP, DEMO1, DEMO2])
FILE_B = blob([PIP])
# every value of the made-up files that no log line or answer may carry
SECRETS = (
    "Lemonade",
    "Demo One",
    "Demo Two",
    "NO0000000011",
    "NO0000000022",
    "NO0000000033",
    "4113",
    "712,5",
    "712.5",
    "3907",
)


@dataclass
class Clock:
    now: datetime = START

    def __call__(self) -> datetime:
        return self.now


@dataclass
class Town:
    factory: sessionmaker[Session]
    client: TestClient
    clock: Clock = field(default_factory=Clock)

    def upload(self, data: bytes, url: str = CONFIRM, **kw):  # type: ignore[no-untyped-def]
        self.clock.now += timedelta(minutes=1)
        kw.setdefault("headers", OCTETS)
        return self.client.post(url, content=data, **kw)

    def count(self, model: type) -> int:
        with self.factory() as db:
            return db.scalar(select(func.count()).select_from(model)) or 0

    def dump(self) -> dict[str, list[tuple[object, ...]]]:
        """Every row of every table but the session's, to prove nothing changed."""
        with self.factory() as db:
            return {
                t.name: sorted((tuple(r) for r in db.execute(t.select())), key=repr)
                for t in Base.metadata.sorted_tables
                if t.name != "owner_sessions"
            }


def _factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


def _town(*, sample: bool = False, signed: bool = True) -> Town:
    factory = _factory()
    clock = Clock()
    cfg = make_settings(sample_mode=True) if sample else make_settings()
    app: FastAPI = create_app(cfg, clock, db_factory=factory)
    client = TestClient(app, base_url="https://testserver")
    if signed:
        with factory() as db:
            client.cookies.set(COOKIE, make_session(db, cfg, now=START))
    return Town(factory, client, clock)


@pytest.fixture()
def town() -> Iterator[Town]:
    t = _town()
    with t.client:
        yield t


def held(t: Town) -> dict[str, Decimal]:
    """Company name to quantity in every position row that exists."""
    with t.factory() as db:
        rows = db.execute(
            select(Company.name, Position.quantity).join(
                Position, Position.company_id == Company.id
            )
        )
        return {name: qty for name, qty in rows}


# S404-AC1 ---------------------------------------------------------------------------------


def test_s404_ac1_upload_becomes_towers(town: Town) -> None:
    r = town.upload(FILE_A, URL)  # a first upload needs no confirm
    assert r.status_code == 200
    assert r.json() == {
        "outcome": "stored",
        "holdings_read": 3,
        "zero_skipped": 0,
        "taken_at": "2026-12-07T12:01:00+00:00",
    }
    assert r.headers["cache-control"] == "no-store"
    assert held(town) == {
        "Pip's Lemonade ASA": Decimal(4113),
        "Demo One AS": Decimal("712.5"),
        "Demo Two AS": Decimal(3907),
    }
    with town.factory() as db:
        snap = db.scalars(select(PositionSnapshot)).one()
        assert snap.file_hash == hashlib.sha256(FILE_A).hexdigest()
        assert snap.taken_at.replace(tzinfo=UTC) == START + timedelta(minutes=1)
    world = town.client.get("/api/world").json()
    assert len(world["towers"]) == 3


# S404-AC2 ---------------------------------------------------------------------------------


def test_s404_ac2_quantity_only_file_never_kept(
    town: Town,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    with caplog.at_level(logging.DEBUG):
        assert town.upload(FILE_A).status_code == 200
    assert list(tmp_path.rglob("*")) == []
    cols = inspect(town.factory.kw["bind"]).get_columns("positions")
    assert {c["name"] for c in cols} == {"id", "snapshot_id", "company_id", "quantity"}
    # cost, price, value and return cells of the made-up rows. Only text and number cells are searched: a hash
    # or a timestamp can hold "101" or "350" by chance.
    cells = [
        v
        for rows in town.dump().values()
        for row in rows
        for v in row
        if isinstance(v, (str, int, float, Decimal))
        and not (isinstance(v, str) and len(v) == 64)
    ]
    for never in ("99,5", "99.5", "101", "7777", "9999", "350", "Belåning"):
        assert all(never not in str(v) for v in cells), never
    for secret in SECRETS:
        assert secret not in caplog.text, secret


# S404-AC3 ---------------------------------------------------------------------------------

_OTHER = ["Name", *HEAD[1:]]
BAD: dict[str, tuple[bytes, int, dict[str, object]]] = {
    "empty": (b"", 422, {"error": "empty", "rows": []}),
    "other_layout": (
        blob([PIP], _OTHER),
        422,
        {"error": "unknown_layout", "rows": []},
    ),
    "missing_field": (
        blob([PIP, line("", "5", "NO0000000022")]),
        422,
        {"error": "missing_field", "rows": [3]},
    ),
    "not_a_number": (
        blob([line(qty="many")]),
        422,
        {"error": "not_a_number", "rows": [2], "field": "quantity"},
    ),
    "negative": (
        blob([PIP, line("Demo One AS", "-5", "NO0000000022")]),
        422,
        {"error": "negative", "rows": [3], "field": "quantity"},
    ),
    "repeated_ticker": (
        blob([PIP, DEMO1, PIP]),
        422,
        {"error": "repeated_ticker", "rows": [2, 4], "field": "isin"},
    ),
    "all_zero": (blob([line(qty="0")]), 422, {"error": "all_zero", "rows": []}),
    "too_many_rows": (
        blob([line(isin=f"NO{i:010d}") for i in range(501)]),
        422,
        {"error": "too_many_rows", "rows": []},
    ),
    "over_1_mb": (b"x" * (CAP + 1), 413, {"error": "too_big"}),
}


@pytest.mark.parametrize("case", list(BAD))
def test_s404_ac3_bad_file_stores_nothing(town: Town, case: str) -> None:
    data, status, body = BAD[case]
    assert town.upload(FILE_A).status_code == 200
    before = town.dump()
    r = town.upload(data)
    assert (r.status_code, r.json()) == (status, body)
    assert town.dump() == before


def test_s404_ac3_refusal_names_row_never_value(town: Town) -> None:
    r = town.upload(blob([PIP, line("Demo One AS", "71x5", "NO0000000022")]))
    assert r.json() == {"error": "not_a_number", "rows": [3], "field": "quantity"}
    for secret in ("71x5", "Demo", "NO00"):
        assert secret not in r.text


def test_s404_ac3_the_cap_itself_is_read_not_refused_for_size(town: Town) -> None:
    r = town.upload(b"x" * CAP)
    assert (r.status_code, r.json()["error"]) == (422, "unknown_layout")


def test_s404_ac3_a_long_body_is_not_read_past_the_cap(town: Town) -> None:
    sent: list[int] = []

    def chunks() -> Iterator[bytes]:
        for i in range(64):
            sent.append(i)
            yield b"x" * 65536

    r = town.upload(chunks())  # type: ignore[arg-type]
    assert (r.status_code, r.json()) == (413, {"error": "too_big"})
    assert town.count(PositionSnapshot) == 0


@pytest.mark.parametrize("kind", ["multipart/form-data; boundary=x", "text/plain", ""])
def test_s404_ac3_only_a_raw_octet_stream_is_taken(town: Town, kind: str) -> None:
    r = town.upload(FILE_A, headers={"Content-Type": kind} if kind else {})
    assert (r.status_code, r.json()) == (415, {"error": "not_a_file"})
    assert town.count(PositionSnapshot) == 0


def test_s404_ac3_a_failing_store_keeps_the_previous_towers(
    town: Town,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """The store deletes the old positions first: a later failure must roll that back, and log no value."""
    assert town.upload(FILE_A).status_code == 200
    before = town.dump()

    def breaks(*args, **kw):  # type: ignore[no-untyped-def]
        store_holdings(*args, **kw)
        raise ValueError("Lemonade NO0000000011 4113")

    monkeypatch.setattr(holdings_api, "store_holdings", breaks)
    with caplog.at_level(logging.DEBUG):
        r = town.upload(FILE_B)  # nothing raises out of the app, so no traceback
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert town.dump() == before
    assert "ValueError" in caplog.text
    for secret in SECRETS:
        assert secret not in caplog.text, secret


# S404-AC4 ---------------------------------------------------------------------------------


def test_s404_ac4_same_file_twice(town: Town) -> None:
    assert town.upload(FILE_A).status_code == 200
    before = town.dump()
    for url in (URL, CONFIRM):  # nothing would be replaced, so nothing is asked
        r = town.upload(FILE_A, url)
        assert r.status_code == 200
        assert r.json() == {
            "outcome": "same_file",
            "last_upload": "2026-12-07T12:01:00+00:00",
        }
    assert town.dump() == before


def test_s404_ac4_a_b_a_three_snapshots(town: Town) -> None:
    for data in (FILE_A, FILE_B, FILE_A):
        assert town.upload(data).json()["outcome"] == "stored"
    assert town.count(PositionSnapshot) == 3


# S404-AC5 ---------------------------------------------------------------------------------


def test_s404_ac5_zero_row_skipped(town: Town) -> None:
    r = town.upload(blob([PIP, line("Demo One AS", "0", "NO0000000022")]))
    assert (r.json()["holdings_read"], r.json()["zero_skipped"]) == (1, 1)
    assert held(town) == {"Pip's Lemonade ASA": Decimal(4113)}
    assert town.count(Company) == 1


# S404-AC6 ---------------------------------------------------------------------------------


def test_s404_ac6_reupload_replaces_snapshot(town: Town) -> None:
    town.upload(blob([PIP, DEMO1]))
    assert town.upload(FILE_B).status_code == 200
    towers = town.client.get("/api/world").json()["towers"]
    assert [t["name"] for t in towers] == ["Pip's Lemonade ASA"]
    assert held(town) == {"Pip's Lemonade ASA": Decimal(4113)}
    assert town.count(PositionSnapshot) == 2  # the older keeps date and hash
    assert town.count(Company) == 2  # DEMO-1's company remains, unused


def test_s404_ac6_old_file_again_restores(town: Town) -> None:
    town.upload(FILE_A)
    town.upload(FILE_B)
    assert town.upload(FILE_A).json()["holdings_read"] == 3
    assert len(held(town)) == 3
    assert town.count(Company) == 3


def test_s404_ac6_replace_without_confirm_stores_nothing(town: Town) -> None:
    town.upload(FILE_A)
    before = town.dump()
    for url in (URL, URL + "?confirm=false", URL + "?confirm=1"):
        r = town.upload(FILE_B, url)
        assert (r.status_code, r.json()) == (409, {"error": "confirm_needed"}), url
    assert town.dump() == before
    assert town.upload(FILE_B, CONFIRM).status_code == 200


def test_s404_ac6_bad_file_is_refused_before_the_replace_question(town: Town) -> None:
    town.upload(FILE_A)
    before = town.dump()
    r = town.upload(blob([PIP, line("Demo One AS", "71x5", "NO0000000022")]), URL)
    assert (r.status_code, r.json()["error"]) == (422, "not_a_number")
    assert town.dump() == before


# S404-AC16 --------------------------------------------------------------------------------


def test_s404_ac16_first_upload_unknown_stays_unknown(town: Town) -> None:
    """No price and no worth range: Masked, price and size unknown with a reason, no zero."""
    town.upload(FILE_A)
    towers = town.client.get("/api/world").json()["towers"]
    assert len(towers) == 3
    for t in towers:
        assert (t["mood"]["value"], t["mood"]["reason"]) == (
            "masked",
            "No worth guess yet",
        )
        assert t["price"]["amount"] is None
        assert t["price"]["reason"] == "no price stored"
        assert t["size"]["value"] == "unknown"
        assert t["size"]["reason"]


# S404-AC8 ---------------------------------------------------------------------------------


def test_s404_ac8_closed_signed_out() -> None:
    t = _town(signed=False)
    with t.client as c:
        for url in (URL, CONFIRM):
            r = t.upload(FILE_A, url)
            assert (r.status_code, r.json()) == (401, {"detail": "Sign in first"})
        listed = {getattr(x, "path", "") for x in all_routes(c.app.routes)}  # type: ignore[attr-defined]
    assert URL in listed
    assert t.count(PositionSnapshot) == 0 and t.count(Company) == 0


def test_s404_ac8_off_in_sample_mode() -> None:
    """The app as deployed: S402's write guard refuses before the route (403, S402-AC7)."""
    t = _town(sample=True)
    with t.client, StatementWatcher(t.factory.kw["bind"], reads=True) as watch:
        r = t.upload(FILE_A)
    assert (r.status_code, r.json()) == (403, REFUSED)
    assert watch.hits == []
    assert t.count(PositionSnapshot) == 0 and t.count(Company) == 0


def test_s404_ac8_the_route_refuses_sample_mode_on_its_own() -> None:
    """Without the guard the route still answers the plan's 409 `sample_mode` and opens no session."""

    def no_session() -> Session:
        raise AssertionError("a session was opened")

    app = FastAPI()
    cfg = make_settings(sample_mode=True)
    app.include_router(holdings_api.build_router(cfg, lambda: START, no_session))
    app.dependency_overrides[require_owner] = lambda: "owner"
    with TestClient(app) as c:
        r = c.post(CONFIRM, content=FILE_A, headers=OCTETS)
    assert (r.status_code, r.json()) == (409, {"error": "sample_mode"})


# S404-AC9 ---------------------------------------------------------------------------------


def test_s404_ac9_logs_hold_no_holdings(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    """Every outcome: stored, same file, confirm needed, each refusal, size, type."""
    with caplog.at_level(logging.DEBUG):
        town.upload(FILE_A)
        town.upload(FILE_A)
        town.upload(FILE_B, URL)
        town.upload(FILE_B)
        for data, _, _ in BAD.values():
            town.upload(data)
        town.upload(FILE_A, headers={"Content-Type": "text/plain"})
    ours = [r.getMessage() for r in caplog.records if r.name == "app.api.holdings"]
    assert len(ours) == 4 + len(BAD) + 1  # one line per outcome
    assert ours[0] == "holdings upload: stored holdings=3 zero_skipped=0"
    assert ours[1] == "holdings upload: same_file"
    assert ours[2] == "holdings upload: confirm_needed"
    assert "holdings upload: negative" in ours
    hashes = [hashlib.sha256(d).hexdigest() for d in (FILE_A, FILE_B)]
    for secret in (*SECRETS, *hashes):
        assert secret not in caplog.text, secret


# S404-AC12 --------------------------------------------------------------------------------


def test_s404_ac12_one_account_no_cash_line(town: Town) -> None:
    """The Nordnet layout has no cash line; the store's cash-line half is test_s404_store."""
    town.upload(FILE_A)
    town.upload(FILE_B)
    with town.factory() as db:
        account = db.scalars(select(Account)).one()
        assert (account.name, account.cash, account.currency) == ("Broker", None, None)
        assert {s.account_id for s in db.scalars(select(PositionSnapshot))} == {
            account.id
        }
