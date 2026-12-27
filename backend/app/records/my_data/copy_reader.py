"""The bytes of a copy to rows ready to store, or one refusal (S905-T4, plan decision 5). Pure.

The file comes from outside, so it is data to judge and nothing more (constitution rule 5). It is taken whole or
refused whole. Only the owner's and the game's tables are accepted: a file can never bring a session. A table or an
optional field the file does not have was added after it was saved: the table is empty, the field unknown
(S905-AC9). Anything else that this version could not have written is refused. A refusal is a code, never a value.

A Genie wish that was still waiting comes back stopped, so only a press sends it (S408-AC13).
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Literal, NoReturn, get_args

from sqlalchemy import DateTime, Table, UniqueConstraint

from app.brain.answer_v1 import PARTS, parse_answer
from app.brain.lines_v1 import plain_line
from app.engine.tables.look_back_v1 import Seal
from app.facts.market.close_batch import clean_price, clean_rate
from app.models.genie import REASONS, STATES, WAITING
from app.records.genie_model import fits_model
from app.records.look_backs import CHOICES
from app.records.my_data.copy_values import ValueRefused, from_json
from app.records.my_data.copy_writer import COPY_FORMAT
from app.records.my_data.kinds import tables_of
from app.schemas.frame_v1 import FrameV1

Code = Literal["empty", "not_a_copy", "broken_copy"]
Row = dict[str, Any]

# Python needs far more memory than the file for a pile of tiny parts. A 64 MB copy of real rows has about 3 million.
MAX_PARTS = 6_000_000

_HEAD = {"format", "made_at", "left_out", "tables"}


class CopyRefused(ValueError):
    """The file cannot be used. `code` is all that is ever said about it."""

    def __init__(self, code: Code) -> None:
        super().__init__(code)
        self.code: Code = code


@dataclass(frozen=True)
class Copy:
    made_at: datetime
    rows: dict[str, list[Row]]  # every table of the list, parents first


def _broken() -> NoReturn:
    raise CopyRefused("broken_copy")


def _no_repeats(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    out = dict(pairs)
    if len(out) != len(pairs):  # json.loads would keep the last one and say nothing
        raise ValueError("a name is there twice")
    return out


def _no_constant(_: str) -> NoReturn:
    raise ValueError("not a number")


def _load(data: bytes) -> dict[str, Any]:
    if not data.strip():
        raise CopyRefused("empty")
    if sum(data.count(mark) for mark in (b"[", b"{", b",")) > MAX_PARTS:
        _broken()
    try:
        loaded = json.loads(
            data.decode("utf-8"),
            object_pairs_hook=_no_repeats,
            parse_constant=_no_constant,
        )
    except (ValueError, RecursionError):
        # Half a copy lands here too. The message can quote the file, so it goes no further.
        raise CopyRefused("not_a_copy") from None
    if not isinstance(loaded, dict) or loaded.get("format") != COPY_FORMAT:
        raise CopyRefused("not_a_copy")
    return loaded


def _row(table: Table, raw: Any) -> Row:
    if not isinstance(raw, dict) or not raw.keys() <= {c.name for c in table.columns}:
        _broken()
    row = {c.name: from_json(c.type, raw.get(c.name)) for c in table.columns}
    if any(row[c.name] is None and not c.nullable for c in table.columns):
        _broken()
    return row


def _keys(table: Table) -> list[list[str]]:
    """Every set of columns whose values may stand together only once."""
    keys = [[c.name for c in table.primary_key.columns]]
    keys += [
        [c.name for c in rule.columns]
        for rule in table.constraints
        if isinstance(rule, UniqueConstraint)
    ]
    keys += [
        [c.name for c in index.columns]
        for index in table.indexes
        # One over some rows only (a waiting Genie wish) is no rule for the copy: those rows are changed below.
        if index.unique and index.dialect_options["postgresql"]["where"] is None
    ]
    return keys


def _check_repeats(table: Table, rows: list[Row]) -> None:
    for key in _keys(table):
        # A row with an unknown part clashes with nothing, as in the database.
        seen = [v for r in rows if None not in (v := tuple(r[name] for name in key))]
        if len(set(seen)) != len(seen):
            _broken()


def _check_links(table: Table, rows: dict[str, list[Row]]) -> None:
    for column in table.columns:
        for link in column.foreign_keys:
            there = {r[link.column.name] for r in rows[link.column.table.name]}
            there.add(None)  # an unknown link points nowhere
            if any(r[column.name] not in there for r in rows[table.name]):
                _broken()


def _frame_ok(row: Row) -> bool:
    try:
        FrameV1.model_validate(
            {
                "frame_version": row["frame_version"],
                "day": row["day"],
                "rules_version": {
                    "world_rules": row["world_rules_version"],
                    "mood": row["mood_version"],
                },
                "entries": row["payload"],
            }
        )
    except ValueError:  # pydantic's message quotes the input
        return False
    return True


def _worth_ok(row: Row) -> bool:
    """A whole range or the reason for none (S503-AC8), as the table's own rule says."""
    parts = [row[name] is None for name in ("low", "middle", "high", "currency")]
    return all(parts) if row["reason"] is not None else not any(parts)


