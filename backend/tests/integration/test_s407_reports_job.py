"""S407-T6: the weekend job on throw-away SQLite with a fake Newsweb. No network, made-up names only (D-009).

Criteria: S407-AC1, AC5, AC8, AC9 and AC17. Failures, hostile files and logs: test_s407_reports_job_failures.py.
"""

from __future__ import annotations

import logging
import os
import tempfile
from datetime import date
from decimal import Decimal
from hashlib import sha256
from pathlib import Path

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.jobs import __main__ as jobs_main
from app.jobs import reports_weekly
from app.models.filings import Filing, FilingLine
from app.models.world_facts import FinancialFact
from tests.integration.newsweb_town import (
    AMERICAN,
    DEMO1,
    DEMO2,
    NO_SYMBOL,
    PIP,
    SATURDAY,
    SUNDAY,
    Listed,
    Newsweb,
    hold,
    job_rows,
    packed,
    page,
    run,
    wall,
)
from tests.integration.price_job_helpers import count, factory, no_outside_call

__all__ = ["factory", "no_outside_call"]  # fixtures used by name

SPRING = date(2026, 4, 17)
PACKAGE = packed(page(2025, 2024))
BRICK = "net debt is 1.8x EBITDA (brick: up to 2.5x); interest cover is 7x (3x or more)"


def one_report() -> Newsweb:
    return Newsweb([Listed(500, "PIP", SPRING, PACKAGE)])


def test_s407_ac1_report_becomes_lines_once(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP)
    newsweb = one_report()
    assert run(factory, newsweb) == 0
    with factory() as s:
        filing = s.scalars(select(Filing)).one()
        assert (filing.message_id, filing.outcome) == ("500", "read")
        assert filing.url == "https://newsweb.oslobors.no/message/500"
        assert filing.published_at.isoformat().startswith("2026-04-17T07:30")
        assert filing.sha256 == sha256(PACKAGE).hexdigest()
        assert filing.year_end == date(2025, 12, 31)
        lines = {(x.year_end.year, x.line): x for x in s.scalars(select(FilingLine))}
        for year in (2025, 2024):
            assert lines[year, "borrowings"].value == Decimal(230_000_000)
            assert lines[year, "borrowings"].currency == "NOK"
        facts = {
            (f.as_of.year, f.kind): f.value for f in s.scalars(select(FinancialFact))
        }
        for year in (2025, 2024):
            assert facts[year, "net_debt"] == Decimal(180_000_000)
            assert facts[year, "ebitda"] == Decimal(100_000_000)
            assert facts[year, "interest_cover"] == Decimal(7)
    before = (count(factory, FilingLine), count(factory, FinancialFact))
    assert run(factory, newsweb, SUNDAY) == 0
    assert (count(factory, FilingLine), count(factory, FinancialFact)) == before
    assert count(factory, Filing) == 1
    shown = wall(factory, "Pip's Lemonade")
    assert (shown.value, shown.reason) == ("brick", BRICK)
    assert shown.as_of == date(2025, 12, 31)


