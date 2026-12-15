"""S105-T2: `GET /api/what-changed`. Criteria: the API parts of S105-AC2 (and AC1's cards, served).

TestClient on https://testserver, in-memory SQLite, a fixed clock and a session made in code. Frames are made up
here; no real holding is read.
"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, date, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.frames.store import store_frame
from app.main import create_app
from app.models import Base
from app.schemas.frame_v1 import FrameEntry, FrameFact, FrameMood, FrameRules, FrameV1
from tests.auth_helpers import make_session, make_settings
from tests.route_walk import all_routes
from tests.statement_watch import StatementWatcher

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
COOKIE = "__Host-mm_session"
MON, TUE, WED = date(2026, 12, 7), date(2026, 12, 8), date(2026, 12, 9)
FOG = FrameFact(value=None, reason="Not measured yet")


def known(value: str, day: date = MON) -> FrameFact:
    return FrameFact(value=value, source="made-up", as_of=day)


def mood(value: str) -> FrameMood:
    if value in ("masked", "asleep"):
        return FrameMood(value=value, reason="made-up reason")  # type: ignore[arg-type]
    return FrameMood(value=value, source="mood_v1", as_of=MON)  # type: ignore[arg-type]


def entry(tower: str, m: str, wall: str = "granite") -> FrameEntry:
    return FrameEntry(
        tower=tower,
        mood=mood(m),
        wall=known(wall),
        statement_date=known("2026-09-30"),
        returns_record=FOG,
        thesis_flag=FOG,
        analysis_date=FOG,
    )


def frame(day: date, *entries: FrameEntry) -> FrameV1:
    return FrameV1(
        frame_version="frame_v1",
        day=day,
        rules_version=FrameRules(world_rules="world_rules_v1", mood="mood_v1"),
        entries=list(entries),
    )


MONDAY = frame(
    MON,
    entry("a", "cheery"),
    entry("b", "glum"),
    entry("c", "cheery"),
    entry("e", "masked"),
)
WEDNESDAY = frame(
    WED,
    entry("a", "gloomy"),  # counts: only the price
    entry("b", "giddy", wall="brick"),  # counts: the business, its walls went brick
    entry("c", "glum"),  # does not count: into Glum
    entry("d", "gloomy"),  # new tower: no earlier entry, no card
    entry("e", "gloomy"),  # from Masked: does not count
)


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


def store(factory: sessionmaker[Session], *frames: FrameV1) -> None:
    with factory() as s:
        for f in frames:
            assert store_frame(
                s, f, datetime(f.day.year, f.day.month, f.day.day, 21, tzinfo=UTC)
            )


def client_for(
    factory: sessionmaker[Session], *, sample: bool = False, signed: bool = True
) -> TestClient:
    cfg = make_settings(sample_mode=True) if sample else make_settings()
    c = TestClient(
        create_app(cfg, lambda: NOW, db_factory=factory),
        base_url="https://testserver",
        raise_server_exceptions=False,
    )
    if signed:
        with factory() as db:
            c.cookies.set(COOKIE, make_session(db, cfg, now=NOW))
    return c


@pytest.fixture()
def signed_in(factory: sessionmaker[Session]) -> Iterator[TestClient]:
    with client_for(factory) as c:
        yield c


def test_s105_ac1_the_route_serves_one_card_per_counted_change(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(factory, MONDAY, WEDNESDAY)
    r = signed_in.get(f"/api/what-changed?since={MON.isoformat()}")
    assert r.status_code == 200
    assert r.headers["cache-control"] == "private, no-cache"
    assert r.json() == {
        "today": "2026-12-09",
        "since": "2026-12-07",
        "cards": [
            {
                "tower": "a",
                "was": "cheery",
                "now": "gloomy",
                "right": "price",
                "changed": None,
            },
            {
                "tower": "b",
                "was": "glum",
                "now": "giddy",
                "right": "business",
                "changed": {"fact": "wall", "value": "brick"},
            },
        ],
    }


def test_s105_ac2_no_since_gives_today_and_no_cards(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(factory, MONDAY, WEDNESDAY)
    r = signed_in.get("/api/what-changed")
    assert r.status_code == 200
    assert r.json() == {"today": "2026-12-09", "since": None, "cards": []}


def test_s105_ac2_no_frame_for_the_last_look_gives_no_cards_never_a_neighbour(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(factory, MONDAY, WEDNESDAY)
    r = signed_in.get(f"/api/what-changed?since={TUE.isoformat()}")
    assert r.json() == {"today": "2026-12-09", "since": "2026-12-08", "cards": []}


def test_s105_ac2_a_last_look_on_or_after_today_gives_no_cards(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(factory, MONDAY, WEDNESDAY)
    for since in (WED, date(2026, 12, 10)):
        r = signed_in.get(f"/api/what-changed?since={since.isoformat()}")
        assert r.status_code == 200
        assert r.json()["cards"] == [], since
        assert r.json()["today"] == "2026-12-09"


def test_s105_ac2_no_frames_at_all_gives_no_today_and_no_cards(
    signed_in: TestClient,
) -> None:
    for path in ("/api/what-changed", f"/api/what-changed?since={MON.isoformat()}"):
        r = signed_in.get(path)
        assert r.status_code == 200
        assert r.json() == {
            "today": None,
            "since": None if "since" not in path else "2026-12-07",
            "cards": [],
        }


def test_s105_ac2_no_counted_change_gives_no_cards(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(
        factory,
        MONDAY,
        frame(WED, entry("a", "glum"), entry("b", "glum"), entry("c", "cheery")),
    )
    r = signed_in.get(f"/api/what-changed?since={MON.isoformat()}")
    assert r.json()["cards"] == []


def test_s105_ac2_sample_mode_reads_no_table_and_gives_no_cards(
    factory: sessionmaker[Session],
) -> None:
    store(factory, MONDAY, WEDNESDAY)
    with (
        client_for(factory, sample=True) as c,
        StatementWatcher(factory.kw["bind"], reads=True) as watch,
    ):
        r = c.get(f"/api/what-changed?since={MON.isoformat()}")
    assert r.status_code == 404
    assert r.json() == {"detail": "No snapshots in sample mode"}
    assert watch.hits == []
    assert watch.statements > 0


def test_s105_ac2_a_since_that_is_not_a_date_answers_a_plain_error(
    signed_in: TestClient,
) -> None:
    r = signed_in.get("/api/what-changed?since=monday")
    assert r.status_code == 422
    assert r.json() == {"detail": "That request was not valid"}


def test_s105_ac2_closed_when_signed_out(factory: sessionmaker[Session]) -> None:
    store(factory, MONDAY, WEDNESDAY)
    with client_for(factory, signed=False) as c:
        r = c.get(f"/api/what-changed?since={MON.isoformat()}")
        listed = {getattr(x, "path", "") for x in all_routes(c.app.routes)}  # type: ignore[attr-defined]
    assert r.status_code == 401
    assert r.json() == {"detail": "Sign in first"}
    assert "/api/what-changed" in listed


def test_s105_ac2_three_queries_or_fewer_and_nothing_written(
    factory: sessionmaker[Session], signed_in: TestClient
) -> None:
    store(factory, MONDAY, WEDNESDAY)
    with StatementWatcher(factory.kw["bind"]) as watch:
        for path in ("/api/what-changed", f"/api/what-changed?since={MON.isoformat()}"):
            r = signed_in.get(path)
            assert r.status_code == 200
            assert 1 <= int(r.headers["x-db-queries"]) <= 3, (
                path,
                r.headers["x-db-queries"],
            )
    assert watch.hits == []
