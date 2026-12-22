"""Owner earnings of one filed year (S503 plan, decisions 2 and 6). Version 1.

Profit to ordinary holders without discontinued operations, plus depreciation, amortisation and impairment,
minus investment spending, lease payments and decommissioning payments. Pure: a missing line makes the year
unusable. A payment the report proves it did not make is stored as zero ("none printed"), so it is not missing.

Provenance: `owner_earnings_from_facts` in Aladdin's `reuse-parts/backend/app/engine/metrics.py`. That one
took a missing payment for zero.
"""

from __future__ import annotations

from collections.abc import Mapping
from decimal import Context, Decimal

from app.engine.world_rules.tagged_lines_v1 import STAND_IN
from app.engine.world_rules.wall_lines_v1 import Line

_EXACT = Context(prec=100)

_PLUS = ("profit_to_ordinary", "depreciation_and_impairment")
_MINUS = (
    "discontinued_profit",
    "capital_spending",
    "lease_payments",
    "decommissioning_payments",
)


def amount(lines: Mapping[str, Line], name: str, currency: str) -> Decimal | None:
    """A line's value, when it is an amount in this currency."""
    line = lines.get(name)
    if line is None or line.currency != currency or not line.value.is_finite():
        return None
    return line.value


def owner_earnings(lines: Mapping[str, Line], currency: str) -> Decimal | None:
    """None when any of the six lines is unknown or in another currency."""
    wear, stopped = (lines.get(n) for n in ("depreciation_and_impairment", _MINUS[0]))
    if wear and stopped and wear.how == STAND_IN and stopped.value != 0:
        # Stand-in wear may be the cash flow statement's, which covers the stopped operations too:
        # it would be added twice.
        return None
    total = Decimal(0)
    for names, add in ((_PLUS, _EXACT.add), (_MINUS, _EXACT.subtract)):
        for name in names:
            value = amount(lines, name, currency)
            if value is None:
                return None
            total = add(total, value)
    return total
