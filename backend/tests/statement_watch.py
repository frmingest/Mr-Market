"""The statement watcher (S401-T5 writes, S402-T3 reads): a listener on every SQL statement an engine runs.

Default: fails any INSERT, UPDATE or DELETE that names a world-facts, frame, whys or Book table as a whole word.
`reads=True`: fails any statement at all that names one, selects included (S402-AC6).
S901's session bookkeeping uses the sessions table, which is not a world table, so it passes either way.
"""

from __future__ import annotations

import re
from typing import Self

from sqlalchemy import event
from sqlalchemy.engine import Engine

from app.models.book import BOOK_TABLES
from app.models.filings import FILING_TABLES
from app.models.followed import FOLLOW_TABLES
from app.models.genie import GENIE_TABLES
from app.models.prices import PRICE_TABLES as _MODEL_PRICE_TABLES
from app.models.whys import WHY_TABLES
from app.models.world_facts import WORLD_TABLES
from app.models.world_frames import FRAME_TABLES

_WRITE = re.compile(r"^\s*(INSERT|UPDATE|DELETE)\b", re.IGNORECASE)
# S403: the frame table is watched too; S104: the whys; S407: what the yearly reports said; S108: the Book; S109: follows; S408: the Genie
_WATCHED = (
    WORLD_TABLES
    + FRAME_TABLES
    + WHY_TABLES
    + FILING_TABLES
    + BOOK_TABLES
    + FOLLOW_TABLES
    + GENIE_TABLES
)
_WORDS = re.compile(r"\b(" + "|".join(_WATCHED) + r")\b", re.IGNORECASE)


def names_world_table(statement: str) -> bool:
    return _WORDS.search(statement) is not None


def is_write(statement: str) -> bool:
    return _WRITE.match(statement) is not None


class StatementWatcher:
    def __init__(self, engine: Engine, *, reads: bool = False) -> None:
        self.engine = engine
        self.reads = reads
        self.hits: list[str] = []
        self.statements = 0

    def _before(self, conn, cursor, statement, parameters, context, many):  # type: ignore[no-untyped-def]
        self.statements += 1
        if not names_world_table(statement):
            return
        if self.reads or is_write(statement):
            self.hits.append(statement.split("(")[0].strip())
            raise AssertionError(
                "a world table was touched"
                if self.reads
                else "a world table was written on a read"
            )

    def __enter__(self) -> Self:
        event.listen(self.engine, "before_cursor_execute", self._before)
        return self

    def __exit__(self, *_: object) -> None:
        event.remove(self.engine, "before_cursor_execute", self._before)


# S405: the price job's own tables. Written by the job only; not part of the world or frame watch.
PRICE_TABLES = _MODEL_PRICE_TABLES  # one source: the model
