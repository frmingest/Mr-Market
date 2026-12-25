"""S112-T2: `GET /api/marks`. Criteria: S112-AC1 and AC8 at the API.

TestClient, in-memory SQLite, sockets refused, a clock that starts on 2026-12-07. Companies and figures are made up.
"""

from __future__ import annotations

import json
import logging
import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from typing import get_args

import pytest

from app.engine.tables import returns_record_v1 as t
from app.engine.world_rules.returns_record_v1 import report_is_new, tier_of
from app.facts.filings.extraction.ifrs_statement import read_statement
from app.facts.filings.extraction.ix_document import read_report
from app.facts.filings.worth_store import filed_years, filed_years_of
from app.records import marks_read
from app.schemas.marks_v1 import Reason
from app.world.sample_marks import MARKS_FILE, sample_marks
from app.world.sample_town import load_sample_town
from tests.api.library_town import hold, report
from tests.api.market_town import follow
from tests.api.marks_town import (
    OUT,
    TODAY,
    URL,
    five,
    marks,
    tower,
    year,
)
from tests.api.test_s404_holdings_route import Town, _town
from tests.integration.newsweb_town import page
from tests.integration.price_job_helpers import no_outside_call
from tests.ix_report import num
from tests.statement_watch import StatementWatcher

__all__ = ["no_outside_call"]  # autouse fixture: sockets refused

PIP = "Pip's Lemonade"
NONE = {"good_years": None, "years": None, "hurdle": None}


@pytest.fixture()
def town() -> Iterator[Town]:
    t_ = _town()
    with t_.client:
        yield t_


def pip(town: Town, **said: str | None) -> uuid.UUID:
    return hold(town, PIP, **said)[PIP]


def days_ago(age: int) -> datetime:
    return datetime(2026, 12, 7, 7, tzinfo=UTC) - timedelta(days=age)


# S112-AC1 ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("age", "new"), [(0, True), (30, True), (31, False), (-1, False)]
)
def test_s112_ac1_a_report_brings_a_raven_for_30_days(
    town: Town, age: int, new: bool
) -> None:
    c = pip(town)
    report(town, c, "500", days_ago(age), year(2025))
    published = str(TODAY - timedelta(days=age))
    assert tower(town, c)["report"] == {"published_on": published, "new": new}


def test_s112_ac1_the_publishing_day_is_oslos(town: Town) -> None:
    c = pip(town)
    report(town, c, "500", datetime(2026, 11, 6, 23, 30, tzinfo=UTC), year(2025))
    assert tower(town, c)["report"] == {"published_on": "2026-11-07", "new": True}
    town.clock.now = datetime(2026, 12, 7, 23, 30, tzinfo=UTC)  # the 8th in Oslo
    assert tower(town, c)["report"] == {"published_on": "2026-11-07", "new": False}


def test_s112_ac1_a_refused_report_brings_no_raven(town: Town) -> None:
    c = pip(town)
    report(town, c, "500", days_ago(2))
    assert tower(town, c)["report"] is None
    report(town, c, "400", days_ago(200), year(2025))
    assert tower(town, c)["report"] == {"published_on": "2026-05-21", "new": False}


def test_s112_ac1_an_old_report_read_late_brings_no_raven(town: Town) -> None:
    c = pip(town)
    report(town, c, "500", days_ago(100), year(2025))
    report(town, c, "400", days_ago(465), year(2024))  # read after it
    assert tower(town, c)["report"] == {"published_on": "2026-08-29", "new": False}


# The returns record at the API --------------------------------------------------------------


def test_s112_ac1_one_tower_for_each_held_company_in_name_order(town: Town) -> None:
    ids = hold(town, "Zebra Socks", PIP, "apple Carts")
    follow(town)  # a followed company is not held
    report(town, ids[PIP], "500", days_ago(3), *five(operating_profit="199.99"))
    body = marks(town)
    assert (body["rules_version"], body["as_of"]) == ("returns_record_v1", str(TODAY))
    assert [x["id"] for x in body["towers"]] == [
        str(ids[n]) for n in ("apple Carts", PIP, "Zebra Socks")
    ]
    assert body["towers"][1] == {
        "id": str(ids[PIP]),
        "report": {"published_on": "2026-12-04", "new": True},
        "returns": {
            "tier": "mixed",
            "good_years": 4,
            "years": 5,
            "hurdle": "0.10",
            "reason": None,
            "year_end": "2025-12-31",
        },
    }
    assert body["towers"][0]["report"] is None
    assert body["towers"][0]["returns"] == {
        "tier": "unknown",
        "reason": "no_report",
        "year_end": None,
        **NONE,
    }


@pytest.mark.parametrize(
    ("stored", "tier", "reason"),
    [
        ({"instrument_type": "equity_fund"}, "not_applicable", "fund"),
        ({"sector": "Financials"}, "not_applicable", "bank"),
        ({}, "strong", None),
    ],
)
def test_s112_ac1_the_stored_type_and_sector_count(
    town: Town, stored: dict[str, str], tier: str, reason: str | None
) -> None:
    c = pip(town, **stored)
    report(town, c, "500", OUT, *five())
    got = tower(town, c)["returns"]
    assert (got["tier"], got["reason"]) == (tier, reason)
    assert (got["good_years"] is None) == (reason is not None)


