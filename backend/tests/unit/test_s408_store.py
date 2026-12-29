"""S408-T4: asking and fetching without doubles, the answer, and time running out. Criteria: S408-AC5, AC9, AC10.

Companies and figures are made up.
"""

from __future__ import annotations

import json
import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect, select, text
from sqlalchemy.exc import IntegrityError

from alembic import command
from app.brain import lines_v1
from app.brain.answer_v1 import SCHEMA
from app.brain.banned import LIST_PATH
from app.models.genie import GenieReading
from app.records import genie
from app.records.genie_model import fits_model
from tests.api.library_town import hold, report, year
from tests.api.test_s404_holdings_route import Town, _town

BACKEND = Path(__file__).resolve().parents[2]
TODAY = date(2026, 12, 7)
NOW = datetime(2026, 12, 7, 12, tzinfo=UTC)
OUT = datetime(2026, 3, 20, 7, tzinfo=UTC)
MODEL = "qwen3:14b"
LINE = "The business earns from its own work."


@pytest.fixture()
def town() -> Iterator[Town]:
    t = _town()
    with t.client:
        yield t


def three(t: Town) -> dict[str, uuid.UUID]:
    """Pip, Plum and Pear each have a read report."""
    ids = hold(t, "Pip's Lemonade", "Plum Ferry", "Pear Mill")
    for n, company in enumerate(ids.values()):
        report(t, company, f"10{n}", OUT, year(date(2025, 12, 31)))
    return ids


def said(*strong: str, facts: list[int] | None = None) -> str:
    lines = [{"text": s, "facts": facts or [1]} for s in strong]
    return json.dumps({"strong": lines, "weak": [], "missing": [], "ask_next": []})


def ask_one(t: Town, company: uuid.UUID, now: datetime = NOW) -> str:
    with t.factory() as db:
        got = genie.ask_one(db, company, TODAY, now)
        db.commit()
        return got


def ask_all(t: Town, now: datetime = NOW) -> int:
    with t.factory() as db:
        got = genie.ask_all(db, TODAY, now)
        db.commit()
        return got


def fetch(t: Town, now: datetime = NOW) -> genie.Wish | None:
    with t.factory() as db:
        got = genie.next_wish(db, MODEL, now)
        db.commit()
        return got


def finish(t: Town, wish: uuid.UUID, answer: object, now: datetime = NOW) -> str:
    with t.factory() as db:
        got = genie.finish(db, wish, answer, now)
        db.commit()
        return got


def fail(t: Town, wish: uuid.UUID, reason: str, now: datetime = NOW) -> bool:
    with t.factory() as db:
        got = genie.fail(db, wish, reason, now)
        db.commit()
        return got


def studies(
    t: Town, now: datetime = NOW, today: date = TODAY
) -> dict[str, genie.Study]:
    with t.factory() as db:
        return {s.company.name: s for s in genie.studies(db, today, now)}


def rows(t: Town) -> list[GenieReading]:
    with t.factory() as db:
        return list(db.scalars(select(GenieReading).order_by(GenieReading.asked_at)))


def study(t: Town, company: uuid.UUID, now: datetime = NOW) -> None:
    assert ask_one(t, company, now) == "asked"
    wish = fetch(t, now)
    assert wish is not None
    assert finish(t, wish.id, said(LINE), now) == "ready"


# --- AC5: making a wish ---


def test_s408_ac5_all_asks_those_not_current_and_a_second_press_asks_nothing(
    town: Town,
) -> None:
    ids = three(town)
    study(town, ids["Pip's Lemonade"])
    assert ask_all(town) == 2
    assert ask_all(town) == 0
    waiting = [r for r in rows(town) if r.state == "asked"]
    assert {r.company_id for r in waiting} == {ids["Plum Ferry"], ids["Pear Mill"]}
    found = studies(town)
    assert found["Pip's Lemonade"].reading is not None
    assert found["Pip's Lemonade"].current
    assert [found[n].state for n in ("Plum Ferry", "Pear Mill")] == ["asked"] * 2
    assert found["Plum Ferry"].reading is None and not found["Plum Ferry"].current


def test_s408_ac5_one_skips_a_waiting_and_a_current_one(town: Town) -> None:
    ids = three(town)
    pip = ids["Pip's Lemonade"]
    assert ask_one(town, pip) == "asked"
    assert ask_one(town, pip) == "waiting"
    wish = fetch(town)
    assert wish is not None
    assert ask_one(town, pip) == "waiting"  # running counts too
    finish(town, wish.id, said(LINE))
    assert ask_one(town, pip) == "nothing_new"
    assert len(rows(town)) == 1


