"""Wall rule v1: a company's wall material and the one line that says why.

Pure: numbers in, a tier and a reason out. No clock, no database, no float.
Unknown stays unknown: a missing input gives "unsurveyed" and names what is
missing, never a default and never a middle tier (constitution rule 2).

Comparisons cross-multiply (value >= edge * total) in a Decimal context that
traps Inexact, so no rounding can move a wall. Reason lines round for display
in a separate context that never raises and is never read by a comparison.
Frozen with `world_rules_v1.py` and `size_v1.py` as one rule version.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from decimal import (
    ROUND_HALF_UP,
    Context,
    DivisionByZero,
    Inexact,
    InvalidOperation,
    Overflow,
)
from decimal import Decimal as D
from fractions import Fraction

from app.engine.instrument_types import INSTRUMENT_TYPES, STOCK
from app.engine.sectors import is_financial_sector
from app.engine.tables import world_rules_v1 as t

# Compare context: exact or it raises. Wide enough for any stored amount.
_COMPARE = Context(
    prec=200,
    traps=[Inexact, InvalidOperation, DivisionByZero, Overflow],
)
# Display context: rounds half up, traps nothing, used only to write reason lines.
_DISPLAY = Context(prec=200, rounding=ROUND_HALF_UP, traps=[])
_MAX_PLACES = 80


@dataclass(frozen=True)
class Figure:
    """One stored amount and its currency. `value` None means not stored."""

    value: D | None = None
    currency: str | None = None


@dataclass(frozen=True)
class WallInputs:
    instrument_type: str | None
    sector: str | None
    net_debt: Figure = field(default_factory=Figure)
    ebitda: Figure = field(default_factory=Figure)
    interest_cover: D | None = None  # times; None means not stored
    no_interest_paid: bool = False
    equity: Figure = field(default_factory=Figure)
    total_assets: Figure = field(default_factory=Figure)


@dataclass(frozen=True)
class WallResult:
    tier: str  # basalt granite brick timber rotted | unsurveyed | not_applicable
    reason: str


def _num(value: D | None) -> D | None:
    """A usable number, or None (missing, NaN or infinite all mean unknown)."""
    if value is None or not value.is_finite():
        return None
    return value


def _at_least(value: D, edge: D, total: D) -> bool:
    """value / total >= edge, by cross-multiplying. total must be above zero."""
    return value >= _COMPARE.multiply(edge, total)


def _at_most(value: D, edge: D, total: D) -> bool:
    """value / total <= edge, by cross-multiplying. total must be above zero."""
    return value <= _COMPARE.multiply(edge, total)


def plain(value: D) -> str:
    """An edge or a rounded figure written without trailing zeros or exponent."""
    return f"{_DISPLAY.plus(value).normalize(_DISPLAY):f}"


def shown_figure(top: D, bottom: D, scale: D, edges: tuple[D, ...]) -> str:
    """top / bottom * scale, rounded for a reason line.

    Two decimals; a figure that would round onto an edge it is not on gets
    more decimals until it differs. Zero is an edge too: a figure that is not
    zero never shows as 0. Display only: no comparison reads this.
    """
    true_value = Fraction(top) * Fraction(scale) / Fraction(bottom)
    on_edge = any(true_value == Fraction(e * scale) for e in edges)
    value = _DISPLAY.divide(_DISPLAY.multiply(top, scale), bottom)
    nonzero = true_value != 0
    shown = value
    for places in range(2, _MAX_PLACES + 1):
        shown = _DISPLAY.quantize(value, D((0, (1,), -places)))
        if nonzero and shown == 0:
            continue
        if on_edge or all(shown != e * scale for e in edges):
            return plain(shown)
    return plain(value) if nonzero and shown == 0 else plain(shown)


def _unsurveyed(reason: str) -> WallResult:
    return WallResult("unsurveyed", reason)


def _same_currency(*figures: Figure) -> bool:
    return len({(f.currency or "").upper() for f in figures}) == 1


def _currency_problem(names: tuple[str, str], a: Figure, b: Figure) -> str | None:
    if not a.currency or not b.currency:
        return f"currency of {names[0]} or {names[1]} not stored"
    if not _same_currency(a, b):
        return f"{names[0]} and {names[1]} are in two currencies"
    return None


def _tier_down(tier: str) -> str:
    index = t.WALL_TIERS.index(tier)
    return t.WALL_TIERS[min(index + 1, len(t.WALL_TIERS) - 1)]


def wall_for(inputs: WallInputs) -> WallResult:
    """The wall for one company. Order: fund, sector, then the sector's ladder."""
    kind = inputs.instrument_type
    if kind is None or kind not in INSTRUMENT_TYPES:
        return _unsurveyed("instrument type not stored")
    if kind != STOCK:
        return WallResult("not_applicable", "fund: no balance sheet of its own")
    if not inputs.sector:
        return _unsurveyed("sector not stored")
    if is_financial_sector(inputs.sector):
        return _bank_wall(inputs)
    return _debt_wall(inputs)


