"""World rules v2: the edges that decide a tower's wall and size, and the owner currency.

Provenance (constitution rules 3 and 9): taken from Aladdin
`backend/app/domain/game_mapping/v1.py` at commit `7ced1af`, and quoted in
`specs/401-world-state/plan.md`, Decision 1. Aladdin's percent weights become
exact fractions here (0.15, not 15). Not copied: Aladdin's freshness, vault,
siege and shantytown numbers, which this spec does not use.

Every edge is an exact `Decimal`, built from a string, never from a float.
The v1 edges are copied unchanged (S405 plan decision 11); v2 adds `OWNER_CURRENCY`, the one home of
the currency every size is worked in (S405 decision 9). Frozen with `world_rules/size_v2.py`; walls still
use `wall_v1.py`, which reads the v1 table. A change is `world_rules_v3.py`, never an edit here
(constitution rule 3). `rules_version.world_rules` is this file's stem. v1 stays, so stored v1 frames resolve.
"""

from __future__ import annotations

from decimal import Decimal

WORLD_RULES_VERSION = "world_rules_v2"

OWNER_CURRENCY = "NOK"  # sizes are compared in this currency; any other price is converted

# Size: a company's share of the priced total (D-021). Fractions, not percent.
SIZE_GREAT_MIN = Decimal("0.15")  # 0.15 or more: great
SIZE_MEDIUM_MIN = Decimal("0.07")  # 0.07 or more: medium
SIZE_SMALL_MIN = Decimal("0.03")  # 0.03 or more: small; below: tiny

# Banks and insurers: equity over total assets, as a fraction.
BANK_GRANITE_MIN = Decimal("0.10")
BANK_BRICK_MIN = Decimal("0.07")
BANK_TIMBER_MIN = Decimal("0.05")  # below: rotted

# Everyone else: net debt over EBITDA, in times.
DEBT_GRANITE_MAX = Decimal(1)
DEBT_BRICK_MAX = Decimal("2.5")
DEBT_TIMBER_MAX = Decimal(4)  # above: rotted

# Interest cover under this drops the wall one tier; never below rotted.
COVER_MIN = Decimal(3)

# Strongest first. Basalt is reached only by net cash; it never drops.
WALL_TIERS: tuple[str, ...] = ("basalt", "granite", "brick", "timber", "rotted")