# The facts as `facts_v1` writes them: no sign that mark-up needs, and a colon or dot never inside a link.
_FACT_TEXT = re.compile(r"[A-Za-z0-9 .,:%'-]{1,200}")
_LINKISH = re.compile(r"\S:\S|\.[A-Za-z]")
_VERSION = re.compile(r"[a-z0-9_/]{1,40}")
_HASH = re.compile(r"[0-9a-f]{64}")


def fact_text_ok(text: str) -> bool:
    return bool(_FACT_TEXT.fullmatch(text)) and not _LINKISH.search(text)


def _facts_ok(facts: Any) -> bool:
    return (
        isinstance(facts, list)
        and len(facts) > 0
        and all(
            isinstance(f, dict)
            and f.keys() == {"number", "text", "known"}
            and type(f["number"]) is int
            and f["number"] == n
            and type(f["known"]) is bool
            and isinstance(f["text"], str)
            and fact_text_ok(f["text"])
            for n, f in enumerate(facts, start=1)
        )
    )


def _lines_ok(lines: Any) -> bool:
    """The answer's shape, and no link or mark-up. The words are checked again on every read."""
    try:
        answer = parse_answer(lines if isinstance(lines, dict) else None)
    except ValueError:  # pydantic's message quotes the input
        return False
    return answer.model_dump() == lines and all(  # seven lines are not six
        plain_line(line.text) for part in PARTS for line in getattr(answer, part)
    )


def _genie_ok(row: Row) -> bool:
    ready = row["state"] == "ready"
    return (
        row["state"] in STATES
        and (row["reason"] in REASONS) == (row["state"] == "failed")
        and (row["reason"] is None) == (row["state"] != "failed")
        and bool(_HASH.fullmatch(row["facts_hash"]))
        and bool(_VERSION.fullmatch(row["prompt_version"]))
        and bool(_VERSION.fullmatch(row["lines_version"]))
        and (row["model"] is None or fits_model(row["model"]))
        and _facts_ok(row["facts"])
        and (_lines_ok(row["lines"]) if ready else row["lines"] is None)
        and (
            row["left_out"] is not None and row["left_out"] >= 0
            if ready
            else row["left_out"] is None
        )
        and (not ready or None not in (row["model"], row["finished_at"]))
    )


# What the app's own writers refuse, a copy may not bring in by the back door.
_ROW_RULES: dict[str, Callable[[Row], bool]] = {
    "world_frames": _frame_ok,
    "job_runs": lambda r: isinstance(r["counts"], dict),
    "worth_ranges": _worth_ok,
    "look_backs": lambda r: r["seal"] in get_args(Seal) and r["choice"] in CHOICES,
    "positions": lambda r: r["quantity"] >= 0,
    "filings": lambda r: r["url"].startswith("https://"),  # shown as a link
    "price_points": lambda r: clean_price(r["value"]) == r["value"],
    "fx_rates": lambda r: clean_rate(r["rate"], r["base"], r["quote"]) == r["rate"],
    "genie_readings": _genie_ok,
}


def read_copy(data: bytes) -> Copy:
    """The copy's rows, or `CopyRefused`."""
    loaded = _load(data)
    raw_tables = loaded.get("tables")
    tables = tables_of("mine", "game")
    if (
        loaded.keys() != _HEAD
        or not isinstance(raw_tables, dict)
        or not raw_tables.keys() <= {t.name for t in tables}
        or not all(isinstance(rows, list) for rows in raw_tables.values())
    ):
        _broken()
    try:
        made_at = from_json(DateTime(timezone=True), loaded["made_at"])
        rows = {
            t.name: [_row(t, raw) for raw in raw_tables.get(t.name, [])] for t in tables
        }
    except ValueRefused:
        raise CopyRefused("broken_copy") from None
    if made_at is None:
        _broken()
    for table in tables:
        _check_repeats(table, rows[table.name])
        _check_links(table, rows)
        rule = _ROW_RULES.get(table.name)
        if rule is not None and not all(rule(r) for r in rows[table.name]):
            _broken()
    for wish in rows["genie_readings"]:
        if wish["state"] in WAITING:
            wish.update(state="failed", reason="restored")
    return Copy(made_at, rows)