def test_s407_ac1_no_file_left(
    factory: sessionmaker[Session], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Nothing is written to disk, and no title, text or file reaches the database."""
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    monkeypatch.chdir(tmp_path)
    hold(factory, PIP)
    newsweb = one_report()
    newsweb.reports[0].title = "Annual report with a Telling Title"
    assert run(factory, newsweb) == 0
    assert os.listdir(tmp_path) == []
    with factory() as s:
        for model in (Filing, FilingLine, FinancialFact):
            for row in s.scalars(select(model)):
                stored = [getattr(row, c.key) for c in model.__table__.columns]
                assert not any(isinstance(v, bytes) for v in stored)
                texts = " ".join(v for v in stored if isinstance(v, str))
                assert "Telling" not in texts and "made-up report" not in texts


def test_s407_ac1_the_day_is_run_once(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture
) -> None:
    hold(factory, PIP)
    newsweb = one_report()
    assert run(factory, newsweb) == 0
    asked = len(newsweb.asked)
    with caplog.at_level(logging.INFO):
        assert run(factory, newsweb, SATURDAY.replace(hour=9)) == 0
    assert len(newsweb.asked) == asked
    assert "already started today" in caplog.text
    (row,) = job_rows(factory)
    assert (row.job, row.day, row.slot) == (
        "reports-weekly",
        date(2026, 5, 2),
        "weekend",
    )
    assert run(factory, newsweb, SUNDAY) == 0
    assert len(job_rows(factory)) == 2


def test_s407_ac1_the_command_line_starts_reports_weekly(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[tuple[object, ...]] = []
    monkeypatch.setattr(reports_weekly, "run", lambda *a: seen.append(a) or 0)
    assert jobs_main.main(["reports-weekly"]) == 0
    assert len(seen) == 1 and len(seen[0]) == 3


def test_s407_ac5_the_new_year_without_depreciation(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP)
    file = packed(page(2025, 2024, leave_out="Depreciation"))
    assert run(factory, Newsweb([Listed(500, "PIP", SPRING, file)])) == 0
    shown = wall(factory, "Pip's Lemonade")
    assert (shown.value, shown.reason) == ("unsurveyed", "EBITDA not stored")


def test_s407_ac8_newest_report_wins(factory: sessionmaker[Session]) -> None:
    """2025's report restates 2024; then a corrected one speaks for both years."""
    hold(factory, PIP)
    newsweb = Newsweb(
        [
            Listed(
                400,
                "PIP",
                date(2025, 4, 10),
                packed(page(2024, 2023, profit=40)),
            ),
            Listed(500, "PIP", SPRING, PACKAGE),
        ]
    )
    assert run(factory, newsweb) == 0

    def ebitda() -> dict[int, tuple[int, str]]:
        with factory() as s:
            facts = s.scalars(
                select(FinancialFact).where(FinancialFact.kind == "ebitda")
            )
            return {f.as_of.year: (int(f.value) // 10**6, f.source) for f in facts}

    assert ebitda() == {
        2025: (100, "newsweb:500"),
        2024: (100, "newsweb:500"),  # restated: the older report said 70
        2023: (100, "newsweb:400"),
    }
    corrected = packed(page(2025, 2024, profit=20))
    newsweb.reports.append(Listed(501, "PIP", date(2026, 4, 30), corrected))
    assert run(factory, newsweb, SUNDAY) == 0
    assert ebitda()[2025] == (50, "newsweb:501")
    assert ebitda()[2024] == (100, "newsweb:501")
    with factory() as s:
        kept = s.execute(
            select(Filing.message_id, FilingLine.value)
            .join(FilingLine, FilingLine.filing_id == Filing.id)
            .where(
                FilingLine.line == "operating_profit",
                FilingLine.year_end == date(2024, 12, 31),
            )
        )
        assert {m: int(v) // 10**6 for m, v in kept} == {
            "400": 40,
            "500": 70,
            "501": 70,
        }


def test_s407_ac9_newest_four_then_no_download(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP)
    newsweb = Newsweb(
        [
            Listed(100 + y, "PIP", date(y, 4, 10), packed(page(y - 1, y - 2)))
            for y in range(2021, 2027)
        ]
    )
    half_year = newsweb.reports[-1]  # filed as a half-year report: its title tells
    half_year.category, half_year.title = 1002, "PIP: Årsrapport 2025"
    assert run(factory, newsweb) == 0
    assert newsweb.downloads() == [2126, 2125, 2124, 2123]
    assert run(factory, newsweb, SUNDAY) == 0
    assert len(newsweb.downloads()) == 4, "the second run downloads nothing"
    assert job_rows(factory)[1].counts["read"] == 1


def test_s407_ac17_who_is_asked(factory: sessionmaker[Session]) -> None:
    hold(factory, DEMO1, DEMO2)
    hold(factory, PIP, DEMO1, AMERICAN, NO_SYMBOL, funds=("DEMO1",))
    newsweb = one_report()  # DEMO2 is no longer held
    looked: list[str] = []
    assert run(factory, newsweb, lookup=lambda s: looked.append(s)) == 0
    assert newsweb.signs() == {"PIP"}
    # Yahoo may be asked for a business (S323): a US symbol too, never the fund.
    assert sorted(looked) == ["DEMO-3", "PIP.OL"]
    (row,) = job_rows(factory)
    assert row.counts == {
        "companies": 4,
        "fund": 1,
        "not_asked": 2,
        "no_report": 0,
        "read": 1,
        "refused": 0,
        "failed": 0,
        "reports_stored": 1,
        "reports_refused": 0,
        "worth_ranges": 0,
        "worth_reasons": 4,
        "worth_not_judged": 0,
        "business_asked": 2,
        "business_stored": 0,
        "business_failed": 0,
    }
    for name in ("Made Up Three", "Made Up Four"):
        assert wall(factory, name).reason == "no yearly report read yet"


def test_s407_ac17_nobody_to_ask_calls_nothing(factory: sessionmaker[Session]) -> None:
    hold(factory, AMERICAN)
    newsweb = one_report()
    assert run(factory, newsweb) == 0
    assert newsweb.asked == []
    assert job_rows(factory)[0].outcome == "ok"
