"""The pure build: stored inputs in, one `WorldStateV1` out (S401, plan decision 4).

No clock, no database, no network. Prices age to `inputs.judged_on`, never to now.
Wall and size come from the frozen rule files; this module only turns their answers
into sourced facts. Mood is S501's frozen rule (`mood_v1`), judged on `inputs.judged_on`;
the price-age limit is that rule's table's.
"""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from app.engine.instrument_types import INSTRUMENT_TYPES, STOCK
from app.engine.tables import mood_v1 as mood_table
from app.engine.tables import world_rules_v2
from app.engine.tables.worth_reasons_v1 import TOO_FAR
from app.engine.world_rules.compare_worth_v1 import Compared, Rate, compare_worth
from app.engine.world_rules.mood_v1 import MoodInputs, PriceInput, RangeInput, mood_for
from app.engine.world_rules.size_v2 import (
    CompanyInput,
    PositionInput,
    SizeResult,
    SizingResult,
    size_companies,
)
from app.engine.world_rules.wall_lines_v1 import too_old
from app.engine.world_rules.wall_v1 import Figure, WallInputs, WallResult, wall_for
from app.facts.market.fx_pick import pick_dated_rate, pick_rate
from app.schemas.world_v1 import (
    Fact,
    MoneyFact,
    MoodFact,
    RangeFact,
    RulesVersion,
    Tower,
    WorldStateV1,
)
from app.world.inputs import WorldInputs
from app.world.places_v1 import build_places
from app.world.sample_town import CompanyIn, MoneyIn, StatementIn

FUTURE_PRICE = "price date is after the as-of day"
NO_REPORT = "no yearly report read yet"
# Words for `wall_v1`'s sector when only the report tells the class (S407 plan, decision 9). Never shown.
BANK_OR_INSURER, OTHER_COMPANY = "Financials", "Other company"
EMPTY_NOTE = "No holdings are stored yet, so there are no towers."
WORLD_RULES = world_rules_v2.__name__.rsplit(".", maxsplit=1)[-1]


def _text(value: Decimal) -> str:
    return format(value, "f")


def _figure(money: MoneyIn | None) -> Figure:
    return Figure() if money is None else Figure(money.value, money.currency)


def _is_fund(company: CompanyIn) -> bool:
    kind = company.instrument_type
    return kind in INSTRUMENT_TYPES and kind != STOCK


def _sector(company: CompanyIn, statement: StatementIn) -> str | None:
    """The stored sector, else what the report's balance sheet shows. None: neither tells."""
    if company.sector or statement.bank_or_insurer is None:
        return company.sector
    return BANK_OR_INSURER if statement.bank_or_insurer else OTHER_COMPANY


def _wall_inputs(company: CompanyIn, s: StatementIn) -> WallInputs:
    """A stored type and sector win. A yearly report shows that an unknown type is a company."""
    return WallInputs(
        instrument_type=company.instrument_type or STOCK,
        sector=_sector(company, s),
        net_debt=_figure(s.net_debt),
        ebitda=_figure(s.ebitda),
        interest_cover=s.interest_cover,
        no_interest_paid=s.no_interest_paid,
        equity=_figure(s.equity),
        total_assets=_figure(s.total_assets),
    )


def _wall(company: CompanyIn, judged_on: date) -> WallResult:
    """`wall_v1`'s answer, once there is a report young enough to judge. A fund never needs one."""
    statement = company.statement
    if _is_fund(company):
        return wall_for(WallInputs(company.instrument_type, company.sector))
    if statement is None:
        return WallResult("unsurveyed", NO_REPORT)
    if too_old(statement.as_of, judged_on):
        reason = f"last yearly report is for {statement.as_of}, too old"
        return WallResult("unsurveyed", reason)
    return wall_for(_wall_inputs(company, statement))


def _price_after(company: CompanyIn, judged_on: date) -> bool:
    date_ = company.position.price_date
    return date_ is not None and date_ > judged_on


