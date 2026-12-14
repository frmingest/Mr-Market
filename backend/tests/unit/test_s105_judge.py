"""S105-T1: the judge (what_changed_v1). Criteria: S105-AC3, AC4; unit parts of AC1, AC2, AC6.

Made-up frame entries only. The expected answers are worked out here a second way, from the spec's words.
"""

from __future__ import annotations

import ast
import itertools
from datetime import date
from pathlib import Path

import pytest

from app.engine.tables.mood_v1 import MOOD_VALUES
from app.engine.world_rules import what_changed_v1
from app.engine.world_rules.what_changed_v1 import FACT_ORDER, Changed, judge
from app.schemas.frame_v1 import FrameEntry, FrameFact, FrameMood

MON, TUE = date(2026, 12, 7), date(2026, 12, 8)
FOG = FrameFact(value=None, reason="Not measured yet")


def known(value: str, day: date = MON) -> FrameFact:
    return FrameFact(value=value, source="made-up", as_of=day)


def mood(value: str) -> FrameMood:
    if value in ("masked", "asleep"):
        return FrameMood(value=value, reason="made-up reason")  # type: ignore[arg-type]
    return FrameMood(value=value, source="mood_v1", as_of=MON)  # type: ignore[arg-type]


def entry(m: str = "cheery", **facts: FrameFact) -> FrameEntry:
    base: dict[str, FrameFact] = {
        "wall": known("granite"),
        "statement_date": known("2026-09-30"),
        "returns_record": FOG,
        "thesis_flag": FOG,
        "analysis_date": FOG,
    }
    base.update(facts)
    return FrameEntry(tower="made-up-1", mood=mood(m), **base)


# S105-AC1 and AC2 (unit): which changes count --------------------------------------------


def test_s105_ac1_the_judge_counts_only_s501s_six_pairs() -> None:
    counted = {
        (a, b)
        for a, b in itertools.product(MOOD_VALUES, repeat=2)
        if judge(entry(a), entry(b)).counts
    }
    assert counted == {
        ("glum", "gloomy"),
        ("cheery", "gloomy"),
        ("giddy", "gloomy"),
        ("gloomy", "giddy"),
        ("glum", "giddy"),
        ("cheery", "giddy"),
    }


def test_s105_ac2_no_earlier_frame_never_counts() -> None:
    for m in MOOD_VALUES:
        assert judge(None, entry(m)).counts is False
        assert judge(entry(m), None).counts is False


# S105-AC3: every combination ---------------------------------------------------------------

# Each non-wall fact, across the two nights: same known word, a different known word, fog in both,
# fog then known, known then fog.
STATES = ("same", "different", "fog_both", "fog_to_known", "known_to_fog")


def pair(state: str, key: str) -> tuple[FrameFact, FrameFact]:
    old, new = known(f"{key}-a"), known(f"{key}-b")
    return {
        "same": (old, old),
        "different": (old, new),
        "fog_both": (FOG, FOG),
        "fog_to_known": (FOG, new),
        "known_to_fog": (old, FOG),
    }[state]


def expected(wall_same: bool, states: dict[str, str]) -> tuple[str, Changed | None]:
    """The spec, said a second way: AC4's fog first, then AC3's any-difference, then the price."""
    if states["returns_record"] in ("fog_to_known", "known_to_fog"):
        return "fog", None
    differing = (["wall"] if not wall_same else []) + [
        k
        for k in FACT_ORDER[1:]
        if states[k] in ("different", "fog_to_known", "known_to_fog")
    ]
    if not differing:
        return "price", None
    first = differing[0]
    if first == "wall":
        return "business", Changed("wall", "brick")
    state = states[first]
    return "business", Changed(first, None if state == "known_to_fog" else f"{first}-b")  # type: ignore[arg-type]


