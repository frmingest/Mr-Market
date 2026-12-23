"""S905-T1: every table has a kind, every value goes there and back, and the copy's bytes."""

from __future__ import annotations

import json
import os
import uuid
from datetime import UTC, date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest
from alembic.config import Config
from sqlalchemy import (
    JSON,
    Date,
    DateTime,
    Integer,
    LargeBinary,
    Numeric,
    String,
    Text,
    create_engine,
    inspect,
)

from alembic import command
from app.models import Base
from app.models.types import GUID
from app.records.my_data import kinds
from app.records.my_data.copy_values import ValueRefused, from_json, to_json
from app.records.my_data.copy_writer import COPY_FORMAT, write_copy

BACKEND = Path(__file__).resolve().parents[2]
MONEY = Numeric(28, 10)
NOW = datetime(2026, 12, 23, 9, 30, tzinfo=UTC)
ID = uuid.UUID("00000000-0000-4000-8000-000000000001")
ID2 = uuid.UUID("00000000-0000-4000-8000-000000000002")


# --- AC3: no table is forgotten ---


def test_s905_ac3_every_table_has_a_kind() -> None:
    assert kinds.problems(set(Base.metadata.tables), migrated=False) == []


def test_s905_ac3_every_migrated_table_has_a_kind(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.config import settings as settings_module

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'k.db'}")
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    try:
        command.upgrade(Config(str(BACKEND / "alembic.ini")), "head")
        found = set(
            inspect(create_engine(os.environ["DATABASE_URL"])).get_table_names()
        )
    finally:
        settings_module.get_settings.cache_clear()
    assert kinds.problems(found - {"alembic_version"}, migrated=True) == []


def test_s905_ac3_a_table_without_a_kind_and_a_kind_without_a_table_are_named() -> None:
    found = (set(Base.metadata.tables) - {"whys"}) | {"new_table"}
    assert kinds.problems(found, migrated=False) == [
        "new_table: no kind",
        "whys: no such table",
    ]


def test_s905_ac3_every_column_type_is_known() -> None:
    for table in Base.metadata.sorted_tables:
        for column in table.columns:
            assert to_json(column.type, None) is None
            sample = _sample(column.type)
            assert from_json(column.type, to_json(column.type, sample)) == sample


def _sample(kind: Any) -> Any:
    if isinstance(kind, GUID):
        return ID
    if isinstance(kind, Numeric):
        return Decimal("0.5")
    if isinstance(kind, DateTime):
        return NOW
    if isinstance(kind, Date):
        return NOW.date()
    if isinstance(kind, JSON):
        return {"n": 1}
    if isinstance(kind, Integer):
        return 3
    assert isinstance(kind, String), kind
    return "x"


def test_s905_ac3_parents_come_before_the_tables_that_point_to_them() -> None:
    names = [t.name for t in kinds.tables_of("mine", "game")]
    assert names.index("companies") < names.index("positions")
    assert names.index("position_snapshots") < names.index("positions")
    assert {"owner_sessions", "login_failures", "storm_drills"}.isdisjoint(names)


# --- AC2: the copy tells the truth ---

THERE_AND_BACK = {
    "quantity": (MONEY, Decimal("12.5"), "12.5"),
    "ten_decimals": (MONEY, Decimal("101.0123456789"), "101.0123456789"),
    "every_digit": (
        MONEY,
        Decimal("123456789012345678.0123456789"),
        "123456789012345678.0123456789",
    ),
    "tiny": (MONEY, Decimal("1E-10"), "0.0000000001"),
    "zero": (MONEY, Decimal(0), "0"),
    "below_zero": (MONEY, Decimal("-3.10"), "-3.10"),
    "id": (GUID(), ID, str(ID)),
    "day": (Date(), date(2026, 2, 28), "2026-02-28"),
    "time": (DateTime(timezone=True), NOW, "2026-12-23T09:30:00+00:00"),
    "text": (String(40), 'He said "ø"\n<b>', 'He said "ø"\n<b>'),
    "long_text": (Text(), "x" * 5000, "x" * 5000),
    "empty_text": (String(5), "", ""),
    "whole": (Integer(), 4, 4),
    "json": (JSON(), [{"tower": "a", "value": None}], [{"tower": "a", "value": None}]),
}


@pytest.mark.parametrize("case", THERE_AND_BACK)
def test_s905_ac2_value_there_and_back(case: str) -> None:
    kind, stored, written = THERE_AND_BACK[case]
    assert to_json(kind, stored) == written
    assert from_json(kind, json.loads(json.dumps(written))) == stored


@pytest.mark.parametrize("kind", [MONEY, GUID(), Date(), String(5), JSON(), Integer()])
def test_s905_ac2_unknown_is_null_not_zero(kind: Any) -> None:
    assert to_json(kind, None) is None
    assert from_json(kind, None) is None


