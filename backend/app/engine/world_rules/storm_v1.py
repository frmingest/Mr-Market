"""Storm rule v1: a price after a fall (S111-AC5).

Pure: two numbers in, one number out. No clock, no database, no float. Unknown stays unknown: no price, or a price
that is not a finite number above zero, gives None, never 0 (constitution rule 2). The falls and steps live in
`tables/storm_v1.py`. Frozen with that table as one rule version.
"""

from __future__ import annotations

from decimal import ROUND_HALF_EVEN, Context, Decimal, localcontext

from app.engine.tables import storm_v1 as t

_DIGITS = 100  # more than any stored price holds: only the last step rounds


def storm_price(price: Decimal | None, fall: Decimal) -> Decimal | None:
    """`price` times one less `fall`, rounded half to even; the places go by today's price."""
    if price is None or not price.is_finite() or price <= 0:
        return None
    step = t.SMALL_STEP if price < t.SMALL_PRICE_UNDER else t.STEP
    with localcontext(Context(prec=_DIGITS)):
        return (price * (1 - fall)).quantize(step, rounding=ROUND_HALF_EVEN)
