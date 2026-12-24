"""The weekday price job (S405-T3): one price per company held, or followed in the marketplace (S109-T3), dated by its market.

Order (S405 plan): sample mode ends it first; then the Oslo slot and the retry memory; then, in the
18:30 slot only, a symbol lookup by ISIN (S406, `symbol_lookup.py`, its own commit); then the held
and followed companies and the held ones' currency pairs; one provider pass; judge; store; one `job_runs` row. Exit 1 on an outage
or a failure, else 0. Beside a press of Find or Follow (S109), nothing else calls outside (S405-AC17); a provider is imported
only when a real run needs it.

Log lines and `job_runs.counts` hold the day, the slot, the outcome, counts and error type names only:
never a company, ticker, ISIN, price, rate or quantity, and never an error's message (S405-AC4, rule 9).
"""

from __future__ import annotations

import logging
import uuid
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.tables.world_rules_v2 import OWNER_CURRENCY
from app.facts.filings.worth_store import worth_currencies
from app.facts.market.close_batch import (
    Close,
    Empty,
    Failed,
    Refused,
    clean_rate,
    judge_batch,
)
from app.facts.market.oslo_clock import price_day, run_slot
from app.facts.market.yahoo_symbol import fx_symbol
from app.jobs import runs
from app.jobs.symbol_lookup import Search, look_up_symbols
from app.models.followed import Followed
from app.models.world_facts import Company
from app.records.prices_store import PriceItem, store_prices, store_rate
from app.world.gather import held_quantities

JOB = "prices-daily"
EXIT_OK = 0
EXIT_FAILED = 1

log = logging.getLogger("app.jobs.prices_daily")


class ModeSettings(Protocol):
    @property
    def sample_mode(self) -> bool: ...


class PriceSource(Protocol):
    name: str

    def latest_closes(
        self, symbols: list[str], now: datetime
    ) -> dict[str, Close | Empty | Refused | Failed]: ...


@dataclass(frozen=True)
class Holding:
    company_id: uuid.UUID
    symbol: str | None  # None: unknown, never sent (S405-AC5)
    currency: str
    held: bool = True  # False: only followed, so no currency rate is asked for it


def yahoo_source() -> PriceSource:
    from app.providers.yfinance_provider import YFinanceMarketDataProvider

    return YFinanceMarketDataProvider()


def yahoo_search() -> Search:
    from app.providers.yfinance_search import search_listings

    return search_listings


def read_holdings(session: Session) -> list[Holding]:
    """The companies in the newest snapshot of each account, with their price symbols, then the followed ones.

    A followed company whose symbol is held is the held one: asked for once, counted once (S109-AC9)."""
    held = held_quantities(session)
    rows = session.execute(
        select(Company.id, Company.price_symbol, Company.currency).where(
            Company.id.in_(list(held))
        )
    )
    holdings = [Holding(cid, symbol, currency) for cid, symbol, currency in rows]
    symbols = {h.symbol for h in holdings if h.symbol}
    followed = session.execute(
        select(Company.id, Company.price_symbol, Company.currency)
        .join(Followed, Followed.company_id == Company.id)
        .where(Company.price_symbol.is_not(None), Company.id.not_in(list(held)))
    )
    return holdings + [
        Holding(cid, symbol, currency, held=False)
        for cid, symbol, currency in followed
        if symbol not in symbols
    ]


def _quiet_vendor_logs() -> None:
    """yfinance logs the ticker it failed on at ERROR; no vendor line may reach the job's log."""
    logging.getLogger("yfinance").setLevel(logging.CRITICAL + 1)


def _pairs(holdings: list[Holding], worth_in: set[str]) -> dict[str, str]:
    """FX symbol -> base, for each non-owner currency: of the held companies that have a symbol, and
    of their newest worth ranges, so worth and price can be compared (S503-AC11)."""
    bases = {h.currency.upper() for h in holdings if h.symbol and h.held}
    bases |= {currency.upper() for currency in worth_in}
    bases.discard(OWNER_CURRENCY)
    return {fx_symbol(base, OWNER_CURRENCY): base for base in sorted(bases)}


def _store(
    session: Session,
    holdings: list[Holding],
    pairs: dict[str, str],
    results: dict[str, Close | Empty | Refused | Failed],
    source: str,
    now: datetime,
    counts: dict[str, int],
) -> None:
    items = []
    for h in holdings:
        close = results.get(h.symbol) if h.symbol else None
        if isinstance(close, Close):
            items.append(PriceItem(h.company_id, h.currency, close))
    stored = store_prices(session, items, source=source, fetched_at=now)
    counts["stored"] = stored.inserted
    counts["already_stored"] = stored.existed
    counts["currency_mismatch"] = stored.currency_mismatch
    counts["refused"] += stored.refused
    for symbol, base in pairs.items():
        r = results.get(symbol)
        if isinstance(r, Close):
            if clean_rate(r.value, base, OWNER_CURRENCY) is None:
                counts["rates_refused"] += 1
            elif store_rate(
                session, r.trading_date, base, OWNER_CURRENCY, r.value, source, now
            ):
                counts["rates_stored"] += 1


