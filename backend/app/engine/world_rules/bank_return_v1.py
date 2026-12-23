"""A bank's or insurer's return on equity for one year (S503 plan, decision 13).

Profit over the mean of opening and closing equity: closing equity alone understates a bank that grows.
Without the year before, closing equity alone. Pure; unknown stays unknown.

Provenance: `_return_on_equity` and `_averaged` in Aladdin's `reuse-parts/backend/app/engine/metrics.py`.
Stricter here: an opening equity of zero or below gives no return.
"""

from __future__ import annotations

from decimal import Context, Decimal

_CONTEXT = Context(prec=50)


def yearly_return(
    profit: Decimal | None, *, closing: Decimal | None, opening: Decimal | None
) -> Decimal | None:
    """0.12 for 12%. None when profit or closing equity is unknown, or an equity is zero or below."""
    if profit is None or closing is None:
        return None
    if not (profit.is_finite() and closing.is_finite()) or closing <= 0:
        return None
    if opening is None:
        return _CONTEXT.divide(profit, closing)
    if not opening.is_finite() or opening <= 0:
        return None
    mean = _CONTEXT.divide(_CONTEXT.add(opening, closing), Decimal(2))
    return _CONTEXT.divide(profit, mean)
