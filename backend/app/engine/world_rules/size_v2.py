"""Size rule v2: how big each company's tower is, as an exact share, in the owner currency.

Pure: stored numbers in, a size and a reason per company out. No clock, no database, no float. Money and
shares are exact (`Decimal` in, `Fraction` out). Unknown stays unknown: a company with any unpriced position
is unknown with a reason, never tiny (rule 2).

The five steps run in this order (spec S401 rev 3, "Wall and size rules"):
1 priced; 2 when two or more price currencies appear among the priced positions, a price not in the
owner currency is converted by the rate passed in (none: unpriced, "no exchange rate for X"); with one
price currency, shares are ratios, so the prices are used as they are and no rate is needed; 3 the price's own currency, before step 2, is the statement's; 4 at least half
the companies priced (a company with no usable rate counts as unpriced) and a priced total above zero;
5 share of the NOK total. The rate is picked outside (`facts/market/fx_pick.py`), so this file has no clock.
Dropping a company that cannot be converted shrinks the priced total for the rest: their shares are of
what is priced (the existing priced-total rule), so they can read larger than with a full town.
v1 (`size_v1.py`) is untouched, so stored v1 frames still resolve by v1.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal
from fractions import Fraction

from app.engine.tables import world_rules_v2 as t
from app.engine.world_rules.wall_v1 import plain, shown_figure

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


def _rate_ok(rate: Decimal | None) -> Decimal | None:
    rate = _finite(rate)
    return rate if rate is not None and rate > 0 else None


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
    """(value in the price's own currency, why unpriced, stale)."""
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


def _step2(
    value: Fraction, currency: str, rates: dict[str, Decimal]
) -> tuple[Fraction | None, str | None]:
    """The value in the owner currency, or why not. `rates` maps a currency to NOK per one unit."""
    code = currency.upper()
    if code == t.OWNER_CURRENCY:
        return value, None
    rate = _rate_ok(rates.get(code))
    if rate is None:
        return None, f"no exchange rate for {code}"
    return value * Fraction(rate), None


def _step3(company: CompanyInput, pos: PositionInput) -> str | None:
    """Why a position is unpriced after the statement check, or None. Uses the price's own currency."""
    if company.is_fund:
        return None
    if not company.statement_currency:
        return "no statement stored"
    if (pos.price_currency or "").upper() != company.statement_currency.upper():
        return f"price is in {pos.price_currency}, statement in {company.statement_currency}"
    return None


def size_companies(
    companies: list[CompanyInput],
    max_age_days: int,
    rates: dict[str, Decimal] | None = None,
) -> SizingResult:
    """Size every company. `max_age_days` is S501's limit; `rates` is NOK per one unit, already picked."""
    rates = {k.upper(): v for k, v in (rates or {}).items()}
    unknown_reason: dict[str, str] = {}
    stale_ids: set[str] = set()
    values: dict[str, Fraction] = {}
    # Shares are ratios: one price currency among the priced positions needs no rate (S405 clarification 6).
    # Only positions that pass step 3 count: one that is rejected later cannot turn conversion on for the rest.
    currencies = {
        (pos.price_currency or "").upper()
        for company in companies
        for pos in company.positions
        if _step1(pos, max_age_days)[0] is not None and _step3(company, pos) is None
    }
    convert = len(currencies) >= 2

    for company in companies:
        total = Fraction(0)
        why: str | None = "no position held" if not company.positions else None
        for pos in company.positions:
            value, why_not, stale = _step1(pos, max_age_days)  # step 1
            if value is not None and convert:
                value, why_not = _step2(
                    value, pos.price_currency or "", rates
                )  # step 2
            if value is not None:
                why_not = _step3(company, pos)  # step 3
            if why_not is not None or value is None:
                if why is None:  # the first reason is the one shown
                    why = why_not
                    if stale:
                        stale_ids.add(company.company_id)
            else:
                total += value
        if why is not None:
            unknown_reason[company.company_id] = why
        else:
            values[company.company_id] = total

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