def _zero_counts(holdings: list[Holding]) -> dict[str, int]:
    return {
        "companies": sum(1 for h in holdings if h.held),
        "followed": sum(1 for h in holdings if not h.held),
        "no_symbol": sum(1 for h in holdings if not h.symbol),
        "priced": 0,
        "unknown": 0,
        "refused": 0,
        "failed": 0,
        "stored": 0,
        "already_stored": 0,
        "currency_mismatch": 0,
        "rates_stored": 0,
        "rates_refused": 0,
        "rates_missing": 0,
    }


_KINDS = {Close: "priced", Empty: "unknown", Refused: "refused", Failed: "failed"}


def _tally(
    holdings: list[Holding],
    pairs: dict[str, str],
    results: dict[str, Close | Empty | Refused | Failed],
    counts: dict[str, int],
) -> None:
    """What the source answered, per company and per pair."""
    for h in holdings:
        if h.symbol and h.symbol in results:
            counts[_KINDS[type(results[h.symbol])]] += 1
    for symbol in pairs:
        r = results.get(symbol)
        if isinstance(r, Refused):
            counts["rates_refused"] += 1
        elif isinstance(r, (Empty, Failed)):
            counts["rates_missing"] += 1


def _record_failure(
    factory: Callable[[], Session],
    day: date,
    slot: int,
    now: datetime,
    error: Exception,
) -> int:
    """Log the error's type, keep a `failed` row if the database still takes one, exit 1."""
    log.error(
        "%s %s slot %d: failed, %s", JOB, day, slot, type(error).__name__
    )  # never the message
    try:
        with factory() as session:
            runs.record(
                session,
                JOB,
                day,
                slot,
                started_at=now,
                finished_at=datetime.now(UTC),
                outcome=runs.FAILED,
                counts={},
            )
            session.commit()
    except Exception as again:  # noqa: BLE001  (already failing; the exit code says so)
        log.error(
            "%s %s slot %d: run not recorded, %s", JOB, day, slot, type(again).__name__
        )
    return EXIT_FAILED


def run(
    factory: Callable[[], Session] | None,
    now: datetime,
    cfg: ModeSettings,
    make_source: Callable[[], PriceSource] = yahoo_source,
    make_search: Callable[[], Search] = yahoo_search,
) -> int:
    """One start. 0: done, or nothing to do. 1: outage or failure."""
    day = price_day(now)
    if cfg.sample_mode:
        log.info("%s %s: nothing called or stored, sample mode is on", JOB, day)
        return EXIT_OK
    slot = run_slot(now)
    if slot is None:
        log.info("%s %s: no run, outside the weekday slots", JOB, day)
        return EXIT_OK
    if factory is None:
        log.error("%s %s slot %d: failed, no database configured", JOB, day, slot)
        return EXIT_FAILED
    try:
        with factory() as session:
            if not runs.may_run(slot, runs.outcomes(session, JOB, day)):
                log.info("%s %s slot %d: no run, nothing to do", JOB, day, slot)
                return EXIT_OK
            lookup_counts: dict[str, int] = {}
            if slot == 1:  # the retry never searches (S406-AC5)
                _quiet_vendor_logs()
                lookup_counts = look_up_symbols(session, make_search()).as_counts()
            holdings = read_holdings(session)
            worth_in = worth_currencies(
                session, [h.company_id for h in holdings if h.held]
            )

        # No session is open while the source is asked.
        pairs = _pairs(holdings, worth_in)
        symbols = sorted({h.symbol for h in holdings if h.symbol}) + list(pairs)
        results: dict[str, Close | Empty | Refused | Failed] = {}
        errors: Counter[str] = Counter()
        outcome = runs.OK
        source_name = ""
        if symbols:
            _quiet_vendor_logs()
            source = make_source()
            source_name = source.name
            try:
                results = source.latest_closes(symbols, now)
            except Exception as error:  # noqa: BLE001  (the whole call failed: an outage)
                outcome = runs.OUTAGE
                errors[type(error).__name__] += 1
            else:
                verdict = judge_batch(results, pairs)
                errors.update(verdict.error_counts)
                if verdict.outage:
                    outcome = runs.OUTAGE
                    if not errors:  # the source answered, but with no share price
                        errors["NothingPriced"] = len(symbols)
                elif verdict.run_failed:
                    outcome = runs.FAILED

        counts = _zero_counts(holdings)
        counts.update(lookup_counts)
        _tally(holdings, pairs, results, counts)
        with factory() as session:
            if outcome != runs.OUTAGE:  # an outage stores nothing (S405-AC4)
                _store(session, holdings, pairs, results, source_name, now, counts)
            counts.update({f"errors.{name}": n for name, n in errors.items()})
            runs.record(
                session,
                JOB,
                day,
                slot,
                started_at=now,
                finished_at=datetime.now(UTC),
                outcome=outcome,
                counts=counts,
            )
            session.commit()
    except Exception as error:  # noqa: BLE001  (any failure stores nothing and exits 1)
        return _record_failure(factory, day, slot, now, error)

    text = " ".join(f"{key}={n}" for key, n in counts.items())
    log.info("%s %s slot %d: %s, %s", JOB, day, slot, outcome, text)
    return EXIT_OK if outcome == runs.OK else EXIT_FAILED