def test_s112_ac1_from_a_report_file_to_the_tower(town: Town) -> None:
    """The reader's line names are the rule's: 100 less tax at 10 of 60 on 780 is good, 70 is not."""
    c = pip(town)
    years = (2025, 2024, 2023, 2022, 2021)
    tax = "".join(
        num("ifrs-full:IncomeTaxExpenseContinuingOperations", "10", ctx=f"y{y}")
        for y in years
    )
    content = read_report(page(*years, more=tax, profit=100))
    report(
        town,
        c,
        "500",
        OUT,
        *(read_statement(content, date(y, 12, 31)) for y in years),
    )
    got = tower(town, c)["returns"]
    assert (got["tier"], got["good_years"], got["reason"]) == ("thin", 1, None)


def test_s112_ac1_the_batched_reader_agrees_with_s503s(town: Town) -> None:
    ids = hold(town, PIP, "DEMO-1", "Made Up One")
    report(town, ids[PIP], "400", days_ago(400), year(2024, cash="11"), year(2023))
    report(town, ids[PIP], "500", days_ago(30), year(2025), year(2024, cash="22"))
    report(town, ids["DEMO-1"], "600", days_ago(90), year(2025, bank=True))
    report(town, ids["DEMO-1"], "601", days_ago(9))  # refused
    with town.factory() as db:
        together = filed_years_of(db, list(ids.values()))
        for company in ids.values():
            assert together.get(company, []) == filed_years(db, company)
        assert [y.lines["cash"].value for y in together[ids[PIP]]] == [0, 22, 0]


def test_s112_ac1_a_fixed_handful_of_queries(town: Town) -> None:
    def queries() -> int:
        with (
            town.factory() as db,
            StatementWatcher(db.get_bind()) as watched,  # type: ignore[arg-type]
        ):
            marks(town)
            return watched.statements

    report(town, pip(town), "500", OUT, *five())
    one = queries()
    ids = hold(town, PIP + " too", "DEMO-1", "Made Up One")
    for n, company in enumerate(ids.values()):
        report(town, company, str(600 + n), OUT, *five())
    assert len(marks(town)["towers"]) == 4
    assert queries() == one


def test_s112_ac1_the_schema_and_the_rule_have_the_same_words() -> None:
    assert get_args(Reason) == t.REASONS


# S112-AC8 ---------------------------------------------------------------------------------


def test_s112_ac8_no_session_is_refused() -> None:
    for sample in (False, True):
        out = _town(sample=sample, signed=False)
        with out.client:
            r = out.client.get(URL)
            assert r.status_code == 401
            assert "towers" not in r.text


def test_s112_ac8_real_marks_write_nothing(town: Town) -> None:
    report(town, pip(town), "500", OUT, *five())
    before = town.dump()
    with town.factory() as db, StatementWatcher(db.get_bind()):  # type: ignore[arg-type]
        assert len(marks(town)["towers"]) == 1
    assert town.dump() == before


def test_s112_ac8_no_company_name_in_the_logs(
    town: Town, caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    report(town, pip(town), "500", OUT, *five())

    def broken(*_: object, **__: object) -> None:
        raise RuntimeError(PIP)

    with caplog.at_level(logging.DEBUG):
        marks(town)
        monkeypatch.setattr(marks_read, "held_quantities", broken)
        r = town.client.get(URL)
        assert (r.status_code, r.json()) == (500, {"error": "failed"})
        assert r.headers["cache-control"] == "no-store"
    said = "\n".join(r.getMessage() for r in caplog.records)
    assert "marks: failed RuntimeError" in said
    assert "Pip" not in said


def test_s112_ac8_sample_marks_read_no_table_and_ignore_the_clock() -> None:
    sample = _town(sample=True)
    with (
        sample.client,
        sample.factory() as db,
        StatementWatcher(db.get_bind(), reads=True),  # type: ignore[arg-type]
    ):
        first = marks(sample)  # the town's clock is past the file's own day
    assert first == sample_marks().model_dump(mode="json")
    assert first["as_of"] == str(load_sample_town().as_of)


def test_s112_ac8_sample_marks_are_the_sample_towns_towers() -> None:
    town_ = load_sample_town()
    by_name = sorted(town_.companies, key=lambda c: (c.name.casefold(), c.id))
    made = sample_marks()
    assert [x.id for x in made.towers] == [c.id for c in by_name]
    stored = json.loads(MARKS_FILE.read_text(encoding="utf-8"))
    assert sorted(x["id"] for x in stored["towers"]) == sorted(
        c.id for c in town_.companies
    )


def test_s112_ac8_sample_marks_have_one_raven_and_every_kind_of_ring() -> None:
    made = sample_marks()
    towers = {x.id: x for x in made.towers}
    ravens = [x for x in made.towers if x.report and x.report.new]
    assert [x.id for x in ravens] == ["pip"]
    for x in made.towers:
        if x.report:
            assert x.report.new is report_is_new(x.report.published_on, made.as_of)
            assert x.report.published_on <= made.as_of
        if x.returns.good_years is not None:
            assert x.returns.tier == tier_of(x.returns.good_years)
    assert {x.returns.tier for x in made.towers} == {
        "strong",
        "mixed",
        "thin",
        "unknown",
        "not_applicable",
    }
    assert {towers["wstg"].returns.reason, towers["rvhm"].returns.reason} == {
        "fund",
        "bank",
    }
    for c in load_sample_town().companies:  # the two files tell one story
        got = towers[c.id].returns
        assert (got.reason == "fund") == (c.instrument_type != "stock")
        assert (got.reason == "bank") == (c.sector == "Financials")
