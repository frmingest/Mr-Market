"""The insert-only frame store (S403-T2, plan decisions 1 and 6).

`store_frame` inserts one row and commits. A second frame for the same day hits the unique key;
the insert is rolled back, nothing is changed, and it answers False ("already stored", S403-AC15).
Two starts that race are settled by that key, not by a check first. Nothing here updates or
deletes a frame; only the owner's full delete and bring back remove any (S905). The reads answer the stored `frame_v1` shape, or None.
"""

from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.world_frames import WorldFrame
from app.schemas.frame_v1 import FrameRules, FrameV1


def store_frame(session: Session, frame: FrameV1, built_at: datetime) -> bool:
    """Insert the frame for its day. True: stored. False: that day already has one (unchanged)."""
    if built_at.tzinfo is None:
        raise ValueError("built_at needs a time zone")
    dumped = frame.model_dump(mode="json")
    session.add(
        WorldFrame(
            day=frame.day,
            frame_version=frame.frame_version,
            world_rules_version=frame.rules_version.world_rules,
            mood_version=frame.rules_version.mood,
            built_at=built_at,
            payload=dumped["entries"],
        )
    )
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        if read_frame(session, frame.day) is None:
            raise  # not the unique day: a real failure, never "already stored"
        return False
    return True


def _frame(row: WorldFrame) -> FrameV1:
    return FrameV1.model_validate(
        {
            "frame_version": row.frame_version,
            "day": row.day,
            "rules_version": FrameRules(
                world_rules=row.world_rules_version, mood=row.mood_version
            ),
            "entries": row.payload,
        }
    )


def read_frame(session: Session, day: date) -> FrameV1 | None:
    """The frame stored for exactly that day; a missing night is None, never a neighbour (S403-AC5)."""
    row = session.scalars(select(WorldFrame).where(WorldFrame.day == day)).first()
    return None if row is None else _frame(row)


def read_latest(session: Session) -> FrameV1 | None:
    """The newest stored frame, or None when there is none."""
    row = session.scalars(
        select(WorldFrame).order_by(WorldFrame.day.desc()).limit(1)
    ).first()
    return None if row is None else _frame(row)


def read_latest_and(
    session: Session, day: date
) -> tuple[FrameV1 | None, FrameV1 | None]:
    """The newest frame and the frame for exactly `day`, in one query (S105 plan decision 5)."""
    newest = select(func.max(WorldFrame.day)).scalar_subquery()
    rows = session.scalars(
        select(WorldFrame).where(or_(WorldFrame.day == newest, WorldFrame.day == day))
    ).all()
    by_day = {row.day: row for row in rows}
    latest = _frame(by_day[max(by_day)]) if by_day else None
    old = by_day.get(day)
    return latest, None if old is None else _frame(old)
