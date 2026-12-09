"""Mr Market's mood until S501's rule exists (S401 plan, "Dependencies").

Every tower is Masked with this reason and `rules_version.mood` stays null. S401-T8
replaces this stub with the real rule, including Asleep for a stale price.
"""

from __future__ import annotations

from app.schemas.world_v1 import Fact

MOOD_PENDING = "Mr Market's mood rule is not built yet"
MOOD_RULES_VERSION: str | None = None


def stub_mood() -> Fact:
    return Fact(value="masked", reason=MOOD_PENDING)
