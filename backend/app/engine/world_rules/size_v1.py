"""Size rule v1: how big each company's tower is, as an exact share.

Pure: stored numbers in, a size and a reason per company out. No clock, no
database, no float. Money and shares are exact (`Decimal` in, `Fraction`
out), so no rounding can move a tower. Unknown stays unknown: a company with
any unpriced position is unknown with a reason, never tiny (rule 2).

The five steps run in this order (spec S401, "Wall and size rules"):
1 priced; 2 two price currencies; 3 price in the statement's currency;
4 at least half the companies priced and a priced total above zero; 5 share.
Frozen with `world_rules_v1.py` and `wall_v1.py` as one rule version.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal
from fractions import Fraction

from app.engine.tables import world_rules_v1 as t
from app.engine.world_rules.wall_v1 import plain, shown_figure

FX_REASON = "exchange rates come later"
TOO_FEW_REASON = "too few prices"
ZERO_TOTAL_REASON = "the priced total is zero"


@dataclass(frozen=True)
class PositionInput:
    quantity: Decimal | None
    price: Decimal | None
    price_currency: str | None
    price_age_days: int | None  # None: the price date is not stored


@dataclass(frozen=True)
class CompanyInput:
    company_id: str
    is_fund: bool
    statement_currency: str | None  # None: no statement stored
    positions: tuple[PositionInput, ...] = field(default_factory=tuple)


@dataclass(frozen=True)
class SizeResult:
    size: str  # great medium small tiny | unknown
    reason: str
    share: Fraction | None  # exact; None unless sized


@dataclass(frozen=True)
class SizingResult:
    sizes: dict[str, SizeResult]
    unpriced: int  # companies with any unpriced position
    stale: int  # of those, companies held back by a stale price
    note: str | None


def _finite(value: Decimal | None) -> Decimal | None:
    if value is None or not value.is_finite():
        return None
    return value


def size_class(share: Fraction) -> tuple[str, str]:
    """(size, reason) for one share, a fraction of the priced total from 0 to 1.

    Refuses a share above 1 or below 0: that is a percent, not a fraction.
    """
    if share < 0 or share > 1:
        raise ValueError("share must be a fraction between 0 and 1, not a percent")
    edges = (t.SIZE_GREAT_MIN, t.SIZE_MEDIUM_MIN, t.SIZE_SMALL_MIN)
    shown = shown_figure(
        Decimal(share.numerator), Decimal(share.denominator), Decimal(100), edges
    )
    line = f"share of the priced total is {shown}%"
    if share >= Fraction(t.SIZE_GREAT_MIN):
        return "great", f"{line} (great: {plain(t.SIZE_GREAT_MIN * 100)}% or more)"
    if share >= Fraction(t.SIZE_MEDIUM_MIN):
        return "medium", f"{line} (medium: {plain(t.SIZE_MEDIUM_MIN * 100)}% or more)"
    if share >= Fraction(t.SIZE_SMALL_MIN):
        return "small", f"{line} (small: {plain(t.SIZE_SMALL_MIN * 100)}% or more)"
    return "tiny", f"{line} (tiny: under {plain(t.SIZE_SMALL_MIN * 100)}%)"


def _step1(
    pos: PositionInput, max_age_days: int
) -> tuple[Fraction | None, str | None, bool]:
    """(value, why unpriced, stale). Price and quantity above zero, price fresh."""
    price, qty = _finite(pos.price), _finite(pos.quantity)
    if price is None:
        return None, "no price stored", False
    if qty is None:
        return None, "quantity not stored", False
    if price <= 0:
        return None, "price is zero or below", False
    if qty <= 0:
        return None, "quantity is zero or below", False
    if not pos.price_currency:
        return None, "price currency not stored", False
    if pos.price_age_days is None:
        return None, "price date not stored", False
    if pos.price_age_days > max_age_days:
        return None, f"price is older than {max_age_days} days", True
    return Fraction(price) * Fraction(qty), None, False


def _step3(company: CompanyInput, pos: PositionInput) -> str | None:
    """Why a priced position is unpriced after the statement check, or None."""
    if company.is_fund:
        return None
    if not company.statement_currency:
        return "no statement stored"
    if (pos.price_currency or "").upper() != company.statement_currency.upper():
        return f"price is in {pos.price_currency}, statement in {company.statement_currency}"
    return None


def size_companies(companies: list[CompanyInput], max_age_days: int) -> SizingResult:
    """Size every company. `max_age_days` is S501's price-age limit, passed in."""
    unknown_reason: dict[str, str] = {}
    stale_ids: set[str] = set()
    values: dict[str, Fraction] = {}
    step1_ok: dict[str, list[tuple[PositionInput, Fraction]]] = {}

    for company in companies:  # step 1
        priced: list[tuple[PositionInput, Fraction]] = []
        why: str | None = "no position held" if not company.positions else None
        for pos in company.positions:
            value, why_not, stale = _step1(pos, max_age_days)
            if value is None:
                if why is None:  # the first reason is the one shown
                    why = why_not
                    if stale:
                        stale_ids.add(company.company_id)
            else:
                priced.append((pos, value))
        if why is not None:
            unknown_reason[company.company_id] = why
        step1_ok[company.company_id] = priced

    currencies = {
        (pos.price_currency or "").upper()
        for c in companies
        for pos, _ in step1_ok[c.company_id]
    }
    if len(currencies) > 1:  # step 2, before the statement check
        return _finish(companies, unknown_reason, stale_ids, {}, FX_REASON)

    for company in companies:  # step 3
        if company.company_id in unknown_reason:
            continue
        for pos, _ in step1_ok[company.company_id]:
            why = _step3(company, pos)
            if why is not None:
                unknown_reason[company.company_id] = why
                break
        else:
            values[company.company_id] = sum(
                (v for _, v in step1_ok[company.company_id]), Fraction(0)
            )

    total = sum(values.values(), Fraction(0))  # step 4
    if len(values) * 2 < len(companies) or not values:
        return _finish(companies, unknown_reason, stale_ids, {}, TOO_FEW_REASON)
    if total <= 0:
        return _finish(companies, unknown_reason, stale_ids, {}, ZERO_TOTAL_REASON)
    return _finish(
        companies,
        unknown_reason,
        stale_ids,
        {k: v / total for k, v in values.items()},
        "",
    )


def _finish(
    companies: list[CompanyInput],
    unknown_reason: dict[str, str],
    stale_ids: set[str],
    shares: dict[str, Fraction],
    blanket: str,
) -> SizingResult:
    sizes: dict[str, SizeResult] = {}
    for company in companies:
        cid = company.company_id
        if cid in unknown_reason:
            sizes[cid] = SizeResult("unknown", unknown_reason[cid], None)
        elif cid in shares:
            size, reason = size_class(shares[cid])
            sizes[cid] = SizeResult(size, reason, shares[cid])
        else:
            sizes[cid] = SizeResult("unknown", blanket, None)
    unpriced = len(unknown_reason)
    stale = len(stale_ids & set(unknown_reason))
    return SizingResult(sizes, unpriced, stale, _note(unpriced, stale, len(companies)))


def _note(unpriced: int, stale: int, total: int) -> str | None:
    if unpriced == 0:
        return None
    noun = "company" if total == 1 else "companies"
    verb = "has" if unpriced == 1 else "have"
    line = f"{unpriced} of {total} {noun} {verb} no usable price"
    if stale:
        line += f", {stale} because the price is stale"
    return line
