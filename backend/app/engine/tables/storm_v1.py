"""Storm rule v1: the three falls and how a storm price is rounded.

Provenance (constitution rule 3): `specs/111-storm-bell/plan.md`, decision 1, and S111-AC5. New in Mr Market; no
Aladdin source. A fall is a share (ET-10). Frozen as one rule version with `world_rules/storm_v1.py`: a change is
`storm_v2.py`, never an edit here.
"""

from __future__ import annotations

from decimal import Decimal

STORM_RULES_VERSION = "storm_v1"

FALLS: tuple[Decimal, ...] = (Decimal("0.20"), Decimal("0.35"), Decimal("0.50"))

# Four decimals when today's price is under this, else two.
SMALL_PRICE_UNDER = Decimal(1)
SMALL_STEP = Decimal("0.0001")
STEP = Decimal("0.01")
