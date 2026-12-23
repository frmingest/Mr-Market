"""The database side of the owner's data (S905, plan decisions 2, 6 to 8). It walks the kinds list, so no table is
named here. The caller owns the transaction."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.records.my_data.kinds import tables_of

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
