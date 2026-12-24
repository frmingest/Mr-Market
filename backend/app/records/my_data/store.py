"""The database side of the owner's data (S905, plan decisions 2, 6 to 8). It walks the kinds list, so no table is
named here. The caller owns the transaction."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, literal, select
from sqlalchemy.orm import Session

from app.records.my_data.kinds import Kind, tables_of

_LOCK = 905  # any fixed number; only this file asks Postgres for it

Rows = dict[str, list[dict[str, Any]]]


def _is_postgres(session: Session) -> bool:
    return session.get_bind().dialect.name == "postgresql"


def read_everything(session: Session) -> Rows:
    """Every row of the owner's and the game's records, all from one moment. Call it on a fresh session.

    Postgres shows each statement the newest rows unless told otherwise, so a job writing between two reads could
    split a copy. SQLite (tests only) has one writer.
    """
    if _is_postgres(session):
        session.connection(execution_options={"isolation_level": "REPEATABLE READ"})
    return {
        table.name: [dict(row) for row in session.execute(table.select()).mappings()]
        for table in tables_of("mine", "game")
    }


def take_lock(session: Session) -> None:
    """One delete, bring back or upload at a time (plan decision 7). Held until the transaction ends."""
    if _is_postgres(session):
        session.execute(select(func.pg_advisory_xact_lock(_LOCK)))


def delete_kinds(session: Session, *kinds: Kind) -> int:
    """Every row of these kinds, children before the tables they point to. Returns how many."""
    if "sign_in" in kinds:
        raise ValueError("sign-in records are never deleted here")
    return sum(
        session.execute(table.delete()).rowcount
        for table in reversed(tables_of(*kinds))
    )


def holds_any(session: Session, kind: Kind) -> bool:
    return any(
        session.execute(select(literal(1)).select_from(table).limit(1)).first()
        for table in tables_of(kind)
    )


def put_back(session: Session, rows: Rows) -> int:
    """Store a copy's rows, parents first. The game's own rows go; the caller has checked that his are empty."""
    delete_kinds(session, "game")
    for table in tables_of("mine", "game"):
        if rows[table.name]:
            session.execute(table.insert(), rows[table.name])
    return sum(len(r) for r in rows.values())