def test_s408_ac5_a_new_figure_makes_it_askable_again(town: Town) -> None:
    ids = three(town)
    pip = ids["Pip's Lemonade"]
    study(town, pip)
    report(
        town, pip, "200", OUT + timedelta(days=9), year(date(2025, 12, 31), cash="1")
    )
    assert not studies(town)["Pip's Lemonade"].current
    assert ask_one(town, pip, NOW + timedelta(minutes=1)) == "asked"


def test_s408_ac5_a_reading_with_no_strong_or_weak_line_is_not_current(
    town: Town,
) -> None:
    pip = three(town)["Pip's Lemonade"]
    assert ask_one(town, pip) == "asked"
    wish = fetch(town)
    assert wish is not None
    assert finish(town, wish.id, said("You should buy it.")) == "ready"
    found = studies(town)["Pip's Lemonade"]
    assert found.reading is not None and found.reading.left_out == 1
    assert not found.current
    assert ask_one(town, pip) == "asked"


def test_s408_ac5_who_cannot_be_studied(town: Town) -> None:
    ids = hold(town, "No Report Co", "Old Report Co")
    report(town, ids["Old Report Co"], "300", OUT, year(date(2023, 12, 31)))
    fund = hold(town, "A Fund", instrument_type="fund")["A Fund"]
    for company in (*ids.values(), fund):
        assert ask_one(town, company) == "cannot"
    assert ask_one(town, uuid.uuid4()) == "not_held"
    assert ask_all(town) == 0
    assert rows(town) == []
    found = studies(town)
    assert found["No Report Co"].shelf.state == "not_read"
    assert found["A Fund"].shelf.state == "fund"
    old = found["Old Report Co"]
    assert old.shelf.too_old and not old.studiable


def test_s408_ac5_past_18_months_a_reading_is_no_longer_current(town: Town) -> None:
    pip = three(town)["Pip's Lemonade"]
    study(town, pip)
    later = studies(town, today=date(2027, 8, 1))["Pip's Lemonade"]
    assert later.reading is not None and not later.current and not later.studiable


def test_s408_ac5_facts_and_hash_are_stored_and_nothing_else_is_unknown_zero(
    town: Town,
) -> None:
    pip = three(town)["Pip's Lemonade"]
    ask_one(town, pip)
    (row,) = rows(town)
    assert row.facts[0]["number"] == 1
    assert set(row.facts[0]) == {"number", "text", "known"}
    assert len(row.facts_hash) == 64
    assert (row.lines, row.left_out, row.model, row.started_at, row.finished_at) == (
        None,
    ) * 5
    assert (row.prompt_version, row.lines_version) == (
        lines_v1.PROMPT_VERSION,
        lines_v1.LINES_VERSION,
    )


def test_s408_ac5_facts_too_long_ask_nothing(
    town: Town, monkeypatch: pytest.MonkeyPatch
) -> None:
    pip = three(town)["Pip's Lemonade"]

    def refuse(facts: Any) -> Any:
        raise lines_v1.MessagesTooLong("long")

    monkeypatch.setattr(genie, "build_messages", refuse)
    assert ask_one(town, pip) == "cannot"
    assert rows(town) == []


