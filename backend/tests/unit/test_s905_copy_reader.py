"""S905-T4: a copy is read whole or refused whole. Criteria: the unit halves of S905-AC8 and S905-AC9."""

from __future__ import annotations

import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from app.records.my_data import copy_reader
from app.records.my_data.copy_reader import CopyRefused, read_copy
from app.records.my_data.copy_writer import write_copy
from app.records.my_data.kinds import tables_of
from tests.my_data_helpers import START, all_rows

FIRST = Path(__file__).resolve().parents[1] / "fixtures" / "copy_v1.json"
Edit = Callable[[dict[str, Any]], None]


def good() -> bytes:
    return write_copy(all_rows(), START)


def edited(edit: Edit) -> bytes:
    copy = json.loads(good())
    edit(copy)
    return json.dumps(copy).encode()


def put(table: str, field: str, value: Any, row: int = 0) -> Edit:
    def edit(copy: dict[str, Any]) -> None:
        copy["tables"][table][row][field] = value

    return edit


def drop(table: str, field: str) -> Edit:
    return lambda copy: copy["tables"][table][0].pop(field)


def twice(table: str) -> Edit:
    return lambda copy: copy["tables"][table].append(copy["tables"][table][0])


def same_day_again(copy: dict[str, Any]) -> None:
    rows = copy["tables"]["price_points"]
    rows[1].update(company_id=rows[0]["company_id"], as_of=rows[0]["as_of"])


def test_s905_ac8_a_good_copy_reads_back_as_stored() -> None:
    copy = read_copy(good())
    assert copy.made_at == START
    want = all_rows()
    assert list(copy.rows) == [t.name for t in tables_of("mine", "game")]
    for table in tables_of("mine", "game"):
        key = lambda r, t=table: [str(r[c.name]) for c in t.primary_key.columns]
        assert sorted(copy.rows[table.name], key=key) == sorted(
            want[table.name], key=key
        )


BROKEN: dict[str, Edit] = {
    "unknown_table": lambda c: c["tables"].update(new_table=[]),
    "session_table": lambda c: c["tables"].update(owner_sessions=[]),
    "table_never_made": lambda c: c["tables"].update(storm_drills=[]),
    "unknown_field": put("accounts", "account_number", "1"),
    "missing_required_field": drop("positions", "quantity"),
    "required_field_unknown": put("positions", "quantity", None),
    "missing_id": drop("accounts", "id"),
    "wrong_type": put("positions", "quantity", 12.5),
    "number_too_long": put("positions", "quantity", "1.00000000001"),
    "text_too_long": put("accounts", "name", "x" * 101),
    "link_to_nowhere": put(
        "positions", "company_id", "00000000-0000-4000-8000-000000000099"
    ),
    "row_twice": twice("accounts"),
    "same_day_twice": same_day_again,
    "price_of_zero": put("price_points", "value", "0"),
    "rate_below_zero": put("fx_rates", "rate", "-1"),
    "frame_of_another_shape": put("world_frames", "frame_version", "frame_v2"),
    "frame_with_a_price": put("world_frames", "payload", [{"price": 1}]),
    "counts_are_a_word": put("job_runs", "counts", "x"),
    "less_than_nothing": put("positions", "quantity", "-1"),
    "a_link_that_runs_code": put("filings", "url", "javascript:alert(1)"),
    "a_worth_and_a_reason_for_none": put("worth_ranges", "reason", "x", 1),
    "a_worth_without_its_middle": put("worth_ranges", "middle", None, 1),
    "a_worth_without_its_currency": put("worth_ranges", "currency", None, 1),
    "a_reason_with_a_currency": put("worth_ranges", "currency", "NOK"),
    "a_reason_with_a_middle": put("worth_ranges", "middle", "1"),
    "no_worth_and_no_reason": put("worth_ranges", "reason", None),
    "a_seal_never_made": put("look_backs", "seal", "nine"),
    "an_answer_never_offered": put("look_backs", "choice", "sold"),
    "row_is_a_list": lambda c: c["tables"].update(accounts=[[]]),
    "table_is_a_row": lambda c: c["tables"].update(accounts={}),
    "tables_is_a_list": lambda c: c.update(tables=[]),
    "no_tables": lambda c: c.pop("tables"),
    "no_time": lambda c: c.update(made_at=None),
    "time_is_a_word": lambda c: c.update(made_at="today"),
    "extra_part": lambda c: c.update(more=1),
}


