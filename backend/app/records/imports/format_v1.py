"""The broker file layout, version 1 (S404 plan decision 2). Pure constants, no logic.

A Nordnet-style holdings table export: UTF-16 LE with a byte-order mark, tab-separated, LF line ends,
a header row first, no cash line. The layout is identified by its header row; any other header is
`unknown_layout`. A new layout is `format_v2.py`, never an edit of this file (rule 3).

Only the columns in `COLUMNS` are ever read. Cost basis (GAV), today's move, last price, loan value,
value and returns are named in `HEADERS` only to recognise the layout; they are never read, stored or
logged (rule 12).
"""

from __future__ import annotations

ENCODING = "utf-16-le"
BOM = b"\xff\xfe"
DELIMITER = "\t"
NBSP = "\u00a0"

# The header row, in file order. The ninth and tenth carry a no-break space where a plain one reads.
HEADERS: tuple[str, ...] = (
    "Handel",
    "Valuta",
    "Antall",
    "GAV",
    "% i dag",
    "siste kurs",
    "Belåningsverdi",
    "Verdi NOK",
    "Avkast.",
    "Avkast." + NBSP + "NOK",
    "ISIN",
    "Market",
)

# What we keep: field name to header name. There is no ticker column and no instrument-type column.
COLUMNS: dict[str, str] = {
    "name": "Handel",
    "currency": "Valuta",
    "quantity": "Antall",
    "isin": "ISIN",
    "exchange": "Market",
}

REQUIRED: tuple[str, ...] = ("name", "currency", "quantity", "isin")

HAS_CASH_LINE = False
MAX_ROWS = 500