def _size_input(company: CompanyIn, judged_on: date) -> CompanyInput:
    """The price age is the only number made outside the rules: a plain date difference.

    A price dated after the judged day is not fresh: it goes to the rule as unpriced.
    """
    pos = company.position
    if _price_after(company, judged_on):
        pos = pos.model_copy(update={"price": None, "price_date": None})
    age = None if pos.price_date is None else (judged_on - pos.price_date).days
    return CompanyInput(
        company_id=company.id,
        is_fund=_is_fund(company),
        positions=(PositionInput(pos.quantity, pos.price, pos.currency, age),),
    )


def _wall_fact(company: CompanyIn, result: WallResult, source: str) -> Fact:
    if result.tier in ("unsurveyed", "not_applicable"):
        return Fact(value=result.tier, reason=result.reason)
    statement = company.statement
    return Fact(
        value=result.tier,
        reason=result.reason,
        source=f"{source}: statement",
        as_of=statement.as_of if statement else None,
    )


def _size_fact(
    company: CompanyIn, result: SizeResult, source: str, future: bool
) -> Fact:
    if future:
        return Fact(value="unknown", reason=FUTURE_PRICE)
    if result.size == "unknown":
        return Fact(value="unknown", reason=result.reason)
    return Fact(
        value=result.size,
        reason=result.reason,
        source=f"{source}: price and quantity",
        as_of=company.position.price_date,
    )


def _stale(company: CompanyIn, judged_on: date, max_age_days: int) -> bool:
    """A stored price date more than `max_age_days` before the judged day."""
    date_ = company.position.price_date
    return date_ is not None and (judged_on - date_).days > max_age_days


def _price_fact(
    company: CompanyIn, source: str, future: bool, stale_reason: str | None
) -> MoneyFact:
    pos = company.position
    if future:
        return MoneyFact(amount=None, reason=FUTURE_PRICE)
    if stale_reason is not None and pos.price is not None:
        return MoneyFact(amount=None, reason=stale_reason)
    if pos.price is None:
        return MoneyFact(amount=None, reason="no price stored")
    if pos.price_date is None:
        return MoneyFact(amount=None, reason="price date not stored")
    return MoneyFact(
        amount=_text(pos.price),
        currency=pos.currency,
        source=f"{source}: price",
        as_of=pos.price_date,
    )


def _compared(company: CompanyIn, inputs: WorldInputs) -> Compared | None:
    """The range beside the newest stored price, whatever its age. None: no range is stored."""
    worth, pos = company.worth_range, company.position
    if worth is None:
        return None

    def rate_for(code: str) -> Rate | None:
        owner = world_rules_v2.OWNER_CURRENCY
        if code == owner:
            return Rate(Decimal(1), None)
        found = pick_dated_rate(inputs.fx_rates, (code, owner), inputs.judged_on)
        return None if found is None else Rate(found.rate, found.as_of)

    return compare_worth(
        (worth.low, worth.middle, worth.high),
        worth.currency,
        None if _price_after(company, inputs.judged_on) else pos.price,
        pos.currency,
        owner_currency=world_rules_v2.OWNER_CURRENCY,
        rate_for=rate_for,
    )


def _range_fact(
    company: CompanyIn, compared: Compared | None, source: str
) -> RangeFact:
    worth = company.worth_range
    if worth is None or compared is None or compared.withheld:
        reason = company.no_worth_reason or "no worth range stored"
        if worth is not None:
            reason = TOO_FAR
        return RangeFact(low=None, middle=None, high=None, reason=reason)
    rule = f", {worth.rule_version}" if worth.rule_version else ""
    return RangeFact(
        low=_text(worth.low),
        middle=_text(worth.middle),
        high=_text(worth.high),
        currency=worth.currency,
        source=f"{source}: worth range{rule}",
        as_of=worth.as_of,
    )


