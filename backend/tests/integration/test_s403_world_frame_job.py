"""S403-AC1, AC5 (job half), AC6, AC7 (job half), AC12: the nightly frame job on throw-away SQLite.

The sample town is stored as rows (made-up names only). The job runs with a fixed clock.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import UTC, date, datetime
from typing import NamedTuple

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.frames.build import frame_from_world
from app.frames.store import read_frame, store_frame
from app.jobs import world_frame
from app.jobs.__main__ import main
from app.models import Base
from app.models.world_frames import WorldFrame
from app.world.build import build_world
from app.world.sample_town import SampleTown
from app.world.sources import RealSource
from tests.integration.world_town import seed_town


class Mode(NamedTuple):
    sample_mode: bool


REAL = Mode(False)
SAMPLE = Mode(True)
DAY = date(2026, 12, 1)
NIGHT = datetime(2026, 12, 1, 21, 0, tzinfo=UTC)


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


@pytest.fixture()
def town(factory: sessionmaker[Session]) -> SampleTown:
    return seed_town(factory)


def count(factory: sessionmaker[Session]) -> int:
    with factory() as s:
        return s.scalar(select(func.count()).select_from(WorldFrame)) or 0


def at(day: date) -> datetime:
    return datetime(day.year, day.month, day.day, 21, 0, tzinfo=UTC)


# S403-AC1 ---------------------------------------------------------------------------------


def test_s403_ac1_the_job_stores_one_frame_matching_the_world_answer(
    factory: sessionmaker[Session], town: SampleTown
) -> None:
    assert world_frame.run(factory, NIGHT, REAL) == 0
    with factory() as s:
        frame = read_frame(s, DAY)
        world = build_world(RealSource(s, today=lambda: DAY).inputs())
    assert frame is not None
    assert count(factory) == 1
    assert frame.frame_version == "frame_v1"
    assert frame.rules_version.world_rules == world.rules_version.world_rules
    assert frame.rules_version.mood == world.rules_version.mood
    assert len(frame.entries) == len(world.towers) == len(town.companies)
    for entry, tower in zip(frame.entries, world.towers, strict=True):
        assert entry.tower == tower.id
        assert entry.mood.value == tower.mood.value
        assert entry.wall.value == tower.wall.value
        if tower.mood.value in ("masked", "asleep"):
            assert entry.mood.is_fog() and entry.mood.reason


def test_s403_ac1_moods_are_judged_on_the_frame_day(
    factory: sessionmaker[Session], town: SampleTown
) -> None:
    later = date(2027, 3, 1)
    world_frame.run(factory, at(later), REAL)
    with factory() as s:
        frame = read_frame(s, later)
        world = build_world(RealSource(s, today=lambda: later).inputs())
    assert frame == frame_from_world(world, later)


# S403-AC5 (job half) ----------------------------------------------------------------------


def test_s403_ac5_a_missed_night_stays_a_gap_and_the_job_stores_only_its_day(
    factory: sessionmaker[Session], town: SampleTown
) -> None:
    d2, d1, d0, d_next = (
        date(2026, 11, 29),
        date(2026, 11, 30),
        DAY,
        date(2026, 12, 2),
    )
    world_frame.run(factory, at(d2), REAL)
    world_frame.run(factory, at(d0), REAL)
    assert world_frame.run(factory, at(d_next), REAL) == 0
    with factory() as s:
        assert read_frame(s, d1) is None
        assert [
            r.day for r in s.scalars(select(WorldFrame).order_by(WorldFrame.day))
        ] == [
            d2,
            d0,
            d_next,
        ]


def test_s403_ac5_a_second_run_the_same_night_stores_nothing(
    factory: sessionmaker[Session], town: SampleTown
) -> None:
    assert world_frame.run(factory, NIGHT, REAL) == 0
    assert world_frame.run(factory, at(DAY).replace(minute=30), REAL) == 0
    assert count(factory) == 1


# S403-AC6 ---------------------------------------------------------------------------------


def test_s403_ac6_a_failing_build_stores_nothing_and_exits_non_zero(
    factory: sessionmaker[Session], town: SampleTown, monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken(*_a: object, **_k: object) -> None:
        raise RuntimeError("part way")

    monkeypatch.setattr(world_frame, "build_world", broken)
    assert world_frame.run(factory, NIGHT, REAL) == 1
    assert count(factory) == 0


def test_s403_ac6_a_failing_store_stores_nothing_and_exits_non_zero(
    factory: sessionmaker[Session], town: SampleTown, monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken(session: Session, *_a: object) -> bool:
        session.add(WorldFrame())  # a part-built row, then the failure
        raise RuntimeError("part way")

    monkeypatch.setattr(world_frame, "store_frame", broken)
    assert world_frame.run(factory, NIGHT, REAL) == 1
    assert count(factory) == 0


def test_s403_ac6_no_database_exits_non_zero() -> None:
    assert world_frame.run(None, NIGHT, REAL) == 1


# S403-AC7 (job half) ----------------------------------------------------------------------


def test_s403_ac7_sample_mode_stores_nothing_and_opens_no_session(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture
) -> None:
    opened: list[int] = []

    def spy() -> Session:
        opened.append(1)
        return factory()

    with caplog.at_level(logging.INFO, logger="app.jobs.world_frame"):
        assert world_frame.run(spy, NIGHT, SAMPLE) == 0
    assert opened == []
    assert count(factory) == 0
    assert [r.getMessage() for r in caplog.records] == [
        "world-frame 2026-12-01: nothing stored, sample mode is on"
    ]


# S403-AC12 --------------------------------------------------------------------------------


def holdings_words(town: SampleTown) -> list[str]:
    words: list[str] = []
    for c in town.companies:
        words += [c.name, c.ticker, c.id]
    return words + ["gloomy", "glum", "cheery", "giddy", "masked", "asleep"]


def run_logged(
    caplog: pytest.LogCaptureFixture, job: Callable[[], int]
) -> tuple[int, list[str]]:
    caplog.clear()
    with caplog.at_level(logging.INFO, logger="app.jobs.world_frame"):
        code = job()
    return code, [r.getMessage() for r in caplog.records]


def test_s403_ac12_log_lines_hold_day_count_and_outcome_only(
    factory: sessionmaker[Session],
    town: SampleTown,
    caplog: pytest.LogCaptureFixture,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    n = len(town.companies)
    _, stored = run_logged(caplog, lambda: world_frame.run(factory, NIGHT, REAL))
    _, again = run_logged(caplog, lambda: world_frame.run(factory, NIGHT, REAL))
    _, sample = run_logged(caplog, lambda: world_frame.run(factory, NIGHT, SAMPLE))
    secret = town.companies[0].name

    def broken(*_a: object, **_k: object) -> None:
        raise ValueError(f"bad row for {secret} at 12.5")

    monkeypatch.setattr(world_frame, "build_world", broken)
    code, failed = run_logged(
        caplog,
        lambda: world_frame.run(factory, at(date(2026, 12, 2)), REAL),
    )
    assert stored == [f"world-frame 2026-12-01: stored, {n} towers"]
    assert again == [
        f"world-frame 2026-12-01: already stored, nothing changed, {n} towers"
    ]
    assert sample == ["world-frame 2026-12-01: nothing stored, sample mode is on"]
    assert code == 1
    assert failed == ["world-frame 2026-12-02: failed, ValueError"]
    text = "\n".join(stored + again + sample + failed).lower()
    for word in holdings_words(town):
        assert word.lower() not in text, word
    assert "12.5" not in text


def test_s403_ac12_an_unknown_job_name_exits_2(
    caplog: pytest.LogCaptureFixture,
) -> None:
    assert main(["no-such-job"]) == 2
    assert main([]) == 2


def test_s403_ac15_the_job_and_a_second_store_agree_on_once_a_night(
    factory: sessionmaker[Session], town: SampleTown
) -> None:
    world_frame.run(factory, NIGHT, REAL)
    with factory() as s:
        frame = read_frame(s, DAY)
        assert frame is not None
        assert store_frame(s, frame, NIGHT) is False
    assert count(factory) == 1
