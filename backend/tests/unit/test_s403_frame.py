"""S403-AC2, AC3, AC11 and AC13: the frame shape and its pure builder. Sample town only."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta, timezone

import pytest
from pydantic import ValidationError

from app.frames.build import NOT_MEASURED, frame_day, frame_from_world
from app.schemas.frame_v1 import FRAME_VERSION, FrameFact, FrameV1
from app.schemas.world_v1 import Fact, MoodFact, RulesVersion, WorldStateV1
from app.world.build import build_world
from app.world.inputs import read_sample_inputs

DAY = date(2026, 12, 1)
SIX_FACTS = {
    "mood",
    "wall",
    "statement_date",
    "returns_record",
    "thesis_flag",
    "analysis_date",
}
FORBIDDEN = (
    "price",
    "amount",
    "worth",
    "range",
    "size",
    "quantity",
    "currency",
    "name",
    "ticker",
)


def sample_world() -> WorldStateV1:
    return build_world(read_sample_inputs())


def sample_frame() -> FrameV1:
    return frame_from_world(sample_world(), DAY)


def keys(node: object) -> set[str]:
    found: set[str] = set()
    if isinstance(node, dict):
        for k, v in node.items():
            found.add(k)
            found |= keys(v)
    elif isinstance(node, list):
        for item in node:
            found |= keys(item)
    return found


def one_tower(wall: Fact, mood: MoodFact) -> WorldStateV1:
    """The sample town's first tower with its wall and mood swapped for the case under test."""
    world = sample_world()
    tower = world.towers[0].model_copy(update={"wall": wall, "mood": mood})
    return world.model_copy(update={"towers": [tower]})


CHEERY = MoodFact(
    value="cheery",
    source="mood_v1",
    as_of=DAY,
    reason="the price sits in the worth range",
)


# S403-AC2 ---------------------------------------------------------------------------------


def test_s403_ac2_an_entry_has_exactly_the_tower_id_and_six_facts() -> None:
    frame = sample_frame()
    assert frame.entries, "the sample town has towers"
    for entry in frame.model_dump(mode="json")["entries"]:
        assert set(entry) == {"tower"} | SIX_FACTS


def test_s403_ac2_no_price_amount_or_name_in_a_frame() -> None:
    dumped = sample_frame().model_dump(mode="json")
    for key in keys(dumped):
        assert not any(word in key for word in FORBIDDEN), key
    text = sample_frame().model_dump_json()
    for tower in sample_world().towers:
        assert tower.name not in text
        if tower.price.amount is not None:
            assert f'"{tower.price.amount}"' not in text


def test_s403_ac2_a_walls_deciding_number_is_dropped_and_only_fog_keeps_a_reason() -> (
    None
):
    world = sample_world()
    known_walls = [t for t in world.towers if t.wall.is_known() and t.wall.reason]
    assert known_walls, "the sample town has a known wall with a reason line"
    frame = frame_from_world(world, DAY)
    for entry in frame.entries:
        for name in SIX_FACTS:
            fact: FrameFact = getattr(entry, name)
            if fact.is_fog():
                assert fact.reason
            else:
                assert fact.reason is None


def test_s403_ac2_the_shape_refuses_extra_keys_and_a_known_fact_with_a_reason() -> None:
    with pytest.raises(ValidationError):
        FrameFact(value="brick", source="wall_v1", as_of=DAY, reason="net debt 1.2x")
    with pytest.raises(ValidationError):
        FrameFact.model_validate({"value": None, "reason": "x", "price": "10"})
    with pytest.raises(ValidationError):
        FrameFact(value=None)  # fog needs a reason
    with pytest.raises(ValidationError):
        FrameFact(value="brick", source="wall_v1")  # known needs an as-of


def test_s403_ac2_the_frame_carries_its_version_and_the_rule_versions() -> None:
    world = sample_world()
    frame = frame_from_world(world, DAY)
    assert frame.frame_version == FRAME_VERSION == "frame_v1"
    assert frame.day == DAY
    assert frame.rules_version.world_rules == world.rules_version.world_rules
    assert frame.rules_version.mood == world.rules_version.mood


def test_s403_ac2_moods_and_walls_equal_the_world_answer() -> None:
    world = sample_world()
    frame = frame_from_world(world, DAY)
    assert [e.tower for e in frame.entries] == [t.id for t in world.towers]
    for entry, tower in zip(frame.entries, world.towers, strict=True):
        assert entry.mood.value == tower.mood.value
        assert entry.wall.value == tower.wall.value
        assert entry.wall.is_fog() == tower.wall.is_fog()
        assert entry.mood.is_fog() == tower.mood.is_fog()


