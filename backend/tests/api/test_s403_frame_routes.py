"""S403-AC5 (read half), AC7 (read half), AC8, AC9, AC10: the two frame routes.

TestClient on https://testserver, in-memory SQLite, a fixed clock and a session made in code. Frames are built
from S402's made-up sample town; no real holding is read.
"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, date, datetime

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.frames.build import frame_from_world
from app.frames.store import store_frame
from app.main import create_app
from app.models import Base
from app.models.world_frames import FRAME_TABLES
from app.schemas.frame_v1 import FrameV1
from app.world.build import build_world
from app.world.inputs import read_sample_inputs
from tests.auth_helpers import make_session, make_settings
from tests.route_walk import all_routes
from tests.statement_watch import StatementWatcher

NOW = datetime(2026, 12, 7, 12, 0, tzinfo=UTC)
COOKIE = "__Host-mm_session"
D2, D1, D0 = date(2026, 12, 4), date(2026, 12, 5), date(2026, 12, 6)
PATHS = ("/api/frames/latest", f"/api/frames/{D0.isoformat()}")


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


def frame(day: date) -> FrameV1:
    return frame_from_world(build_world(read_sample_inputs()), day)


def store(factory: sessionmaker[Session], *days: date) -> None:
    with factory() as s:
        for day in days:
            assert store_frame(
                s, frame(day), datetime(day.year, day.month, day.day, 21, tzinfo=UTC)
            )


def client_for(
    factory: sessionmaker[Session], *, sample: bool = False, signed: bool = True
) -> TestClient:
    cfg = make_settings(sample_mode=True) if sample else make_settings()
    app: FastAPI = create_app(cfg, lambda: NOW, db_factory=factory)
    c = TestClient(app, base_url="https://testserver", raise_server_exceptions=False)
    if signed:
        with factory() as db:
            c.cookies.set(COOKIE, make_session(db, cfg, now=NOW))
    return c


@pytest.fixture()
def signed_in(factory: sessionmaker[Session]) -> Iterator[TestClient]:
    with client_for(factory) as c:
        yield c


# S403-AC8 ---------------------------------------------------------------------------------


def test_s403_ac8_a_day_and_the_newest_frame_in_the_stored_shape(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(factory, D2, D0)
    latest = signed_in.get("/api/frames/latest")
    one = signed_in.get(f"/api/frames/{D2.isoformat()}")
    assert latest.status_code == 200 and one.status_code == 200
    assert FrameV1.model_validate(latest.json()) == frame(D0)
    assert FrameV1.model_validate(one.json()) == frame(D2)
    assert latest.json()["frame_version"] == "frame_v1"
    assert latest.headers["cache-control"] == "private, no-cache"


def test_s403_ac8_no_frame_at_all_answers_no_snapshots_yet(
    signed_in: TestClient,
) -> None:
    r = signed_in.get("/api/frames/latest")
    assert r.status_code == 404
    assert r.json() == {"detail": "No snapshots yet"}


def test_s403_ac8_a_day_that_is_not_a_date_answers_a_plain_error(
    signed_in: TestClient,
) -> None:
    for bad in ("yesterday", "2026-13-01", "2026-12-1x"):
        r = signed_in.get(f"/api/frames/{bad}")
        assert r.status_code == 422, bad
        assert r.json() == {"detail": "That request was not valid"}


def test_s403_ac8_three_queries_or_fewer_with_the_session_check(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(factory, D2, D0)
    for path in (*PATHS, f"/api/frames/{D1.isoformat()}"):
        r = signed_in.get(path)
        queries = int(r.headers["x-db-queries"])
        assert 1 <= queries <= 3, (path, queries)


# S403-AC5 (read half) ---------------------------------------------------------------------


def test_s403_ac5_a_missing_night_answers_no_snapshot_never_a_neighbour(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(factory, D2, D0)
    r = signed_in.get(f"/api/frames/{D1.isoformat()}")
    assert r.status_code == 404
    assert r.json() == {"detail": "No snapshot that night"}


# S403-AC7 (read half) ---------------------------------------------------------------------


def test_s403_ac7_sample_mode_reads_no_frame_and_no_table(
    factory: sessionmaker[Session],
) -> None:
    store(factory, D0)
    with (
        client_for(factory, sample=True) as c,
        StatementWatcher(factory.kw["bind"], reads=True) as watch,
    ):
        for path in PATHS:
            r = c.get(path)
            assert r.status_code == 404, path
            assert r.json() == {"detail": "No snapshots in sample mode"}
    assert watch.hits == []
    assert watch.statements > 0, "the watcher saw no statements: no listener"


def test_s403_ac7_the_watcher_sees_the_frame_table(
    factory: sessionmaker[Session],
) -> None:
    store(factory, D0)
    with (
        client_for(factory) as c,
        StatementWatcher(factory.kw["bind"], reads=True) as watch,
    ):
        r = c.get("/api/frames/latest")
    assert r.status_code == 500  # the watcher raised inside the real read
    assert watch.hits
    assert "world_frames" in FRAME_TABLES


# S403-AC9 ---------------------------------------------------------------------------------


def test_s403_ac9_frame_routes_are_closed_when_signed_out(
    factory: sessionmaker[Session],
) -> None:
    store(factory, D0)
    with client_for(factory, signed=False) as c:
        for path in PATHS:
            r = c.get(path)
            assert r.status_code == 401, path
            assert r.json() == {"detail": "Sign in first"}
            assert "entries" not in r.text
        listed = {getattr(r, "path", "") for r in all_routes(c.app.routes)}  # type: ignore[attr-defined]
    assert {"/api/frames/latest", "/api/frames/{day}"} <= listed


# S403-AC10 --------------------------------------------------------------------------------


def test_s403_ac10_world_and_frame_reads_write_no_frame(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(factory, D2, D0)
    with StatementWatcher(factory.kw["bind"]) as watch:
        for path in (*PATHS, f"/api/frames/{D1.isoformat()}", "/api/world"):
            assert signed_in.get(path).status_code in (200, 404), path
    assert watch.hits == []
    assert watch.statements > 0