def test_s408_ac5_no_banned_list_asks_nothing(
    town: Town, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    pip = three(town)["Pip's Lemonade"]
    assert LIST_PATH.exists()
    monkeypatch.setattr("app.brain.banned.LIST_PATH", tmp_path / "gone.txt")
    with pytest.raises(OSError):
        ask_one(town, pip)
    assert rows(town) == []


# --- AC9: waiting for the helper ---


def test_s408_ac9_waits_oldest_first_and_becomes_running(town: Town) -> None:
    ids = three(town)
    ask_one(town, ids["Plum Ferry"], NOW)
    ask_one(town, ids["Pip's Lemonade"], NOW + timedelta(seconds=1))
    later = NOW + timedelta(minutes=5)
    first = fetch(town, later)
    assert first is not None
    assert first.schema == SCHEMA
    assert [m["role"] for m in first.messages] == ["system", "user"]
    by_id = {r.id: r for r in rows(town)}
    row = by_id[first.id]
    assert (row.company_id, row.state, row.model) == (
        ids["Plum Ferry"],
        "running",
        MODEL,
    )
    assert row.started_at is not None
    second = fetch(town, later)
    assert second is not None and second.id != first.id
    assert fetch(town, later) is None


def test_s408_ac9_waits_two_helpers_never_take_one_wish(
    town: Town, monkeypatch: pytest.MonkeyPatch
) -> None:
    ids = three(town)
    ask_one(town, ids["Plum Ferry"], NOW)
    ask_one(town, ids["Pear Mill"], NOW + timedelta(seconds=1))
    real = genie.build_messages
    taken: list[genie.Wish | None] = []

    def another_helper_first(facts: Any) -> list[dict[str, str]]:
        if not taken:  # between this helper's look and its take
            taken.append(None)
            taken[0] = fetch(town)
        return real(facts)

    monkeypatch.setattr(genie, "build_messages", another_helper_first)
    mine = fetch(town)
    assert mine is not None and taken[0] is not None
    assert mine.id != taken[0].id


@pytest.mark.parametrize("model", ["", "a b", "evil.com", "x/y", "<b>", "m" * 70])
def test_s408_ac9_waits_an_odd_model_name_takes_nothing(town: Town, model: str) -> None:
    ask_one(town, three(town)["Pear Mill"])
    with town.factory() as db, pytest.raises(genie.BadModel):
        genie.next_wish(db, model, NOW)
    assert rows(town)[0].state == "asked"


@pytest.mark.parametrize(
    "model", ["sell-now", "sell_now", "BUY:latest", "qwen3:buy", "buy2", "act-now"]
)
def test_s408_ac9_waits_a_banned_word_is_not_a_model_name(model: str) -> None:
    assert not fits_model(model)


@pytest.mark.parametrize(
    "model", [MODEL, "llama3.2", "qwen2.5:7b-instruct-q4_K_M", "mistral:latest"]
)
def test_s408_ac9_waits_a_real_model_name_fits(model: str) -> None:
    assert fits_model(model)


def test_s408_ac9_waits_the_database_holds_one_waiting_wish_a_company(
    town: Town,
) -> None:
    ask_one(town, three(town)["Pear Mill"])
    (row,) = rows(town)
    with town.factory() as db, pytest.raises(IntegrityError):
        values = {
            c.name: getattr(row, c.name)
            for c in GenieReading.__table__.columns
            if c.name != "id"
        }
        db.add(GenieReading(**{**values, "state": "running"}))
        db.commit()


@pytest.mark.parametrize(
    ("state", "reason"),
    [("done", None), ("failed", None), ("failed", "tired"), ("asked", "timeout")],
)
def test_s408_ac9_waits_the_database_refuses_an_unknown_state_or_reason(
    town: Town, state: str, reason: str | None
) -> None:
    ask_one(town, three(town)["Pear Mill"])
    with town.factory() as db, pytest.raises(IntegrityError):
        db.execute(
            text("update genie_readings set state = :s, reason = :r"),
            {"s": state, "r": reason},
        )


# --- AC10: when it fails ---


def test_s408_ac10_fails_after_30_minutes_and_the_late_answer_is_dropped(
    town: Town,
) -> None:
    pip = three(town)["Pip's Lemonade"]
    ask_one(town, pip)
    wish = fetch(town)
    assert wish is not None
    on_time = NOW + timedelta(minutes=30)
    assert studies(town, on_time)["Pip's Lemonade"].state == "running"
    late = on_time + timedelta(seconds=1)
    found = studies(town, late)["Pip's Lemonade"]
    assert (found.state, found.reason) == ("failed", "timeout")
    assert rows(town)[0].state == "running"  # a read writes nothing
    assert finish(town, wish.id, said(LINE), late) == "refused"
    (row,) = rows(town)
    assert (row.state, row.reason, row.lines) == ("failed", "timeout", None)
    assert ask_one(town, pip, late) == "asked"


def test_s408_ac10_fails_a_late_row_does_not_block_a_press(town: Town) -> None:
    pip = three(town)["Pip's Lemonade"]
    ask_one(town, pip)
    fetch(town)
    assert ask_all(town, NOW + timedelta(minutes=31)) == 3
    assert [r.state for r in rows(town) if r.company_id == pip] == ["failed", "asked"]


def test_s408_ac10_fails_an_answer_just_in_time_is_kept(town: Town) -> None:
    ask_one(town, three(town)["Pip's Lemonade"])
    wish = fetch(town)
    assert wish is not None
    assert finish(town, wish.id, said(LINE), NOW + timedelta(minutes=30)) == "ready"


@pytest.mark.parametrize(
    "answer", ["", "not json", "[]", '{"strong": []}', None, 5, {"extra": 1}]
)
def test_s408_ac10_fails_another_shape(town: Town, answer: object) -> None:
    ask_one(town, three(town)["Pip's Lemonade"])
    wish = fetch(town)
    assert wish is not None
    assert finish(town, wish.id, answer) == "bad_shape"
    (row,) = rows(town)
    assert (row.state, row.reason, row.lines, row.left_out) == (
        "failed",
        "bad_shape",
        None,
        None,
    )
    assert row.finished_at is not None


@pytest.mark.parametrize(
    "reason", ["timeout", "ollama_failed", "cut_short", "bad_shape"]
)
def test_s408_ac10_fails_each_reason_and_older_readings_stay(
    town: Town, reason: str
) -> None:
    pip = three(town)["Pip's Lemonade"]
    study(town, pip)
    report(
        town, pip, "200", OUT + timedelta(days=9), year(date(2025, 12, 31), cash="1")
    )
    ask_one(town, pip, NOW + timedelta(minutes=1))
    wish = fetch(town)
    assert wish is not None
    assert fail(town, wish.id, reason)
    found = studies(town)["Pip's Lemonade"]
    assert (found.state, found.reason) == ("failed", reason)
    assert found.reading is not None and found.reading.answer.strong[0].text == LINE


@pytest.mark.parametrize("reason", ["restored", "no_model", "", "Ollama said: boom"])
def test_s408_ac10_fails_only_with_a_helpers_code(town: Town, reason: str) -> None:
    ask_one(town, three(town)["Pip's Lemonade"])
    wish = fetch(town)
    assert wish is not None
    assert not fail(town, wish.id, reason)
    assert rows(town)[0].state == "running"


def test_s408_ac10_fails_only_a_running_row_takes_an_answer(town: Town) -> None:
    ids = three(town)
    ask_one(town, ids["Pip's Lemonade"])
    (asked,) = rows(town)
    assert finish(town, asked.id, said(LINE)) == "refused"
    assert not fail(town, asked.id, "timeout")
    assert finish(town, uuid.uuid4(), said(LINE)) == "refused"
    wish = fetch(town)
    assert wish is not None
    assert finish(town, wish.id, said(LINE)) == "ready"
    assert finish(town, wish.id, said("Another line entirely.")) == "refused"
    assert not fail(town, wish.id, "timeout")
    assert rows(town)[0].lines["strong"][0]["text"] == LINE


# --- AC13: the lines are checked again on every read ---


def test_s408_ac13_a_newly_banned_word_is_hidden_and_counted(
    town: Town, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    pip = three(town)["Pip's Lemonade"]
    ask_one(town, pip)
    wish = fetch(town)
    assert wish is not None
    finish(town, wish.id, said(LINE, "The work is steady.", "You should buy it."))
    with town.factory() as db:
        first = genie.newest_reading(db, pip, TODAY)
    assert first is not None and first.current and first.left_out == 1
    assert [x.text for x in first.answer.strong] == [LINE, "The work is steady."]
    assert (first.model, first.made_at) == (MODEL, NOW)
    assert first.facts[0].number == 1

    newer = tmp_path / "banned.txt"
    newer.write_text(LIST_PATH.read_text(encoding="utf-8") + "\nsteady\n", "utf-8")
    monkeypatch.setattr("app.brain.banned.LIST_PATH", newer)
    with town.factory() as db:
        again = genie.newest_reading(db, pip, TODAY)
    assert again is not None and again.left_out == 2
    assert [x.text for x in again.answer.strong] == [LINE]
    assert rows(town)[0].left_out == 1  # a read writes nothing


def test_s408_ac13_no_reading_is_unknown(town: Town) -> None:
    pip = three(town)["Pip's Lemonade"]
    with town.factory() as db:
        assert genie.newest_reading(db, pip, TODAY) is None


# --- The migration ---


def test_s408_ac13_migration_0012_up_down_up(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.config import settings as settings_module

    url = f"sqlite:///{tmp_path / 'g.db'}"
    monkeypatch.setenv("DATABASE_URL", url)
    settings_module.get_settings.cache_clear()
    monkeypatch.chdir(BACKEND)
    cfg = Config(str(BACKEND / "alembic.ini"))

    def columns() -> dict[str, bool]:
        engine = create_engine(url)
        if "genie_readings" not in inspect(engine).get_table_names():
            return {}
        return {
            c["name"]: c["nullable"]
            for c in inspect(engine).get_columns("genie_readings")
        }

    try:
        command.upgrade(cfg, "0012")
        want = {c.name: c.nullable for c in GenieReading.__table__.columns}
        assert columns() == want
        index = inspect(create_engine(url)).get_indexes("genie_readings")
        assert [i["name"] for i in index] == ["uq_genie_readings_waiting"]
        command.downgrade(cfg, "0011")
        assert columns() == {}
        command.upgrade(cfg, "0012")
        assert columns() == want
    finally:
        settings_module.get_settings.cache_clear()
