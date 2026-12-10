"""Mood change rule v1: which change of mood counts for S101's "What changed?" card.

Provenance (constitution rules 3 and 9): `specs/501-price-zone-and-mood/plan.md`,
decision 7, and the spec's S501-AC23 (clarification 3, R21). A change counts only
if both moods are one of the four, they differ, and today's is Gloomy or Giddy.
Masked and Asleep are fog, never a change (constitution rule 2).

Pure: two mood values in, a yes or no out. No clock, no database.
Frozen alone, apart from `mood_v1`. A change is `mood_change_v2.py`, never an edit here.
"""

from __future__ import annotations

MOOD_CHANGE_RULES_VERSION = "mood_change_v1"

_FOUR_MOODS: frozenset[str] = frozenset({"gloomy", "glum", "cheery", "giddy"})
_COUNTS_INTO: frozenset[str] = frozenset({"gloomy", "giddy"})


def counts_as_change(last: object, today: object) -> bool:
    """True when the owner's last-seen mood and today's mood make a change that counts."""
    return (
        isinstance(last, str)
        and isinstance(today, str)
        and last in _FOUR_MOODS
        and today in _FOUR_MOODS
        and last != today
        and today in _COUNTS_INTO
    )