def test_s105_ac3_every_combination_of_equal_and_different_facts() -> None:
    others = FACT_ORDER[1:]
    seen = {"price": 0, "business": 0, "fog": 0}
    for wall_same in (True, False):
        for combo in itertools.product(STATES, repeat=len(others)):
            states = dict(zip(others, combo, strict=True))
            last_facts = {k: pair(s, k)[0] for k, s in states.items()}
            today_facts = {k: pair(s, k)[1] for k, s in states.items()}
            last = entry("cheery", wall=known("granite"), **last_facts)
            today = entry(
                "gloomy", wall=known("granite" if wall_same else "brick"), **today_facts
            )
            got = judge(last, today)
            assert (got.right, got.changed) == expected(wall_same, states), (
                wall_same,
                states,
            )
            seen[got.right] += 1
    assert all(seen.values()), seen
    assert sum(seen.values()) == 2 * 5**4


def test_s105_ac3_all_equal_and_no_new_report_is_only_the_price() -> None:
    got = judge(entry("cheery"), entry("gloomy"))
    assert (got.right, got.changed) == ("price", None)


def test_s105_ac3_a_new_report_is_the_business() -> None:
    got = judge(entry("cheery"), entry("gloomy", statement_date=known("2026-12-31")))
    assert got.right == "business"
    assert got.changed == Changed("statement_date", "2026-12-31")


def test_s105_ac3_the_walls_change_is_named_first() -> None:
    got = judge(
        entry("cheery"),
        entry("gloomy", wall=known("brick"), statement_date=known("2026-12-31")),
    )
    assert got.changed == Changed("wall", "brick")


# S105-AC4: fog is "Can't tell yet" ---------------------------------------------------------


@pytest.mark.parametrize("missing", ["last", "today"])
def test_s105_ac4_a_missing_entry_is_cant_tell_yet(missing: str) -> None:
    e = entry("gloomy")
    got = judge(None, e) if missing == "last" else judge(e, None)
    assert (got.right, got.changed) == ("fog", None)


@pytest.mark.parametrize(
    "wall",
    [FrameFact(value="unsurveyed", reason="x"), FrameFact(value=None, reason="x")],
)
@pytest.mark.parametrize("side", ["last", "today", "both"])
def test_s105_ac4_a_fog_wall_in_either_night_is_cant_tell_yet(
    wall: FrameFact, side: str
) -> None:
    last = entry("cheery", wall=wall) if side in ("last", "both") else entry("cheery")
    today = entry("gloomy", wall=wall) if side in ("today", "both") else entry("gloomy")
    assert judge(last, today).right == "fog"


def test_s105_ac4_a_one_sided_returns_record_is_cant_tell_yet_even_with_a_wall_change() -> (
    None
):
    last = entry("cheery", returns_record=FOG)
    today = entry("gloomy", returns_record=known("Thin"), wall=known("brick"))
    got = judge(last, today)
    assert (got.right, got.changed) == ("fog", None)


def test_s105_ac4_fog_in_both_nights_counts_as_equal() -> None:
    # S403's three unmeasured facts are fog every night: that alone is never "Can't tell yet".
    assert judge(entry("cheery"), entry("gloomy")).right == "price"


# S105-AC6 (unit): no price is read ---------------------------------------------------------


def test_s105_ac6_the_judge_imports_no_price_or_money_code() -> None:
    tree = ast.parse(Path(what_changed_v1.__file__).read_text(encoding="utf-8"))
    imported: list[str] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module:
            imported.append(node.module)
            imported += [a.name for a in node.names]
        elif isinstance(node, ast.Import):
            imported += [a.name for a in node.names]
    text = " ".join(imported).lower()
    for word in (
        "price",
        "money",
        "worth",
        "range",
        "world_v1",
        "gather",
        "sources",
        "datetime",
        "clock",
    ):
        assert word not in text, word
    assert set(imported) <= {
        "__future__",
        "annotations",
        "dataclasses",
        "dataclass",
        "typing",
        "Literal",
        "app.engine.world_rules.mood_change_v1",
        "counts_as_change",
        "app.schemas.frame_v1",
        "FrameEntry",
        "FrameFact",
    }