def _bank_wall(inputs: WallInputs) -> WallResult:
    equity, assets = _num(inputs.equity.value), _num(inputs.total_assets.value)
    if equity is None:
        return _unsurveyed("equity not stored")
    if assets is None:
        return _unsurveyed("total assets not stored")
    problem = _currency_problem(
        ("equity", "total assets"), inputs.equity, inputs.total_assets
    )
    if problem:
        return _unsurveyed(problem)
    if assets <= 0:
        return _unsurveyed("total assets are zero or below")
    if equity < 0:
        return WallResult("rotted", "equity is below zero (rotted)")
    edges = (t.BANK_GRANITE_MIN, t.BANK_BRICK_MIN, t.BANK_TIMBER_MIN)
    shown = shown_figure(equity, assets, D(100), edges)
    line = f"equity is {shown}% of assets"
    if _at_least(equity, t.BANK_GRANITE_MIN, assets):
        return WallResult(
            "granite", f"{line} (granite: {plain(t.BANK_GRANITE_MIN * 100)}% or more)"
        )
    if _at_least(equity, t.BANK_BRICK_MIN, assets):
        return WallResult(
            "brick", f"{line} (brick: {plain(t.BANK_BRICK_MIN * 100)}% or more)"
        )
    if _at_least(equity, t.BANK_TIMBER_MIN, assets):
        return WallResult(
            "timber", f"{line} (timber: {plain(t.BANK_TIMBER_MIN * 100)}% or more)"
        )
    return WallResult(
        "rotted", f"{line} (rotted: under {plain(t.BANK_TIMBER_MIN * 100)}%)"
    )


def _debt_wall(inputs: WallInputs) -> WallResult:
    debt, ebitda = _num(inputs.net_debt.value), _num(inputs.ebitda.value)
    if debt is None:
        return _unsurveyed("net debt not stored")
    if debt < 0:
        return WallResult("basalt", "net debt is below zero: cash covers all debt")
    if debt == 0:
        return WallResult("basalt", "net debt is zero: cash covers all debt")
    if ebitda is None:
        return _unsurveyed("EBITDA not stored")
    problem = _currency_problem(("net debt", "EBITDA"), inputs.net_debt, inputs.ebitda)
    if problem:
        return _unsurveyed(problem)
    if ebitda <= 0:
        return WallResult(
            "rotted", "net debt is above zero and EBITDA is zero or below (rotted)"
        )
    edges = (t.DEBT_GRANITE_MAX, t.DEBT_BRICK_MAX, t.DEBT_TIMBER_MAX)
    line = f"net debt is {shown_figure(debt, ebitda, D(1), edges)}x EBITDA"
    if _at_most(debt, t.DEBT_GRANITE_MAX, ebitda):
        tier, line = "granite", f"{line} (granite: up to {plain(t.DEBT_GRANITE_MAX)}x)"
    elif _at_most(debt, t.DEBT_BRICK_MAX, ebitda):
        tier, line = "brick", f"{line} (brick: up to {plain(t.DEBT_BRICK_MAX)}x)"
    elif _at_most(debt, t.DEBT_TIMBER_MAX, ebitda):
        tier, line = "timber", f"{line} (timber: up to {plain(t.DEBT_TIMBER_MAX)}x)"
    else:
        tier, line = "rotted", f"{line} (rotted: above {plain(t.DEBT_TIMBER_MAX)}x)"
    return _with_cover(tier, line, inputs)


def _with_cover(tier: str, line: str, inputs: WallInputs) -> WallResult:
    cover = _num(inputs.interest_cover)
    if inputs.no_interest_paid:
        return WallResult(tier, f"{line}; no interest paid, so no drop for cover")
    if cover is None:
        return WallResult(
            tier, f"{line}; interest cover not stored, so no drop for cover"
        )
    edge = plain(t.COVER_MIN)
    if cover >= t.COVER_MIN:
        return WallResult(
            tier, f"{line}; interest cover is {_cover_text(cover)}x ({edge}x or more)"
        )
    if tier == "rotted":
        return WallResult(
            tier,
            f"{line}; interest cover is {_cover_text(cover)}x, under {edge}x, and rotted is the lowest",
        )
    lower = _tier_down(tier)
    return WallResult(
        lower,
        f"{line}; interest cover is {_cover_text(cover)}x, under {edge}x, so one tier down ({lower})",
    )


def _cover_text(cover: D) -> str:
    return shown_figure(cover, D(1), D(1), (t.COVER_MIN,))
