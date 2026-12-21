"""S404-T4: the broker layout and the parser. Made-up bytes (D-009): UTF-16 LE with BOM, tab-separated."""

from __future__ import annotations

import codecs
from dataclasses import fields
from datetime import UTC, datetime
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.models import Base
from app.models.world_facts import Company
from app.records.imports.csv_parser import Refusal, parse_holdings, read_quantity
from app.records.imports.format_v1 import HEADERS
from app.records.imports.positions import HeldRow, store_holdings

HEAD = list(HEADERS)


def blob(rows: list[list[str]], header: list[str] | None = None) -> bytes:
    lines = ["\t".join(header or HEAD)] + ["\t".join(r) for r in rows]
    return codecs.BOM_UTF16_LE + "\n".join(lines).encode("utf-16-le")


def line(
    name: str = "Pip's Lemonade ASA",
    qty: str = "40",
    isin: str = "NO0000000001",
    market: str = "Oslo Børs",
) -> list[str]:
    return [
        name,
        "NOK",
        qty,
        "99,5",
        "-1,2",
        "101,25",
        "7 777,7",
        "9 999,9",
        "-3,5",
        "-350,25",
        isin,
        market,
    ]


def refusal(data: bytes) -> Refusal:
    out = parse_holdings(data)
    assert isinstance(out, Refusal)
    return out


def test_s404_ac3_good_file_reads_rows() -> None:
    out = parse_holdings(blob([line(), line("Demo Two AS", "1 250,5", "NO0000000002")]))
    assert not isinstance(out, Refusal)
    assert [r.quantity for r in out.rows] == [Decimal(40), Decimal("1250.5")]
    r = out.rows[0]
    assert (r.ticker, r.isin, r.currency, r.exchange) == (
        None,
        "NO0000000001",
        "NOK",
        "Oslo Børs",
    )
    assert r.name == "Pip's Lemonade ASA"
    assert out.zero_skipped == 0


def test_s404_ac3_gav_and_values_never_reach_a_row() -> None:
    out = parse_holdings(blob([line()]))
    assert not isinstance(out, Refusal)
    assert {f.name for f in fields(HeldRow)} == {
        "ticker",
        "name",
        "quantity",
        "currency",
        "isin",
        "exchange",
        "instrument_type",
    }
    seen = repr(out)
    for secret in ("99,5", "99.5", "101,25", "7 777,7", "9 999,9", "350,25", "-1,2"):
        assert secret not in seen


@pytest.mark.parametrize(
    ("data", "code", "rows"),
    [
        (b"", "empty", []),
        (codecs.BOM_UTF16_LE, "empty", []),
        (blob([], header=["A", "B"]), "unknown_layout", []),
        (b"\xff\xfe\x00", "unknown_layout", []),
        (b"plain,ascii,csv\n1,2,3\n", "unknown_layout", []),
        (blob([line(name="  ")]), "missing_field", [2]),
        (blob([line(isin="")]), "missing_field", [2]),
        (blob([line(qty="")]), "missing_field", [2]),
        (blob([line(qty="abc")]), "not_a_number", [2]),
        (blob([line(qty="1.250")]), "dot_in_number", [2]),
        (blob([line(qty="-5")]), "negative", [2]),
        (blob([line(), line("Other", "5")]), "repeated_ticker", [2, 3]),
        (blob([line(qty="0"), line("Other", "0,0", "NO0000000002")]), "all_zero", []),
        (blob([line(isin=f"NO{i:010d}") for i in range(501)]), "too_many_rows", []),
    ],
)
def test_s404_ac3_bad_file_refused(data: bytes, code: str, rows: list[int]) -> None:
    out = refusal(data)
    assert out.error == code
    assert list(out.rows) == rows


def test_s404_ac3_short_row_is_missing_field() -> None:
    data = blob([line()[:3]])
    assert refusal(data).error == "missing_field"


def test_s404_ac3_refusal_names_row_never_value() -> None:
    out = refusal(blob([line(qty="SECRET9")]))
    assert "SECRET9" not in repr(out)


def test_s404_ac5_zero_rows_skipped_and_counted() -> None:
    out = parse_holdings(blob([line(), line("Zed", "0", "NO0000000002")]))
    assert not isinstance(out, Refusal)
    assert len(out.rows) == 1
    assert out.zero_skipped == 1


@pytest.mark.parametrize(
    ("text", "want"),
    [
        ("12,5", "12.5"),
        ("1 250,5", "1250.5"),
        ("1\u00a0250,5", "1250.5"),
        ("1250", "1250"),
        ("0", "0"),
        ("1 250 000", "1250000"),
    ],
)
def test_s404_ac15_number_format(text: str, want: str) -> None:
    assert read_quantity(text) == Decimal(want)


@pytest.mark.parametrize("text", ["1.250", "1,250.5", "1.5"])
def test_s404_ac15_dot_refuses_naming_row(text: str) -> None:
    assert refusal(blob([line(qty=text)])).error == "dot_in_number"
    with pytest.raises(ValueError, match="dot_in_number"):
        read_quantity(text)


@pytest.mark.parametrize(
    "text", ["12 5", "1,2,3", "1 25", "1e5", "NaN", "--1", ",", "1,", " "]
)
def test_s404_ac15_bad_grouping_refused(text: str) -> None:
    with pytest.raises(ValueError, match="not_a_number|missing_field"):
        read_quantity(text)


def test_s404_ac15_negative() -> None:
    with pytest.raises(ValueError, match="negative"):
        read_quantity("-3,5")


def test_s404_t4_exchange_maps_to_oslo() -> None:
    from app.facts.market.yahoo_symbol import price_symbol

    assert price_symbol("PIP", "Oslo Børs") == "PIP.OL"


def test_s404_t4_store_matches_by_isin_without_ticker() -> None:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    with Session(engine) as s:
        out = parse_holdings(blob([line()]))
        assert not isinstance(out, Refusal)
        t1 = datetime(2026, 12, 1, tzinfo=UTC)
        store_holdings(s, out.rows, None, "h1", t1)
        store_holdings(s, out.rows, None, "h2", datetime(2026, 12, 2, tzinfo=UTC))
        cos = list(s.scalars(select(Company)))
        assert len(cos) == 1
        assert cos[0].isin == "NO0000000001"
        assert cos[0].price_symbol is None  # no ticker: the symbol stays unknown