@pytest.mark.parametrize("case", BROKEN)
def test_s905_ac8_bad_copy_refused(case: str) -> None:
    with pytest.raises(CopyRefused) as caught:
        read_copy(edited(BROKEN[case]))
    assert caught.value.code == "broken_copy"
    assert str(caught.value) == "broken_copy"


NOT_COPIES = {
    "half_a_copy": good()[: len(good()) // 2],
    "another_file": b"Handel\tValuta\n",
    "not_utf_8": b"\xff\xfe\x00",
    "a_list": b"[]",
    "another_format": edited(lambda c: c.update(format="mr-market-copy-v2")),
    "a_name_twice": good().replace(b'"left_out"', b'"made_at"', 1),
    "nan": good().replace(b'"read": 1', b'"read": NaN', 1),
    "too_deep": b"[" * 200_000,
    "endless_digits": b'{"format": ' + b"9" * 5000 + b"}",
}


@pytest.mark.parametrize("case", NOT_COPIES)
def test_s905_ac8_what_is_not_a_copy_is_refused(case: str) -> None:
    assert NOT_COPIES[case] != good()
    with pytest.raises(CopyRefused) as caught:
        read_copy(NOT_COPIES[case])
    assert caught.value.code == "not_a_copy"
    assert caught.value.__cause__ is None


@pytest.mark.parametrize("data", [b"", b" \n"])
def test_s905_ac8_an_empty_file_is_refused(data: bytes) -> None:
    with pytest.raises(CopyRefused) as caught:
        read_copy(data)
    assert caught.value.code == "empty"


def test_s905_ac8_a_pile_of_tiny_parts_is_refused_unread(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(copy_reader, "MAX_PARTS", 10)
    monkeypatch.setattr(copy_reader.json, "loads", None)  # never reached
    with pytest.raises(CopyRefused) as caught:
        read_copy(b'{"x": [' + b"[]," * 10 + b"[]]}")
    assert caught.value.code == "broken_copy"


def test_s905_ac9_first_version_copy_restores() -> None:
    """The kept copy never changes. A later change that cannot read it must add a rule for old copies."""
    raw = json.loads(FIRST.read_bytes())["tables"]
    copy = read_copy(FIRST.read_bytes())
    assert raw
    for name, rows in raw.items():
        assert len(copy.rows[name]) == len(rows) == 2
    for name in copy.rows.keys() - raw.keys():
        assert copy.rows[name] == []  # added after the first version


def test_s905_ac9_missing_optional_is_unknown() -> None:
    copy = read_copy(edited(drop("accounts", "cash")))
    assert copy.rows["accounts"][0]["cash"] is None


def test_s905_ac9_a_worth_saved_before_reasons_reads_back() -> None:
    added = ("reason", "year_end", "split_factor")  # migration 0010

    def before(c: dict[str, Any]) -> None:
        row = c["tables"]["worth_ranges"][1]
        assert row["low"] is not None
        for name in added:
            row.pop(name)
        c["tables"]["worth_ranges"] = [row]

    (row,) = read_copy(edited(before)).rows["worth_ranges"]
    assert row["low"] is not None
    assert [row[name] for name in added] == [None] * 3


def test_s905_ac9_missing_table_is_empty() -> None:
    # A copy saved before S108 has no look backs; none of its other rows points to them.
    copy = read_copy(edited(lambda c: c["tables"].pop("look_backs")))
    assert copy.rows["look_backs"] == []
    assert copy.rows["whys"] != []