# S403-AC3 ---------------------------------------------------------------------------------


def test_s403_ac3_unmeasured_facts_are_fog_not_measured_yet() -> None:
    for entry in sample_frame().entries:
        for name in ("returns_record", "thesis_flag", "analysis_date"):
            fact: FrameFact = getattr(entry, name)
            assert fact.is_fog()
            assert fact.value is None
            assert fact.reason == NOT_MEASURED == "Not measured yet"


def test_s403_ac3_the_statement_date_is_the_walls_as_of() -> None:
    wall = Fact(
        value="brick",
        source="statement 2026-09-30",
        as_of=date(2026, 9, 30),
        reason="net debt 2.1x EBITDA",
    )
    entry = frame_from_world(one_tower(wall, CHEERY), DAY).entries[0]
    assert entry.statement_date.value == "2026-09-30"
    assert entry.statement_date.as_of == date(2026, 9, 30)
    assert entry.statement_date.source == "statement 2026-09-30"
    assert entry.wall.value == "brick"
    assert entry.wall.reason is None


@pytest.mark.parametrize(
    "wall",
    [
        Fact(value="unsurveyed", reason="net debt not stored"),
        Fact(value="not_applicable", reason="fund: no balance sheet of its own"),
        Fact(value=None, reason="no statement stored"),
    ],
)
def test_s403_ac3_a_fog_wall_gives_a_fog_statement_date(wall: Fact) -> None:
    entry = frame_from_world(one_tower(wall, CHEERY), DAY).entries[0]
    assert entry.wall.is_fog()
    assert entry.wall.reason == wall.reason
    assert entry.statement_date.is_fog()
    assert entry.statement_date.value is None
    assert entry.statement_date.reason


@pytest.mark.parametrize(
    "mood",
    [
        MoodFact(value="masked", reason="no worth range stored"),
        MoodFact(value="asleep", reason="the price is older than 5 days"),
    ],
)
def test_s403_ac3_masked_and_asleep_moods_stay_fog_with_their_reason(
    mood: MoodFact,
) -> None:
    wall = Fact(value="granite", source="statement 2026-09-30", as_of=date(2026, 9, 30))
    entry = frame_from_world(one_tower(wall, mood), DAY).entries[0]
    assert entry.mood.is_fog()
    assert entry.mood.value == mood.value
    assert entry.mood.reason == mood.reason


def test_s403_ac3_a_known_mood_drops_its_reason_line() -> None:
    wall = Fact(value="granite", source="statement 2026-09-30", as_of=date(2026, 9, 30))
    entry = frame_from_world(one_tower(wall, CHEERY), DAY).entries[0]
    assert entry.mood.value == "cheery"
    assert entry.mood.reason is None
    assert entry.mood.as_of == DAY


# S403-AC11 --------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("now", "day"),
    [
        (datetime(2026, 6, 30, 21, 0, tzinfo=UTC), date(2026, 6, 30)),
        (datetime(2026, 12, 30, 21, 30, tzinfo=UTC), date(2026, 12, 30)),
        (
            datetime(2026, 7, 1, 0, 30, tzinfo=timezone(timedelta(hours=2))),
            date(2026, 6, 30),
        ),
    ],
)
def test_s403_ac11_the_frame_day_is_the_runs_utc_date(now: datetime, day: date) -> None:
    assert frame_day(now) == day


def test_s403_ac11_a_time_without_a_zone_is_refused() -> None:
    with pytest.raises(ValueError, match="time zone"):
        frame_day(datetime(2026, 6, 30, 21, 0))  # noqa: DTZ001  (the case under test)


# S403-AC13 --------------------------------------------------------------------------------


def test_s403_ac13_an_empty_town_gives_a_frame_with_no_entries() -> None:
    empty = WorldStateV1(
        rules_version=RulesVersion(world_rules="world_rules_v1", mood="mood_v1"),
        as_of=None,
        mode="real",
        places=[],
        towers=[],
        note="No holdings yet.",
    )
    frame = frame_from_world(empty, DAY)
    assert frame.entries == []
    assert frame.day == DAY
    assert FrameV1.model_validate(frame.model_dump(mode="json")) == frame


def test_s403_ac2_a_frame_survives_a_json_round_trip() -> None:
    frame = sample_frame()
    assert FrameV1.model_validate_json(frame.model_dump_json()) == frame


def test_s403_ac2_the_builder_leaves_the_world_answer_unchanged() -> None:
    world = sample_world()
    before = world.model_dump_json()
    frame_from_world(world, DAY)
    assert world.model_dump_json() == before
