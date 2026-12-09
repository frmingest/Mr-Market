"""S401-T5 test helpers: the sample town stored as rows, and the AC5 write watcher.

Made-up names only (the town file is S402's). Seeding runs before the watcher is armed.
"""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy.orm import Session, sessionmaker

from app.models.world_facts import (
    Account,
    Company,
    FinancialFact,
    Position,
    PositionSnapshot,
    PricePoint,
    WorthRange,
)
from app.world.sample_town import SampleTown, load_sample_town
from tests.statement_watch import StatementWatcher

STAMP = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)


def seed_town(factory: sessionmaker[Session]) -> SampleTown:
    """Store the 30-company sample town as rows (one account, one snapshot)."""
    town = load_sample_town()
    with factory() as s:
        # COIN is 4 letters and the currency column is String(3). SQLite does not
        # enforce the length; loading this town into Postgres needs S402 to resolve it.
        acct = Account(name="Made-up account", cash=Decimal(0), currency="COIN")
        s.add(acct)
        s.flush()
        snap = PositionSnapshot(account_id=acct.id, taken_at=STAMP, file_hash="0" * 8)
        s.add(snap)
        s.flush()
        for c in town.companies:
            row = Company(
                name=c.name,
                ticker=c.ticker,
                exchange="XMAD",
                sector=c.sector,
                instrument_type=c.instrument_type,
                currency=c.position.currency,
            )
            s.add(row)
            s.flush()
            s.add(
                Position(
                    snapshot_id=snap.id,
                    company_id=row.id,
                    quantity=c.position.quantity,
                )
            )
            if c.position.price is not None and c.position.price_date is not None:
                s.add(
                    PricePoint(
                        company_id=row.id,
                        as_of=c.position.price_date,
                        value=c.position.price,
                        currency=c.position.currency,
                        source="made-up quotes",
                    )
                )
            w = c.worth_range
            if w is not None:
                s.add(
                    WorthRange(
                        company_id=row.id,
                        as_of=w.as_of,
                        low=w.low,
                        middle=w.middle,
                        high=w.high,
                        currency=w.currency,
                        source="made-up ranges",
                        rule_version="made-up",
                    )
                )
            st = c.statement
            if st is not None:
                lines: dict[str, tuple[Decimal | None, str | None]] = {
                    "net_debt": _m(st.net_debt),
                    "ebitda": _m(st.ebitda),
                    "equity": _m(st.equity),
                    "total_assets": _m(st.total_assets),
                    "interest_cover": (st.interest_cover, None),
                    "no_interest_paid": (Decimal(int(st.no_interest_paid)), None),
                }
                for kind, (value, cur) in lines.items():
                    s.add(
                        FinancialFact(
                            company_id=row.id,
                            kind=kind,
                            as_of=st.as_of,
                            value=value,
                            currency=cur,
                            source="made-up filings",
                        )
                    )
        s.commit()
    return town


def _m(money: object) -> tuple[Decimal | None, str | None]:
    if money is None:
        return None, None
    return money.value, money.currency  # type: ignore[attr-defined]


class WorldWriteWatcher(StatementWatcher):
    """The write watcher S401-T5 first built; now `StatementWatcher` with `reads=False`."""