def _mood_fact(
    company: CompanyIn, compared: Compared | None, source: str, judged_on: date
) -> MoodFact:
    """S501's rule on the range and price as compared. Masked and Asleep are fog with the rule's reason."""
    worth, pos = company.worth_range, company.position
    rng = None
    price = PriceInput(pos.price, pos.currency, pos.price_date)
    if worth is not None and compared is not None:
        c = compared
        rng = RangeInput(
            c.low, c.middle, c.high, c.worth_currency, worth.as_of, c.withheld
        )
        if _price_after(company, judged_on):
            # Never compared, so its currency is no reason: the mood rule is to name its date.
            price = PriceInput(pos.price, c.worth_currency, pos.price_date)
        elif c.price is not None:
            price = PriceInput(c.price, c.price_currency, pos.price_date)
    result = mood_for(MoodInputs(rng, price), judged_on)
    fact: dict[str, object]
    if result.reason is not None:  # Masked and Asleep only
        fact = {"value": result.mood, "reason": result.reason}
    else:
        rate_date = compared.rate_date if compared else None
        dates = [d for d in (result.as_of, rate_date) if d is not None]
        fact = {
            "value": result.mood,
            "source": f"{source}: worth range"
            + (", price and exchange rate" if rate_date else " and price"),
            "as_of": min(dates),  # the oldest of what it was judged on
        }
    return MoodFact.model_validate(fact)  # refuses a value outside the six


def _tower(
    company: CompanyIn,
    sizes: SizingResult,
    inputs: WorldInputs,
    max_age_days: int,
) -> Tower:
    source, judged_on = inputs.source, inputs.judged_on
    compared = _compared(company, inputs)
    future = _price_after(company, judged_on)
    stale_reason = (
        f"price is older than {max_age_days} days"
        if _stale(company, judged_on, max_age_days)
        else None
    )
    return Tower(
        id=company.id,
        name=company.name,
        size=_size_fact(company, sizes.sizes[company.id], source, future),
        wall=_wall_fact(company, _wall(company, judged_on), source),
        mood=_mood_fact(company, compared, source, judged_on),
        worth_range=_range_fact(company, compared, source),
        price=_price_fact(company, source, future, stale_reason),
    )


def _note(towers: list[Tower]) -> str:
    """Built from the towers' own size facts, so it cannot say more than they do."""
    count = len(towers)
    reasons: dict[str, int] = {}
    for tower in towers:
        if tower.size.value == "unknown":
            reason = tower.size.reason or "no reason stored"
            reasons[reason] = reasons.get(reason, 0) + 1
    unknown = sum(reasons.values())
    if unknown == 0:
        if count == 1:
            return "The company has a size."
        return f"All {count} companies have a size."
    noun = "company" if count == 1 else "companies"
    verb = "has" if unknown == 1 else "have"
    line = f"{unknown} of {count} {noun} {verb} no size yet"
    if len(reasons) == 1:
        return f"{line}: {next(iter(reasons))}."
    parts = ", ".join(f"{reason} ({n})" for reason, n in reasons.items())
    return f"{line}: {parts}."


def _newest(towers: list[Tower]) -> date | None:
    dates = [
        fact.as_of
        for tower in towers
        for fact in (tower.size, tower.wall, tower.mood, tower.worth_range, tower.price)
        if fact.as_of is not None
    ]
    return max(dates) if dates else None


def _rates(inputs: WorldInputs, companies: tuple[CompanyIn, ...]) -> dict[str, Decimal]:
    """NOK per one unit, for each price currency held: the newest rate dated today or earlier, at most 5 days old."""
    out: dict[str, Decimal] = {}
    for code in {c.position.currency.upper() for c in companies}:
        if code == world_rules_v2.OWNER_CURRENCY:
            continue
        rate = pick_rate(
            inputs.fx_rates, (code, world_rules_v2.OWNER_CURRENCY), inputs.judged_on
        )
        if rate is not None:
            out[code] = rate
    return out


def build_world(
    inputs: WorldInputs, *, max_age_days: int = mood_table.PRICE_AGE_LIMIT_DAYS
) -> WorldStateV1:
    """Assemble places, towers and the note. `max_age_days` is S501's price-age limit."""
    companies = inputs.companies
    sizes = size_companies(
        [_size_input(c, inputs.judged_on) for c in companies],
        max_age_days,
        _rates(inputs, companies),
    )
    towers = [_tower(c, sizes, inputs, max_age_days) for c in companies]
    return WorldStateV1(
        rules_version=RulesVersion(
            world_rules=WORLD_RULES, mood=mood_table.MOOD_RULES_VERSION
        ),
        as_of=_newest(towers),
        mode=inputs.mode,
        places=build_places(inputs.places_later),
        towers=towers,
        note=_note(towers) if companies else EMPTY_NOTE,
    )
