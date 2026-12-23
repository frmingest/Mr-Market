"""S403-AC15: once a night, never changed. The insert-only frame store on throw-away SQLite."""

from __future__ import annotations

import re
from collections.abc import Iterator
from datetime import UTC, date, datetime
from pathlib import Path

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from app.frames.build import frame_from_world
from app.frames.store import read_frame, read_latest, store_frame
from app.models import Base
from app.models.world_frames import WorldFrame
from app.world.build import build_world
from app.world.inputs import read_sample_inputs

APP = Path(__file__).resolve().parents[2] / "app"
DAY = date(2026, 12, 1)
NIGHT = datetime(2026, 12, 1, 21, 0, tzinfo=UTC)
RETRY = datetime(2026, 12, 1, 21, 30, tzinfo=UTC)


@pytest.fixture()
def session(tmp_path: Path) -> Iterator[Session]:
    engine = create_engine(f"sqlite:///{tmp_path / 'frames.db'}")
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine)() as s:
        yield s


def frame_for(day: date):  # type: ignore[no-untyped-def]
    return frame_from_world(build_world(read_sample_inputs()), day)


def row_bytes(session: Session) -> list[tuple[object, ...]]:
    rows = session.execute(
        select(
            WorldFrame.id,
            WorldFrame.day,
            WorldFrame.frame_version,
            WorldFrame.world_rules_version,
            WorldFrame.mood_version,
            WorldFrame.built_at,
            WorldFrame.payload,
        ).order_by(WorldFrame.day)
    ).all()
    return [tuple(r) for r in rows]


def test_s403_ac15_a_second_store_for_the_same_day_stores_nothing(
    session: Session,
) -> None:
    assert store_frame(session, frame_for(DAY), NIGHT) is True
    before = row_bytes(session)
    assert store_frame(session, frame_for(DAY), RETRY) is False
    session.expire_all()
    assert row_bytes(session) == before
    assert len(before) == 1


def test_s403_ac15_the_stored_frame_reads_back_unchanged(session: Session) -> None:
    frame = frame_for(DAY)
    store_frame(session, frame, NIGHT)
    assert read_frame(session, DAY) == frame
    assert read_latest(session) == frame


def test_s403_ac15_a_missing_night_reads_none_and_latest_is_the_newest(
    session: Session,
) -> None:
    store_frame(session, frame_for(date(2026, 11, 29)), NIGHT)
    store_frame(session, frame_for(DAY), NIGHT)
    assert read_frame(session, date(2026, 11, 30)) is None
    latest = read_latest(session)
    assert latest is not None and latest.day == DAY


def test_s403_ac15_no_frames_reads_none(session: Session) -> None:
    assert read_latest(session) is None
    assert read_frame(session, DAY) is None


def test_s403_ac15_a_time_without_a_zone_is_refused(session: Session) -> None:
    with pytest.raises(ValueError, match="time zone"):
        store_frame(session, frame_for(DAY), datetime(2026, 12, 1, 21, 0))  # noqa: DTZ001
    assert row_bytes(session) == []


def test_s403_ac15_another_integrity_failure_is_not_already_stored(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from sqlalchemy.exc import IntegrityError

    def broken_commit() -> None:
        raise IntegrityError("INSERT", {}, Exception("NOT NULL failed"))

    monkeypatch.setattr(session, "commit", broken_commit)
    with pytest.raises(IntegrityError):
        store_frame(session, frame_for(DAY), NIGHT)


_SQL_WRITE = re.compile(
    r"\b(UPDATE\s+world_frames|DELETE\s+FROM\s+world_frames)\b", re.IGNORECASE
)
_ORM_WRITE = re.compile(r"\b(update|delete)\s*\(\s*WorldFrame\b")


def test_s403_ac15_no_update_or_delete_names_world_frames() -> None:
    hits: list[str] = []
    for path in APP.rglob("*.py"):
        text = path.read_text(encoding="utf-8")
        for pattern in (_SQL_WRITE, _ORM_WRITE):
            hits += [f"{path.name}: {m.group(0)}" for m in pattern.finditer(text)]
        if "WorldFrame" in text and re.search(r"\.delete\(|\.merge\(", text):
            hits.append(f"{path.name}: delete or merge near WorldFrame")
    assert hits == []


def test_s403_ac15_only_the_owners_full_delete_removes_a_frame() -> None:
    """A delete by table names no model, so the scan above cannot see it: it may live in one file, with one caller."""
    mine = APP / "records" / "my_data" / "store.py"
    route = APP / "api" / "my_data.py"
    texts = {p: p.read_text(encoding="utf-8") for p in APP.rglob("*.py")}
    assert [p for p, text in texts.items() if ".delete()" in text] == [mine]
    callers = [
        p
        for p, text in texts.items()
        if p != mine and re.search(r"my_data(\.store| import .*\bstore\b)", text)
    ]
    assert set(callers) == {
        route,
        APP / "api" / "holdings.py",
    }  # holdings: the lock only
    assert "delete_" not in texts[APP / "api" / "holdings.py"]
