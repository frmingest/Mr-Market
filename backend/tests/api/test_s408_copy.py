"""S408-T4: readings are saved, deleted and brought back with his data (S408-AC13). Made-up rows only."""

from __future__ import annotations

import json
from collections.abc import Iterator
from typing import Any

import pytest
from sqlalchemy import select

from app.models.genie import GenieReading
from app.records import genie
from app.records.my_data.copy_reader import CopyRefused, read_copy
from app.records.my_data.copy_writer import write_copy
from tests.my_data_helpers import OCTETS, START, URL, Town, all_rows, fill, open_town

CONFIRM = URL + "?confirm=true"


@pytest.fixture()
def town() -> Iterator[Town]:
    with open_town() as t:
        yield t


def readings(t: Town) -> list[GenieReading]:
    with t.factory() as db:
        return list(db.scalars(select(GenieReading)))


def edited(**values: Any) -> bytes:
    copy = json.loads(write_copy(all_rows(), START))
    copy["tables"]["genie_readings"][0].update(values)
    return json.dumps(copy).encode()


@pytest.mark.parametrize("state", ["asked", "running"])
def test_s408_ac13_copy_delete_back_a_waiting_wish_comes_back_stopped(
    town: Town, state: str
) -> None:
    fill(town.factory)
    with town.factory() as db:
        row = db.scalars(
            select(GenieReading).where(GenieReading.state == "failed")
        ).one()
        row.state, row.reason = state, None
        waiting = row.id
        db.commit()
    copy = town.client.get(URL)
    assert len(copy.json()["tables"]["genie_readings"]) == 2
    assert town.client.delete(CONFIRM).status_code == 200
    assert readings(town) == []
    # A late answer after the delete is thrown away.
    with town.factory() as db:
        assert genie.finish(db, waiting, "{}", START) == "refused"
        assert not genie.fail(db, waiting, "timeout", START)
        db.commit()
    assert readings(town) == []
    r = town.client.post(CONFIRM, content=copy.content, headers=OCTETS)
    assert (r.status_code, r.json()["outcome"]) == (200, "restored")
    back = {x.id: x for x in readings(town)}
    assert (back[waiting].state, back[waiting].reason) == ("failed", "restored")
    assert sorted(x.state for x in back.values()) == ["failed", "ready"]
    with town.factory() as db:  # never sent
        assert genie.next_wish(db, "qwen3:14b", START) is None


def test_s408_ac13_copy_two_waiting_rows_of_one_company_both_come_back_stopped() -> (
    None
):
    rows = all_rows()
    for row in rows["genie_readings"]:
        row.update(state="asked", reason=None, lines=None, left_out=None)
        row["company_id"] = rows["genie_readings"][0]["company_id"]
    got = read_copy(write_copy(rows, START)).rows["genie_readings"]
    assert [(r["state"], r["reason"]) for r in got] == [("failed", "restored")] * 2


def fact(**other: Any) -> dict[str, Any]:
    return {"number": 1, "text": "Cash: 5 NOK", "known": True, **other}


def said(**line: Any) -> dict[str, Any]:
    strong = [{"text": "It holds cash.", "facts": [1], **line}]
    return {"strong": strong, "weak": [], "missing": [], "ask_next": []}


BROKEN: dict[str, dict[str, Any]] = {
    "unknown_state": {"state": "done"},
    "unknown_reason": {"state": "failed", "reason": "tired"},
    "failed_without_reason": {"state": "failed"},
    "ready_with_reason": {"reason": "timeout"},
    "ready_without_lines": {"lines": None},
    "ready_without_count": {"left_out": None},
    "ready_without_model": {"model": None},
    "ready_without_day": {"finished_at": None},
    "count_below_zero": {"left_out": -1},
    "waiting_with_lines": {"state": "asked"},
    "model_is_a_link": {"model": "evil.com/x"},
    "model_is_markup": {"model": "<b>"},
    "model_is_banned": {"model": "sell-now"},
    "hash_is_a_word": {"facts_hash": "x"},
    "version_is_markup": {"prompt_version": "<i>"},
    "lines_version_is_markup": {"lines_version": "<i>"},
    "facts_are_a_word": {"facts": "x"},
    "facts_are_none": {"facts": None},
    "no_facts": {"facts": []},
    "fact_extra_field": {"facts": [fact(x=1)]},
    "fact_number_from_two": {"facts": [fact(number=2)]},
    "fact_number_is_true": {"facts": [fact(number=True)]},
    "fact_known_is_a_word": {"facts": [fact(known="yes")]},
    "fact_text_is_a_link": {"facts": [fact(text="see www.example.com")]},
    "fact_text_is_markup": {"facts": [fact(text="<script>x</script>")]},
    "lines_are_a_list": {"lines": []},
    "lines_part_missing": {"lines": {"strong": []}},
    "lines_extra_part": {"lines": {**said(), "more": []}},
    "seven_lines": {"lines": {**said(), "strong": said()["strong"] * 7}},
    "line_extra_field": {"lines": said(url="x")},
    "line_is_a_link": {"lines": said(text="Read https://example.com")},
    "line_is_markup": {"lines": said(text="<img src=x>")},
    "line_is_markdown": {"lines": said(text="[here](x)")},
    "line_is_an_entity": {"lines": said(text="a &lt; b")},
    "line_too_long": {"lines": said(text="a" * 241)},
}


@pytest.mark.parametrize("case", BROKEN)
def test_s408_ac13_copy_malformed_is_refused_whole(town: Town, case: str) -> None:
    before = town.dump()
    data = edited(**BROKEN[case])
    with pytest.raises(CopyRefused) as caught:
        read_copy(data)
    assert caught.value.code == "broken_copy"
    r = town.client.post(CONFIRM, content=data, headers=OCTETS)
    assert r.json() == {"error": "broken_copy"}
    assert town.dump() == before


def test_s408_ac13_copy_a_line_with_a_newly_banned_word_still_comes_back() -> None:
    """AC7 hides it on read; the copy is not broken."""
    got = read_copy(edited(lines=said(text="You should buy it.")))
    assert got.rows["genie_readings"][0]["lines"] is not None


def test_s408_ac13_copy_saved_before_the_genie_restores_empty() -> None:
    copy = json.loads(write_copy(all_rows(), START))
    del copy["tables"]["genie_readings"]
    assert read_copy(json.dumps(copy).encode()).rows["genie_readings"] == []


def test_s408_ac13_copy_real_facts_pass_the_copy_rules() -> None:
    """Every kind of sentence the facts builder writes is one a copy may hold."""
    from app.brain.facts_v1 import REASON_WORDS
    from app.records.my_data.copy_reader import fact_text_ok

    for words in REASON_WORDS.values():
        assert fact_text_ok(f"Returns record to 2025-12-31: not known. {words}")
    for text in (
        "Returns record to 2025-12-31: 4 of 5 years returned 10% or better",
        "Profit to the owners, year to 2025-12-31: -0.95 million NOK",
        "Everything it has, 2024-12-31 to 2025-12-31, NOK: up",
        "Bank or insurer, year to 2025-12-31: not known",
        "No returns record for a fund",
    ):
        assert fact_text_ok(text), text
