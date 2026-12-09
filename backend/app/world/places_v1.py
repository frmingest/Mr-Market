"""The places of v1 (D-001): four, each open or later with a reason.

The ids are the keys a town file's `places_later` may use. A place not listed as later
is open. A reason for a place that is not here is refused, so a typo cannot hide.
"""

from __future__ import annotations

from collections.abc import Mapping

from app.schemas.world_v1 import Place

PLACES: tuple[tuple[str, str], ...] = (
    ("practice_yard", "The practice yard"),
    ("courtyard", "The courtyard"),
    ("holding_lands", "Your lands"),
    ("book_of_wisdom", "The Book of Wisdom"),
)
PLACE_IDS: tuple[str, ...] = tuple(pid for pid, _ in PLACES)


def build_places(later: Mapping[str, str]) -> list[Place]:
    """D-001's four places in fixed order. `later` maps a place id to its reason."""
    for key in later:
        if key not in PLACE_IDS:
            raise ValueError(f"{key!r} is not a place in places_v1")
    return [
        Place(id=pid, name=name, state="later", reason=later[pid])
        if pid in later
        else Place(id=pid, name=name, state="open")
        for pid, name in PLACES
    ]
