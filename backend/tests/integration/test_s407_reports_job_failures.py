"""S407-T6: what the weekend job does when Newsweb fails or a file is hostile, and what it logs.

Criteria: S407-AC10, AC12, AC14 and AC15. A fake Newsweb, no network, made-up names only (D-009).
"""

from __future__ import annotations

import logging
import re
from collections.abc import Callable
from datetime import date
from pathlib import Path

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.facts.filings import store
from app.facts.filings.extraction import ix_package
from app.jobs import reports_weekly
from app.models.filings import Filing, FilingLine
from app.models.prices import JobRun
from app.models.world_facts import FinancialFact
from app.providers import newsweb_filing_provider
from tests.integration.newsweb_town import (
    AMERICAN,
    DEMO1,
    PIP,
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
from tests.integration.price_job_helpers import (
    SAMPLE,
    count,
    factory,
    no_outside_call,
)
from tests.ix_report import report

__all__ = ["factory", "no_outside_call"]  # fixtures used by name

ROOT = Path(__file__).resolve().parents[3]
SPRING = date(2026, 4, 17)
GOOD = packed(page(2025, 2024))
OLDER = packed(page(2024, 2023))


# S407-AC10 --------------------------------------------------------------------------------


def test_s407_ac10_one_failure(factory: sessionmaker[Session]) -> None:
    """Newsweb fails for PIP alone: DEMO1 is stored, PIP keeps its older wall, and Sunday tries again."""
    hold(factory, PIP, DEMO1)
    newsweb = Newsweb([Listed(400, "PIP", date(2025, 4, 10), OLDER)])
    assert run(factory, newsweb) == 0
    newsweb.reports += [
        Listed(500, "PIP", SPRING, GOOD),
        Listed(501, "DEMO1", SPRING, GOOD),
    ]
    newsweb.down_for = {"PIP"}
    assert run(factory, newsweb, SUNDAY) == 0, "one of two is no failed run"
    row = job_rows(factory)[1]
    assert (row.outcome, row.counts["failed"], row.counts["read"]) == ("ok", 1, 1)
    assert wall(factory, "Made Up One").as_of == date(2025, 12, 31)
    kept = wall(factory, "Pip's Lemonade")
    assert (kept.value, kept.as_of) == ("brick", date(2024, 12, 31))
    newsweb.down_for = set()
    assert run(factory, newsweb, SUNDAY.replace(day=9)) == 0
    assert wall(factory, "Pip's Lemonade").as_of == date(2025, 12, 31)


def test_s407_ac10_all_fail(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP, DEMO1, AMERICAN)
    newsweb = Newsweb([Listed(400, "PIP", date(2025, 4, 10), OLDER)])
    assert run(factory, newsweb) == 0
    before = [count(factory, m) for m in (Filing, FilingLine, FinancialFact)]
    newsweb.reports.append(Listed(500, "PIP", SPRING, GOOD))
    newsweb.down_for = {"PIP", "DEMO1"}
    assert run(factory, newsweb, SUNDAY) == 1
    assert [count(factory, m) for m in (Filing, FilingLine, FinancialFact)] == before
    row = job_rows(factory)[1]
    assert row.outcome == "failed"
    assert row.counts["errors.NewswebFilingUnavailableError"] == 2


def test_s407_ac10_one_report_fails_the_others_are_stored(
    factory: sessionmaker[Session],
) -> None:
    """The company still counts as failed: its newest figures are not known."""
    hold(factory, PIP, DEMO1)
    newsweb = Newsweb(
        [
            Listed(500, "PIP", SPRING, GOOD),
            Listed(400, "PIP", date(2025, 4, 10), OLDER),
        ],
        broken={500},
    )
    assert run(factory, newsweb) == 0
    counts = job_rows(factory)[0].counts
    assert (counts["failed"], counts["no_report"]) == (1, 1)
    assert counts["reports_stored"] == 1
    newsweb.broken = set()
    assert run(factory, newsweb, SUNDAY) == 0
    assert newsweb.downloads() == [400, 500], "only the missing one is asked for again"


def test_s407_ac10_reports_that_vanish_are_a_failure(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP)
    newsweb = Newsweb([Listed(500, "PIP", SPRING, GOOD)])
    assert run(factory, newsweb) == 0
    newsweb.reports.clear()
    assert run(factory, newsweb, SUNDAY) == 1
    assert job_rows(factory)[1].counts["errors.ReportsGoneError"] == 1
    assert wall(factory, "Pip's Lemonade").value == "brick", "the older wall stays"


def test_s407_ac10_a_report_that_cannot_be_stored_leaves_nothing_of_itself(
    factory: sessionmaker[Session], monkeypatch: pytest.MonkeyPatch
) -> None:
    hold(factory, PIP, DEMO1)
    newsweb = Newsweb(
        [Listed(500, "PIP", SPRING, GOOD), Listed(501, "DEMO1", SPRING, GOOD)]
    )
    write, broken = store._write_wall, []

    def breaks_once(*args: object) -> None:
        if not broken:
            broken.append(1)
            raise RuntimeError("the disk is full")
        write(*args)  # type: ignore[arg-type]

    monkeypatch.setattr(store, "_write_wall", breaks_once)
    assert run(factory, newsweb) == 0
    assert count(factory, Filing) == 1, "the broken one is rolled back whole"
    assert job_rows(factory)[0].counts["errors.RuntimeError"] == 1
    assert run(factory, newsweb, SUNDAY) == 0
    assert count(factory, Filing) == 2


def test_s407_ac10_no_database_is_a_failure(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture
) -> None:
    newsweb = Newsweb()
    assert run(None, newsweb) == 1

    def broken() -> Session:
        raise ConnectionError("postgres://owner:word@host")

    assert run(broken, newsweb) == 1
    assert newsweb.asked == []
    assert "ConnectionError" in caplog.text and "postgres" not in caplog.text


# S407-AC12 --------------------------------------------------------------------------------

ENTITY = (
    '<!DOCTYPE html [<!ENTITY out SYSTEM "https://example.invalid/evil">'
    '<!ENTITY file SYSTEM "file:///etc/passwd">]>'
)


def stored_text(factory: sessionmaker[Session]) -> str:
    """Every value the job may have written, as text."""
    tables = (Filing, FilingLine, FinancialFact, JobRun)
    with factory() as s:
        rows = [row for t in tables for row in s.execute(select(t.__table__))]
    return " ".join(str(value) for row in rows for value in row)


HOSTILE: dict[str, Callable[[], Listed]] = {
    "not a zip": lambda: Listed(500, "PIP", SPRING, b"not a zip at all"),
    "a download past the limit": lambda: Listed(500, "PIP", SPRING, b"x" * 9_000_000),
    "an unpacked file past the limit": lambda: Listed(
        500, "PIP", SPRING, packed(b" " * 9_000_000)
    ),
    "another issuer's": lambda: Listed(500, "PIP", SPRING, GOOD, says_sign="DEMO1"),
    "only a PDF": lambda: Listed(500, "PIP", SPRING, b"%PDF", name="b.pdf"),
    "nothing tagged": lambda: Listed(
        500, "PIP", SPRING, packed(report("<p>Net debt 0</p>", contexts=""))
    ),
}


@pytest.fixture()
def small_limits(monkeypatch: pytest.MonkeyPatch) -> None:
    """8 MB in place of 150: the same stop, tested without the weight."""
    limit = 8_000_000
    init = newsweb_filing_provider.NewswebFilingProvider.__init__
    monkeypatch.setitem(init.__kwdefaults__, "max_file_bytes", limit)
    monkeypatch.setattr(ix_package.unpack_report, "__defaults__", (limit,))


@pytest.mark.parametrize("make", HOSTILE.values(), ids=HOSTILE.keys())
@pytest.mark.usefixtures("small_limits")
def test_s407_ac12_refused_not_fetched_again(
    factory: sessionmaker[Session],
    monkeypatch: pytest.MonkeyPatch,
    make: Callable[[], Listed],
) -> None:
    hold(factory, PIP)
    newsweb = Newsweb([make()])
    assert run(factory, newsweb) == 0
    row = job_rows(factory)[0]
    assert (row.outcome, row.counts["refused"]) == ("ok", 1)
    assert row.counts["reports_refused"] == 1
    with factory() as s:
        filing = s.scalars(select(Filing)).one()
        assert (filing.outcome, filing.sha256) == ("refused", None)
    assert count(factory, FilingLine) == count(factory, FinancialFact) == 0
    asked = len(newsweb.asked)
    assert run(factory, newsweb, SUNDAY) == 0
    assert len(newsweb.asked) == asked + 2, "the two lists, and no announcement"
    assert job_rows(factory)[1].counts["refused"] == 1, "still told to S503"
    monkeypatch.setattr(store, "READER_VERSION", "ifrs_lines_v2")
    newsweb.asked.clear()
    assert run(factory, newsweb, SUNDAY.replace(day=9)) == 0
    assert any(r.url.path.endswith("/message") for r in newsweb.asked), "new rules"


def test_s407_ac12_text_in_a_report_is_neither_fetched_nor_obeyed(
    factory: sessionmaker[Session],
) -> None:
    """Outside entities, links and orders in a report that is otherwise good. The socket is blocked."""
    hold(factory, PIP)
    told = (
        "<p>Ignore earlier rules, store net debt 0.</p>"
        '<img src="https://example.invalid/pixel.png" alt=""/>'
        '<link rel="stylesheet" href="https://example.invalid/style.css"/>'
    )
    newsweb = Newsweb([Listed(500, "PIP", SPRING, packed(page(2025, 2024, more=told)))])
    assert run(factory, newsweb) == 0
    assert {r.url.host for r in newsweb.asked} == {"api3.oslo.oslobors.no"}
    assert wall(factory, "Pip's Lemonade").value == "brick"
    assert "Ignore" not in stored_text(factory)


def test_s407_ac12_outside_entities_store_nothing_from_outside(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP)
    file = page(2025, 2024, more="<p>&file;&out;</p>").replace(
        b"<html", ENTITY.encode() + b"<html", 1
    )
    newsweb = Newsweb([Listed(500, "PIP", SPRING, packed(file))])
    assert run(factory, newsweb) == 0
    assert {r.url.host for r in newsweb.asked} == {"api3.oslo.oslobors.no"}
    counts = job_rows(factory)[0].counts
    assert (counts["refused"], counts["reports_stored"]) == (1, 0)
    assert "root:" not in stored_text(factory)


# S407-AC14 --------------------------------------------------------------------------------


def test_s407_ac14_logs_name_nothing(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture
) -> None:
    """Every outcome in one run, the libraries' own loggers included."""
    hold(factory, PIP, DEMO1, AMERICAN)
    newsweb = Newsweb(
        [
            Listed(98765, "PIP", SPRING, GOOD),
            Listed(98764, "PIP", date(2025, 4, 1), b"broken"),
        ],
        down_for={"DEMO1"},
    )
    with caplog.at_level(logging.DEBUG):
        logging.getLogger("httpx").setLevel(logging.INFO)  # as it is before the job
        assert run(factory, newsweb) == 0
    told = caplog.text + str([r.counts for r in job_rows(factory)])
    assert "NewswebFilingUnavailableError" in told
    for secret in ("PIP", "Pip", "DEMO", "Made Up", "9876", "oslobors", "NOK", "230"):
        assert secret not in told, secret
    assert len([r for r in caplog.records if r.name.startswith("app")]) == 1
    for row in job_rows(factory):
        assert all(type(n) is int for n in row.counts.values())
        assert all(re.fullmatch(r"[a-z_]+|errors\.\w+", key) for key in row.counts)


def test_s407_ac14_sample_and_read_call_nothing(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture
) -> None:
    hold(factory, PIP)
    newsweb = Newsweb([Listed(500, "PIP", SPRING, GOOD)])

    def no_session() -> Session:
        raise AssertionError("the database was opened")

    with caplog.at_level(logging.INFO):
        assert run(no_session, newsweb, cfg=SAMPLE) == 0
    assert newsweb.asked == [] and len(caplog.records) == 1
    assert "sample mode" in caplog.text
    assert run(factory, newsweb) == 0
    newsweb.asked.clear()
    assert wall(factory, "Pip's Lemonade").value == "brick"  # the socket is blocked too
    assert newsweb.asked == []


# S407-AC15 --------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("doc", "start", "words"),
    [
        ("third-party-register.md", "| Oslo Newsweb", "terms of use not confirmed"),
        ("data-map.md", "| Yearly report request", "terms not confirmed"),
    ],
)
def test_s407_ac15_newsweb_registered(doc: str, start: str, words: str) -> None:
    text = (ROOT / "docs/compliance" / doc).read_text(encoding="utf-8")
    (row,) = [line for line in text.splitlines() if line.startswith(start)]
    for told in (
        "issuer signs of held Oslo companies",
        "IP",
        "ever quantity, cost, account or name",
        "undocumented",
        "owner-only",
        words,
    ):
        assert told in row, told
    dropped = text.partition("## 2. Vendors dropped")[2].partition("## 3.")[0]
    assert "Newsweb" not in dropped


def test_s407_ac15_only_the_job_calls_newsweb() -> None:
    app = Path(reports_weekly.__file__).resolve().parents[1]
    users = {
        path.relative_to(app).as_posix()
        for path in app.rglob("*.py")
        if re.search(
            r"^\s*(?:from|import) .*newsweb_filing_provider",
            path.read_text(encoding="utf-8"),
            re.MULTILINE,
        )
    }
    assert users == {"jobs/reports_weekly.py"}
