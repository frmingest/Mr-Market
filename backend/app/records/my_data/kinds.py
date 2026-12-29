"""What every table is, in one list (S905-T1, plan decisions 1 and 2).

mine         the owner's records: in a copy, deleted, and never overwritten by a bring back.
game         records the jobs write even for an empty town: in a copy, deleted, replaced by a bring back.
sign_in      sessions and failed sign-ins: never in a copy, never deleted here.
not_created  a model with no migration, so no such table exists in a database.

A new table is named here in the PR that adds it. `tests/unit/test_s905_copy.py` fails until it is (S905-AC3).
"""

from __future__ import annotations

from collections.abc import Collection
from typing import Literal

from sqlalchemy import Table

from app.models import Base

Kind = Literal["mine", "game", "sign_in", "not_created"]

KINDS: dict[str, Kind] = {
    "companies": "mine",
    "accounts": "mine",
    "position_snapshots": "mine",
    "positions": "mine",
    "price_points": "mine",
    "financial_facts": "mine",
    "worth_ranges": "mine",
    "filings": "mine",
    "filing_lines": "mine",
    "whys": "mine",
    "book_pages": "mine",
    "look_backs": "mine",
    "followed": "mine",
    "genie_readings": "mine",
    "fx_rates": "game",
    "job_runs": "game",
    "world_frames": "game",
    "owner_sessions": "sign_in",
    "login_failures": "sign_in",
    "storm_drills": "not_created",
}


def tables_of(*kinds: Kind) -> list[Table]:
    """The tables of these kinds, parents before the tables that point to them."""
    return [t for t in Base.metadata.sorted_tables if KINDS.get(t.name) in kinds]


def names_of(kind: Kind) -> list[str]:
    return sorted(name for name, k in KINDS.items() if k == kind)


def problems(found: Collection[str], *, migrated: bool) -> list[str]:
    """Tables with no kind, and kinds with no table. `migrated`: `found` are the names a migrated database has."""
    expected = {
        name for name, k in KINDS.items() if not (migrated and k == "not_created")
    }
    return [f"{n}: no kind" for n in sorted(set(found) - expected)] + [
        f"{n}: no such table" for n in sorted(expected - set(found))
    ]