def test_s905_ac2_a_time_is_written_in_utc_with_or_without_a_zone() -> None:
    kind = DateTime(timezone=True)
    oslo = datetime(2026, 12, 23, 10, 30, tzinfo=timezone(timedelta(hours=1)))
    assert to_json(kind, oslo) == "2026-12-23T09:30:00+00:00"
    assert to_json(kind, NOW.replace(tzinfo=None)) == "2026-12-23T09:30:00+00:00"


def _nested(depth: int) -> list[Any]:
    out: list[Any] = []
    for _ in range(depth):
        out = [out]
    return out


REFUSED = {
    "eleven_decimals": (MONEY, "1.01234567891"),
    "nineteen_whole_digits": (MONEY, "1234567890123456789"),
    "exponent": (MONEY, "1E5"),
    "not_a_number": (MONEY, "NaN"),
    "endless": (MONEY, "Infinity"),
    "comma": (MONEY, "12,5"),
    "other_digits": (MONEY, "١٢"),
    "line_end": (MONEY, "12\n"),
    "bare_number": (MONEY, 12.5),
    "bad_id": (GUID(), "PIP"),
    "id_other_form": (GUID(), str(ID).upper().replace("-", "")),
    "no_such_day": (Date(), "2026-02-30"),
    "day_other_form": (Date(), "20260228"),
    "time_without_zone": (DateTime(timezone=True), "2026-12-23T09:30:00"),
    "time_out_of_range": (DateTime(timezone=True), "0001-01-01T00:00:00+05:00"),
    "text_too_long": (String(3), "four"),
    "text_with_nul": (String(9), "a\x00b"),
    "half_a_pair": (String(9), "\ud800"),
    "text_is_a_number": (String(9), 5),
    "time_in_another_zone": (DateTime(timezone=True), "2026-12-23T15:00:00+05:30"),
    "json_nan": (JSON(), {"a": float("nan")}),
    "json_half_a_pair": (JSON(), {"a": "\ud800"}),
    "json_too_deep": (JSON(), _nested(100_000)),
    "json_endless_digits": (JSON(), {"a": 10**5000}),
    "whole_is_true": (Integer(), True),
    "whole_too_big": (Integer(), 2**31),
}


@pytest.mark.parametrize("case", REFUSED)
def test_s905_ac2_a_value_that_would_change_is_refused(case: str) -> None:
    kind, value = REFUSED[case]
    with pytest.raises(ValueRefused) as caught:
        from_json(kind, value)
    assert len(str(caught.value)) <= len("number_too_long")  # a fixed word, no value
    assert caught.value.__cause__ is None


def test_s905_ac2_a_stored_number_that_is_not_finite_is_never_written() -> None:
    with pytest.raises(TypeError):
        to_json(MONEY, Decimal("NaN"))


def test_s905_ac3_an_unknown_column_type_is_never_guessed() -> None:
    with pytest.raises(TypeError):
        to_json(LargeBinary(), b"x")
    with pytest.raises(TypeError):
        from_json(LargeBinary(), "x")


# --- The copy's bytes ---


def _empty() -> dict[str, list[dict[str, Any]]]:
    return {t.name: [] for t in kinds.tables_of("mine", "game")}


def _account(row_id: uuid.UUID, name: str) -> dict[str, Any]:
    return {"id": row_id, "name": name, "cash": None, "currency": None}


def test_s905_ac2_the_copy_holds_the_rows_as_stored() -> None:
    rows = _empty()
    rows["accounts"] = [_account(ID2, 'B "ø"'), _account(ID, "A")]
    data = write_copy(rows, NOW)
    copy = json.loads(data)
    assert copy["format"] == COPY_FORMAT == "mr-market-copy-v1"
    assert copy["made_at"] == "2026-12-23T09:30:00+00:00"
    assert copy["left_out"] == ["login_failures", "owner_sessions"]
    assert copy["tables"]["accounts"] == [
        {"id": str(ID), "name": "A", "cash": None, "currency": None},
        {"id": str(ID2), "name": 'B "ø"', "cash": None, "currency": None},
    ]
    assert set(copy["tables"]) == set(rows)
    assert "ø".encode() in data  # readable, not an escape code
    rows["accounts"].reverse()
    assert write_copy(rows, NOW) == data


def test_s905_ac2_a_copy_never_drops_a_table_or_a_field_in_silence() -> None:
    rows = _empty()
    del rows["whys"]
    with pytest.raises(ValueError, match="every table"):
        write_copy(rows, NOW)
    rows = _empty()
    rows["accounts"] = [{"id": ID, "name": "A", "cash": None}]
    with pytest.raises(KeyError):
        write_copy(rows, NOW)
    with pytest.raises(ValueError, match="time zone"):
        write_copy(_empty(), NOW.replace(tzinfo=None))
