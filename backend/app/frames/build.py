"""The pure frame builder (S403, plan decision 2): the world answer in, one `FrameV1` out.

No clock, no database, no network. The job builds the world with S401's own rules, judged
on the frame day, and this module only keeps the six facts each tower's entry holds:
moods and walls as the world answer has them, the statement date from the wall's as-of,
and fog "Not measured yet" for what no spec measures yet (S403-AC3).
"""

from __future__ import annotations

from datetime import UTC, date, datetime

from app.schemas.frame_v1 import (
    FRAME_VERSION,
    FrameEntry,
    FrameFact,
    FrameMood,
    FrameRules,
    FrameV1,
)
from app.schemas.world_v1 import Fact, MoodFact, Tower, WorldStateV1

NOT_MEASURED = "Not measured yet"
NO_STATEMENT_DATE = "No statement date: the wall is not measured"


def frame_day(now: datetime) -> date:
    """The frame day is the run's UTC date (S403-AC11, plan decision 5). A naive time is refused."""
    if now.tzinfo is None or now.utcoffset() is None:
        raise ValueError("the run time needs a time zone")
    return now.astimezone(UTC).date()


def _fact(fact: Fact) -> FrameFact:
    """Known: value, source, as-of; the reason line (a deciding number) is dropped. Fog: as is."""
    if fact.is_fog():
        return FrameFact(value=fact.value, reason=fact.reason)
    return FrameFact(value=fact.value, source=fact.source, as_of=fact.as_of)


def _mood(mood: MoodFact) -> FrameMood:
    if mood.is_fog():
        return FrameMood(value=mood.value, reason=mood.reason)
    return FrameMood(value=mood.value, source=mood.source, as_of=mood.as_of)


def _statement_date(wall: Fact) -> FrameFact:
    """The wall's as-of, with its source. A fog wall, or one with no as-of, gives fog."""
    if wall.is_fog() or wall.as_of is None or not wall.source:
        return FrameFact(value=None, reason=NO_STATEMENT_DATE)
    return FrameFact(value=wall.as_of.isoformat(), source=wall.source, as_of=wall.as_of)


def _not_measured() -> FrameFact:
    return FrameFact(value=None, reason=NOT_MEASURED)


def _entry(tower: Tower) -> FrameEntry:
    return FrameEntry(
        tower=tower.id,
        mood=_mood(tower.mood),
        wall=_fact(tower.wall),
        statement_date=_statement_date(tower.wall),
        returns_record=_not_measured(),
        thesis_flag=_not_measured(),
        analysis_date=_not_measured(),
    )


def frame_from_world(world: WorldStateV1, day: date) -> FrameV1:
    """One entry per tower, in the world answer's order. An empty town is a frame too (S403-AC13)."""
    return FrameV1(
        frame_version=FRAME_VERSION,
        day=day,
        rules_version=FrameRules(
            world_rules=world.rules_version.world_rules, mood=world.rules_version.mood
        ),
        entries=[_entry(t) for t in world.towers],
    )
