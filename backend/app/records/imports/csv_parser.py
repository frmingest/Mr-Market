"""Broker file bytes to holdings rows, or one refusal (S404 plan decisions 2 and 3). Pure: no file, no log.

Only name, currency, quantity, ISIN and market are read (`format_v1.COLUMNS`). A refusal carries a code and
the row numbers (file lines, the header is line 1), never a cell value (AC3, rule 12).
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from decimal import Decimal

from app.records.imports import format_v1 as fmt
from app.records.imports.company_name import clean_name
from app.records.imports.positions import HeldRow

_PLAIN = re.compile(r"[0-9]+(,[0-9]+)?")
_GROUPED = re.compile(r"[0-9]{1,3}([ \u00a0][0-9]{3})+(,[0-9]+)?")
_ISIN = re.compile(r"[A-Z]{2}[A-Z0-9]{9}[0-9]")


@dataclass(frozen=True)
class Refusal:
    error: str
    rows: tuple[int, ...] = ()
    field: str | None = None


@dataclass(frozen=True)
class Parsed:
    rows: list[HeldRow]
    zero_skipped: int


def read_quantity(text: str) -> Decimal:
    """A quantity from file text. Raises ValueError with a code: missing_field, dot_in_number, negative, not_a_number."""
    t = text.strip(" \t\r")
    if not t:
        raise ValueError("missing_field")
    if "." in t:
        raise ValueError("dot_in_number")
    negative = t.startswith("-")
    body = t[1:] if negative else t
    if not (_PLAIN.fullmatch(body) or _GROUPED.fullmatch(body)):
        raise ValueError("not_a_number")
    if negative:
        raise ValueError("negative")
    return Decimal(body.replace(" ", "").replace(fmt.NBSP, "").replace(",", "."))


def _decode(data: bytes) -> str | Refusal:
    if not data.strip(b"\x00 \t\r\n") or data == fmt.BOM:
        return Refusal("empty")
    if not data.startswith(fmt.BOM):
        return Refusal("unknown_layout")
    try:
        return data[len(fmt.BOM) :].decode(fmt.ENCODING)
    except UnicodeDecodeError:
        return Refusal("unknown_layout")


def parse_holdings(data: bytes) -> Parsed | Refusal:
    text = _decode(data)
    if isinstance(text, Refusal):
        return text
    lines = [(n, ln.rstrip("\r")) for n, ln in enumerate(text.split("\n"), start=1)]
    lines = [(n, ln) for n, ln in lines if ln.strip()]
    if not lines:
        return Refusal("empty")
    if tuple(lines[0][1].split(fmt.DELIMITER)) != fmt.HEADERS:
        return Refusal("unknown_layout")
    body = lines[1:]
    if len(body) > fmt.MAX_ROWS:
        return Refusal("too_many_rows")
    index = {h: i for i, h in enumerate(fmt.HEADERS)}
    rows: list[tuple[int, HeldRow]] = []
    for n, ln in body:
        cells = ln.split(fmt.DELIMITER)
        if len(cells) != len(fmt.HEADERS):
            return Refusal("missing_field", (n,))

        def cell(field: str, cells: list[str] = cells) -> str:
            return cells[index[fmt.COLUMNS[field]]].strip()

        if any(not cell(f) for f in fmt.REQUIRED if f != "quantity"):
            return Refusal("missing_field", (n,))
        name = clean_name(cell("name"))
        isin = cell("isin").upper()
        currency = unicodedata.normalize("NFKC", cell("currency")).upper()
        if name is None or not _ISIN.fullmatch(isin) or len(currency) != 3:
            return Refusal("missing_field", (n,))
        try:
            qty = read_quantity(cell("quantity"))
        except ValueError as e:
            return Refusal(str(e), (n,), "quantity")
        rows.append(
            (
                n,
                HeldRow(
                    ticker=None,
                    name=name,
                    quantity=qty,
                    currency=currency,
                    isin=isin,
                    exchange=cell("exchange") or None,
                ),
            )
        )
    seen: dict[str, int] = {}
    for n, r in rows:
        if r.isin is None:
            continue
        if r.isin in seen:
            same = tuple(m for m, o in rows if o.isin == r.isin)
            return Refusal("repeated_ticker", same, "isin")
        seen[r.isin] = n
    kept = [r for _, r in rows if r.quantity != 0]
    if not kept:
        return Refusal("all_zero")
    return Parsed(kept, len(rows) - len(kept))
