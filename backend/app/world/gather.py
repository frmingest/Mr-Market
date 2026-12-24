"""Read stored facts into the build's own input type (S401-T4, plan "Logic and files").

`gather_inputs` only selects. It has no clock (the day is an argument), makes no outside call and turns a
NULL into "unknown" (None), never 0. A company shows up only if the newest snapshot of some account holds it.
Quantities across accounts add exactly (Decimal). The statement's as-of is its oldest line's; its currency
is the lines' own when they all agree, else the company's (each money line keeps its own currency).
`no_interest_paid` is True only when its stored value is exactly 1. Absent, NULL or any other value means
"not asserted" and gives False, the non-flattering default (StatementIn has no unknown state for it).
It runs a fixed handful of queries (held, companies, prices, statements, ranges, rates), never one per company (S401-AC5).
Every "latest" pick is deterministic: the tables refuse a duplicate (company, date) and the order has a stable tie-break.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta
from decimal import Context, Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.facts.market.fx_pick import MAX_AGE_DAYS, FxRate
from app.models.prices import FxRate as FxRateRow
from app.models.world_facts import (
    Company,
    FinancialFact,
    Position,
    PositionSnapshot,
    PricePoint,
    WorthRange,
)
from app.world.inputs import WorldInputs
from app.world.sample_town import (
    CompanyIn,
    MoneyIn,
    PositionIn,
    StatementIn,
    WorthRangeIn,
)

SOURCE = "stored facts"
_MONEY_KINDS = ("net_debt", "ebitda", "equity", "total_assets")


_PLAIN_CONTEXT = Context(
    prec=40
)  # not the ambient context: a low ambient precision must not round


def _plain(value: Decimal) -> Any:
    """The input models take amounts as strings (typed Decimal; their validator parses). Drop the column's trailing zeros (9.3500000000 -> 9.35)."""
    return format(value.normalize(_PLAIN_CONTEXT), "f")


def held_quantities(session: Session) -> dict[object, Decimal]:
    """Company id to quantity, from the newest snapshot of each account."""
    snaps = session.scalars(
        select(PositionSnapshot).order_by(
            PositionSnapshot.taken_at.desc(), PositionSnapshot.id
        )
    ).all()
    newest: dict[object, object] = {}
    for snap in snaps:
        newest.setdefault(snap.account_id, snap.id)
    totals: dict[object, Decimal] = defaultdict(Decimal)
    if newest:
        for pos in session.scalars(
            select(Position).where(Position.snapshot_id.in_(list(newest.values())))
        ):
            totals[pos.company_id] = _PLAIN_CONTEXT.add(
                totals[pos.company_id], pos.quantity
            )
    return dict(totals)


def _newest_by_company(
    session: Session, model: Any, ids: list[object]
) -> dict[object, list[Any]]:
    """Every row of `model` for these companies, newest first, in one query (never one per company)."""
    rows: dict[object, list[Any]] = defaultdict(list)
    if not ids:
        return rows
    for row in session.scalars(
        select(model)
        .where(model.company_id.in_(ids))
        .order_by(model.company_id, model.as_of.desc(), model.id)
    ):
        rows[row.company_id].append(row)
    return rows


def _statement(company: Company, facts: list[FinancialFact]) -> StatementIn | None:
    newest: dict[str, FinancialFact] = {}
    for fact in facts:  # newest first
        newest.setdefault(fact.kind, fact)
    if not newest:
        return None
    currencies = {f.currency for f in newest.values() if f.currency is not None}
    currency = currencies.pop() if len(currencies) == 1 else company.currency

    def money(kind: str) -> MoneyIn | None:
        f = newest.get(kind)
        if f is None or f.value is None or f.currency is None:
            return None
        return MoneyIn(value=_plain(f.value), currency=f.currency)

    cover = newest.get("interest_cover")
    no_interest = newest.get("no_interest_paid")
    bank = newest.get("bank_or_insurer")
    return StatementIn(
        as_of=min(f.as_of for f in newest.values()),
        currency=currency,
        net_debt=money("net_debt"),
        ebitda=money("ebitda"),
        interest_cover=_plain(cover.value)
        if cover and cover.value is not None
        else None,
        # only a stored 1 asserts it; absent, NULL or any other value is "not asserted" (False)
        no_interest_paid=no_interest is not None and no_interest.value == 1,
        equity=money("equity"),
        total_assets=money("total_assets"),
        # 1 or 0; absent, NULL or any other value is unclear
        bank_or_insurer=bank.value == 1
        if bank and bank.value in (Decimal(0), Decimal(1))
        else None,
    )


def _worth(rows: list[WorthRange]) -> WorthRangeIn | None:
    if not rows:
        return None
    w = rows[0]  # newest first: a newer reason ends an older range (S503-AC8)
    if w.low is None or w.middle is None or w.high is None or w.currency is None:
        return None  # its reason goes along by itself: `_no_worth_reason`
    return WorthRangeIn(
        low=_plain(w.low),
        middle=_plain(w.middle),
        high=_plain(w.high),
        currency=w.currency,
        as_of=w.as_of,
        rule_version=w.rule_version,
    )


def _no_worth_reason(rows: list[WorthRange]) -> str | None:
    return rows[0].reason if rows else None


def _rates(session: Session, today: date) -> tuple[FxRate, ...]:
    """Stored rates dated on or before `today`, no older than the pick limit: one query."""
    rows = session.scalars(
        select(FxRateRow)
        .where(
            FxRateRow.as_of <= today,
            FxRateRow.as_of >= today - timedelta(days=MAX_AGE_DAYS),
        )
        .order_by(FxRateRow.base, FxRateRow.quote, FxRateRow.as_of.desc())
    )
    return tuple(FxRate(r.as_of, r.base, r.quote, r.rate) for r in rows)


def gather_inputs(session: Session, today: date) -> WorldInputs:
    """Stored rows in, the same `WorldInputs` the sample reader gives. Selects only."""
    held = held_quantities(session)
    companies: list[CompanyIn] = []
    ids = list(held)
    prices = _newest_by_company(session, PricePoint, ids)
    facts = _newest_by_company(session, FinancialFact, ids)
    worths = _newest_by_company(session, WorthRange, ids)
    for company in session.scalars(select(Company).order_by(Company.name, Company.id)):
        if company.id not in held:
            continue
        price = prices[company.id][0] if prices.get(company.id) else None
        companies.append(
            CompanyIn(
                id=str(company.id),
                name=company.name,
                ticker=company.ticker,
                sector=company.sector,
                instrument_type=company.instrument_type,
                statement=_statement(company, facts.get(company.id, [])),
                position=PositionIn(
                    quantity=_plain(held[company.id]),
                    price=_plain(price.value) if price else None,
                    currency=price.currency if price else company.currency,
                    price_date=price.as_of if price else None,
                ),
                worth_range=_worth(worths.get(company.id, [])),
                no_worth_reason=_no_worth_reason(worths.get(company.id, [])),
            )
        )
    return WorldInputs(
        mode="real",
        source=SOURCE,
        judged_on=today,
        companies=tuple(companies),
        fx_rates=_rates(session, today),
    )
