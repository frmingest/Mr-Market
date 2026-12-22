"""How many shares a filed year's figures are divided by (S503 plan, decision 7). Version 1.

The filed count at year end; else profit over basic earnings per share, when that figure is printed
precisely enough. Later splits multiply it. Pure; no count is better than a wrong one.

Splits. A filed count is the count on the year's last day, so every later split applies. Earnings per share
already include the splits made before the report came out, so a count worked out from them takes only the
splits after that day.

Provenance: `certificate_holder_share` in Aladdin's `reuse-parts/backend/app/engine/metrics.py`. Added here:
the count is brought to the day of publication first, or a split between the two days would make an ordinary
bank look like a savings bank; coarse earnings per share show no part; and a part under 5% is no longer taken
for an ordinary bank.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date
from decimal import Context, Decimal
from typing import Protocol

from app.engine.tables import worth_v1 as t
from app.engine.world_rules.owner_earnings_v1 import amount
from app.engine.world_rules.wall_lines_v1 import Line

_CONTEXT = Context(prec=50)


class PrintedLine(Line, Protocol):
    @property
    def decimals(self) -> int | None: ...  # None: exact, or not stated


@dataclass(frozen=True)
class Split:
    day: date  # the first day the shares trade split
    ratio: Decimal  # new shares for each old one


@dataclass(frozen=True)
class ShareCount:
    count: Decimal  # on the run day
    split_factor: Decimal  # what the splits multiplied it by
    # A filed count brought to the day the report came out. None: worked out from earnings per share.
    when_published: Decimal | None


def split_factor(splits: Sequence[Split], after: date, until: date) -> Decimal:
    factor = Decimal(1)
    for split in splits:
        if not split.ratio.is_finite() or split.ratio <= 0:
            raise ValueError("a split needs a ratio above zero")
        if after < split.day <= until:
            factor = _CONTEXT.multiply(factor, split.ratio)
    return factor


def _precise_enough(per_share: PrintedLine) -> bool:
    """Half a unit of the last printed digit is at most 1% of the figure."""
    places = per_share.decimals
    if places is None:
        # Not stated, or called exact: the digits themselves say how far it was printed.
        exponent = per_share.value.normalize(_CONTEXT).as_tuple().exponent
        places = -exponent if isinstance(exponent, int) else 0
    half = Decimal(5).scaleb(-places - 1, _CONTEXT)
    return half <= _CONTEXT.multiply(t.SHARE_COUNT_SLACK, per_share.value.copy_abs())


def _positive(line: Line | None) -> Decimal | None:
    if line is None or not line.value.is_finite() or line.value <= 0:
        return None
    return line.value


def share_count(
    lines: Mapping[str, PrintedLine],
    currency: str,
    *,
    year_end: date,
    published_on: date,
    splits: Sequence[Split],
    run_day: date,
) -> ShareCount | None:
    if "shares" in lines:
        filed = _positive(lines["shares"])
        if filed is None:
            return None
        factor = split_factor(splits, year_end, run_day)
        published = split_factor(splits, year_end, published_on)
        return ShareCount(
            _CONTEXT.multiply(filed, factor),
            factor,
            _CONTEXT.multiply(filed, published),
        )
    profit = amount(lines, "profit_to_ordinary", currency)
    per_share = lines.get("basic_eps")
    if profit is None or per_share is None or per_share.currency != currency:
        return None
    if _positive(per_share) is None or profit <= 0 or not _precise_enough(per_share):
        return None
    factor = split_factor(splits, published_on, run_day)
    count = _CONTEXT.divide(profit, per_share.value)
    return ShareCount(_CONTEXT.multiply(count, factor), factor, None)


def holders_part(
    lines: Mapping[str, PrintedLine], currency: str, shares: ShareCount
) -> Decimal | None:
    """The part of a bank's profit and equity that belongs to the shares counted: 1 for an ordinary bank,
    less for a savings bank's certificates. None when the report does not show it.

    A count worked out from profit over earnings per share is already the whole bank's.
    """
    if shares.when_published is None:
        return Decimal(1)
    profit = amount(lines, "profit_to_ordinary", currency)
    per_share = lines.get("basic_eps")
    if profit is None or profit <= 0 or per_share is None:
        return None
    if per_share.currency != currency or _positive(per_share) is None:
        return None
    if not _precise_enough(per_share):
        return None
    earned = _CONTEXT.multiply(shares.when_published, per_share.value)
    part = _CONTEXT.divide(earned, profit)
    return Decimal(1) if part > t.HOLDERS_PART_MAX else part
