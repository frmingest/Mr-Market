"""Read stored facts into the build's own input type (S401-T4, plan "Logic and files").

`gather_inputs` only selects. It has no clock (the day is an argument), makes no outside call and turns a
NULL into "unknown" (None), never 0. A company shows up only if the newest snapshot of some account holds it.
Quantities across accounts add exactly (Decimal). The statement's as-of is its oldest line's; its currency
is the lines' own when they all agree, else the company's (each money line keeps its own currency).
`no_interest_paid` is True only when its stored value is exactly 1. Absent, NULL or any other value means
"not asserted" and gives False, the non-flattering default (StatementIn has no unknown state for it).
Every "latest" pick is deterministic: the tables refuse a duplicate (company, date) and the order has a stable tie-break.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import date
from decimal import Context, Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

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


def _held(session: Session) -> dict[object, Decimal]:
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


def _latest_price(session: Session, company_id: object) -> PricePoint | None:
    return session.scalars(
        select(PricePoint)
        .where(PricePoint.company_id == company_id)
        .order_by(PricePoint.as_of.desc(), PricePoint.id)
        .limit(1)
    ).first()


def _statement(session: Session, company: Company) -> StatementIn | None:
    newest: dict[str, FinancialFact] = {}
    for fact in session.scalars(
        select(FinancialFact)
        .where(FinancialFact.company_id == company.id)
        .order_by(FinancialFact.as_of.desc(), FinancialFact.id)
    ):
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
    )


def _worth(session: Session, company_id: object) -> WorthRangeIn | None:
    w = session.scalars(
        select(WorthRange)
        .where(WorthRange.company_id == company_id)
        .order_by(WorthRange.as_of.desc(), WorthRange.id)
        .limit(1)
    ).first()
    if w is None:
        return None
    return WorthRangeIn(
        low=_plain(w.low),
        middle=_plain(w.middle),
        high=_plain(w.high),
        currency=w.currency,
        as_of=w.as_of,
    )


def gather_inputs(session: Session, today: date) -> WorldInputs:
    """Stored rows in, the same `WorldInputs` the sample reader gives. Selects only."""
    held = _held(session)
    companies: list[CompanyIn] = []
    for company in session.scalars(select(Company).order_by(Company.name, Company.id)):
        if company.id not in held:
            continue
        price = _latest_price(session, company.id)
        companies.append(
            CompanyIn(
                id=str(company.id),
                name=company.name,
                ticker=company.ticker,
                sector=company.sector,
                instrument_type=company.instrument_type,
                statement=_statement(session, company),
                position=PositionIn(
                    quantity=_plain(held[company.id]),
                    price=_plain(price.value) if price else None,
                    currency=price.currency if price else company.currency,
                    price_date=price.as_of if price else None,
                ),
                worth_range=_worth(session, company.id),
            )
        )
    return WorldInputs(
        mode="real", source=SOURCE, judged_on=today, companies=tuple(companies)
    )
