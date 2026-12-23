"""Look back rule v1: the seals and how many months after the why each one comes due.

Provenance (constitution rules 3 and 9): `specs/108-book-of-wisdom/plan.md`, decision 1, and S108-AC1. Aladdin counts
182 and 365 days (`reuse-parts/backend/app/records/journal.py`); this counts calendar months, a day the owner can name.

Frozen with `world_rules/look_back_v1.py` once S108-T2 stores a seal. A change is `look_back_v2.py`, never an edit here.
"""

from __future__ import annotations

from typing import Literal

LOOK_BACK_RULES_VERSION = "look_back_v1"

Seal = Literal["six", "twelve"]

# The latest first: from its day on, a later seal takes the place of an earlier one.
SEAL_MONTHS: tuple[tuple[Seal, int], ...] = (("twelve", 12), ("six", 6))
