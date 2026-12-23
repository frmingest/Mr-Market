"""Store already-read holdings rows (S404 plan decisions 6 to 9). No file, no parsing, no commit here.

One account "Broker". A row matches a company by ISIN when both have one, else by upper-case ticker;
otherwise a company is inserted. Unknown stays NULL: instrument type, price symbol, cash and its currency.
Without a ticker a stored price symbol is kept while the market is the same, and cleared when it changes.
A new upload is a new snapshot; the previous snapshots keep `taken_at` and `file_hash` only.
The caller (the route, S404-T5) owns the transaction: this function flushes, never commits, so a failure
rolls the old snapshot back whole.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.engine.instrument_types import INSTRUMENT_TYPES
from app.facts.market.yahoo_symbol import market, price_symbol
from app.models.world_facts import Account, Company, Position, PositionSnapshot
from app.records.imports.company_name import clean_name

ACCOUNT_NAME = "Broker"


@dataclass(frozen=True)
class HeldRow:
    ticker: (
        str | None
    )  # None: the file has no ticker (Nordnet); the ISIN then labels the company
    name: str
    quantity: Decimal
    currency: str
    isin: str | None = None
    exchange: str | None = None
    instrument_type: str | None = (
        None  # None or unmapped: stored as NULL, never "stock"
    )


@dataclass(frozen=True)
class CashLine:
    amount: Decimal | None
    currency: str | None


def _account(session: Session) -> Account:
    acct = session.scalars(select(Account).where(Account.name == ACCOUNT_NAME)).first()
    if acct is None:
        acct = Account(name=ACCOUNT_NAME)
        session.add(acct)
        session.flush()
    return acct


def _find(session: Session, ticker: str, isin: str | None) -> Company | None:
    if isin:
        hit = session.scalars(select(Company).where(Company.isin == isin)).first()
        if hit is not None:
            return hit
    for c in session.scalars(select(Company).where(Company.ticker == ticker)):
        if not isin or not c.isin:  # two different ISINs are two companies
            return c
    return None


def _company(session: Session, row: HeldRow) -> Company:
    given = row.ticker.strip().upper() if row.ticker else ""
    name = clean_name(row.name)
    isin = row.isin.strip().upper() if row.isin and row.isin.strip() else None
    ticker = given or (isin or "")
    if not ticker or name is None:
        raise ValueError("missing_field")
    kind = row.instrument_type if row.instrument_type in INSTRUMENT_TYPES else None
    exchange = row.exchange.strip() if row.exchange and row.exchange.strip() else None
    symbol = price_symbol(given, exchange)  # no real ticker: the symbol stays unknown
    company = _find(session, ticker, isin)
    if company is None:
        company = Company(
            name=name,
            ticker=ticker,
            exchange=exchange,
            instrument_type=kind,
            currency=row.currency,
            isin=isin,
            price_symbol=symbol,
        )
        session.add(company)
    else:  # fill what the file knows; never overwrite a known value with unknown
        company.name = name
        if given:
            company.ticker = ticker
        company.currency = row.currency
        company.isin = isin or company.isin
        if exchange:
            if given:
                company.price_symbol = symbol
            elif market(exchange) != market(company.exchange):
                company.price_symbol = None  # a found symbol was for the old market
            company.exchange = exchange
        if kind:
            company.instrument_type = kind
    session.flush()
    return company


def _free_instant(session: Session, account_id: object, at: datetime) -> datetime:
    """`(account, taken_at)` is unique: step a microsecond past an instant already used."""
    taken = {
        t.replace(tzinfo=UTC) if t.tzinfo is None else t.astimezone(UTC)
        for t in session.scalars(
            select(PositionSnapshot.taken_at).where(
                PositionSnapshot.account_id == account_id
            )
        )
    }
    at = at.astimezone(UTC)
    while at in taken:
        at += timedelta(microseconds=1)
    return at


def store_holdings(
    session: Session,
    rows: list[HeldRow],
    cash: CashLine | None,
    file_hash: str,
    taken_at: datetime,
) -> int:
    """Store one snapshot and return its holdings count. Cash and currency are both set or both NULL."""
    account = _account(session)
    if cash is not None and cash.amount is not None and cash.currency:
        account.cash, account.currency = cash.amount, cash.currency
    else:
        account.cash, account.currency = None, None
    old = select(PositionSnapshot.id).where(PositionSnapshot.account_id == account.id)
    session.execute(delete(Position).where(Position.snapshot_id.in_(old)))
    snapshot = PositionSnapshot(
        account_id=account.id,
        taken_at=_free_instant(session, account.id, taken_at),
        file_hash=file_hash,
    )
    session.add(snapshot)
    session.flush()
    for r in rows:
        company = _company(session, r)
        session.add(
            Position(
                snapshot_id=snapshot.id, company_id=company.id, quantity=r.quantity
            )
        )
    session.flush()
    return len(rows)
