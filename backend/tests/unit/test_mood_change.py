"""S501-T2: which mood changes count for S101's "What changed?" card (mood_change_v1)."""

from __future__ import annotations

import ast
import itertools
from pathlib import Path

from app.engine.tables.mood_v1 import MOOD_VALUES
from app.engine.world_rules import mood_change_v1
from app.engine.world_rules.mood_change_v1 import counts_as_change

FOUR = {"gloomy", "glum", "cheery", "giddy"}


def test_s501_ac23_thirty_six_pairs_six_count() -> None:
    pairs = list(itertools.product(MOOD_VALUES, repeat=2))
    assert len(pairs) == 36
    counted = {(last, today) for last, today in pairs if counts_as_change(last, today)}
    assert counted == {
        ("glum", "gloomy"),
        ("cheery", "gloomy"),
        ("giddy", "gloomy"),
        ("gloomy", "giddy"),
        ("glum", "giddy"),
        ("cheery", "giddy"),
    }
    # The spec's rule, said a second way: both of the four, different, and today Gloomy or Giddy.
    for last, today in pairs:
        expected = (
            last in FOUR
            and today in FOUR
            and last != today
            and today in {"gloomy", "giddy"}
        )
        assert counts_as_change(last, today) is expected, (last, today)


def test_s501_ac23_unknown_or_missing_mood_never_counts() -> None:
    for last, today in [
        (None, "gloomy"),
        ("gloomy", None),
        ("", "giddy"),
        ("Gloomy", "giddy"),
        ("glum", "GIDDY"),
    ]:
        assert counts_as_change(last, today) is False


def test_s501_ac23_rule_reads_the_frozen_table_and_no_clock() -> None:
    source = Path(mood_change_v1.__file__).read_text(encoding="utf-8")
    tree = ast.parse(source)
    calls = {
        n.func.attr
        for n in ast.walk(tree)
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute)
    }
    assert not calls & {"now", "today", "time", "utcnow"}
    assert mood_change_v1.MOOD_CHANGE_RULES_VERSION == "mood_change_v1"
