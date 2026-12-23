"""Rows to the bytes of one copy (S905-T1, plan decision 3). Pure: rows and a time in, bytes out.

`{format, made_at, left_out, tables: {name: [row]}}`, a row being `{column: value}`. One row per line, so a person
can read it. Rows are sorted by primary key and tables by name: the same rows always give the same lines.
"""

from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import Table

from app.records.my_data.copy_values import to_json
from app.records.my_data.kinds import names_of, tables_of

COPY_FORMAT = "mr-market-copy-v1"


def _dump(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, allow_nan=False)


def _row_line(table: Table, row: Mapping[str, Any]) -> tuple[list[str], str]:
    """(sort key, the row's line). A column missing from `row` raises: a copy never drops a field in silence."""
    out = {c.name: to_json(c.type, row[c.name]) for c in table.columns}
    return [str(out[c.name]) for c in table.primary_key.columns], _dump(out)


def write_copy(
    rows: Mapping[str, Sequence[Mapping[str, Any]]], made_at: datetime
) -> bytes:
    """The whole copy. `rows` holds every table of the owner's and the game's records, empty ones too."""
    if made_at.tzinfo is None:
        raise ValueError("the copy's time needs a time zone")
    tables = sorted(tables_of("mine", "game"), key=lambda t: t.name)
    if set(rows) != {t.name for t in tables}:
        raise ValueError("a copy holds every table of the list, and no other")
    parts = []
    for table in tables:
        lines = [
            line for _, line in sorted(_row_line(table, r) for r in rows[table.name])
        ]
        body = "[\n" + ",\n".join(lines) + "\n]" if lines else "[]"
        parts.append(f"{_dump(table.name)}: {body}")
    head = [
        f'"format": {_dump(COPY_FORMAT)}',
        f'"made_at": {_dump(made_at.astimezone(UTC).isoformat())}',
        f'"left_out": {_dump(names_of("sign_in"))}',
    ]
    text = (
        "{\n" + ",\n".join(head) + ',\n"tables": {\n' + ",\n".join(parts) + "\n}\n}\n"
    )
    return text.encode("utf-8")
