"""S405-T3: the `prices-daily` job on throw-away SQLite with a fake source. No network, made-up names only.

Criteria: S405-AC18, AC2, AC9, AC12 (job half). Outage, retry and counting: test_s405_prices_job_failures.py.
"""

from __future__ import annotations

import ast
import logging
import subprocess
import sys
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.jobs import __main__ as jobs_main
from app.jobs import prices_daily
from app.models.prices import FxRate, JobRun
from app.models.world_facts import PricePoint
from app.world.build import build_world
from app.world.sources import RealSource
from tests.integration.price_job_helpers import (
    DEMO2,
    DEMO3,
    FIRST,
    PIP,
    SAMPLE,
    Source,
    count,
    factory,
    good,
    hold,
    no_outside_call,
    prices,
    run,
    runs,
    utc,
)

BACKEND = Path(__file__).resolve().parents[2]

__all__ = ["factory", "no_outside_call"]  # fixtures used by name


# S405-AC18, AC12 ---------------------------------------------------------------------------


def test_s405_ac18_job_stores_prices_and_rate_and_a_rerun_adds_nothing(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP, DEMO3)
    source = good()
    assert run(factory, source) == 0
    assert [sorted(c) for c in source.calls] == [["DEMO-3", "PIP.OL", "USDNOK=X"]]
    assert prices(factory) == {
        "PIP": (date(2027, 1, 12), Decimal("12.5")),
        "DEMO-3": (date(2027, 1, 11), Decimal("20.25")),  # S405-AC12: its own date
    }
    with factory() as s:
        fx = s.scalars(select(FxRate)).one()
        assert (fx.as_of, fx.base, fx.quote, fx.rate, fx.source) == (
            date(2027, 1, 11),
            "USD",
            "NOK",
            Decimal("10.9"),
            "fake-source",
        )
        assert s.scalars(select(PricePoint.source).distinct()).all() == ["fake-source"]
    assert run(factory, source) == 0  # the same slot again
    assert len(source.calls) == 1
    assert (count(factory, PricePoint), count(factory, FxRate)) == (2, 1)
    # the next weekday, the source still gives the same closes: nothing is added
    assert run(factory, source, utc(13)) == 0
    assert (count(factory, PricePoint), count(factory, FxRate)) == (2, 1)
    assert runs(factory)[-1][2]["already_stored"] == 2


def test_s405_ac18_only_held_companies_are_priced(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, DEMO2)
    hold(factory, PIP)  # the newest snapshot: DEMO-2 is no longer held
    source = good()
    assert run(factory, source) == 0
    assert source.calls == [["PIP.OL"]]  # NOK only: no FX symbol
    assert count(factory, FxRate) == 0


def test_s405_ac18_nothing_held_calls_nothing(factory: sessionmaker[Session]) -> None:
    source = good()
    assert run(factory, source) == 0
    assert source.calls == []
    assert [(s, o) for s, o, _ in runs(factory)] == [("1", "ok")]


# S405-AC2 ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "now",
    [utc(16), utc(17), utc(12, 16), utc(12, 19)],
    ids=["saturday", "sunday", "17:30 Oslo", "20:30 Oslo"],
)
def test_s405_ac2_no_run_is_one_log_line_and_no_call(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture, now: datetime
) -> None:
    hold(factory, PIP)
    source = good()
    with caplog.at_level(logging.INFO):
        assert run(factory, source, now) == 0
    assert source.calls == [] and runs(factory) == []
    assert len(caplog.records) == 1
    assert "no run" in caplog.records[0].getMessage()


def test_s405_ac2_july_run_is_1630_utc(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP)
    source = good()
    assert run(factory, source, utc(9, 16, 30, month=7)) == 0  # a Friday
    assert len(source.calls) == 1
    with factory() as s:
        assert s.scalars(select(JobRun.day)).one() == date(2027, 7, 9)


# S405-AC17 ---------------------------------------------------------------------------------


def test_s405_ac17_sample_mode_job_calls_nothing(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture
) -> None:
    opened: list[int] = []
    made: list[int] = []

    def spy() -> Session:
        opened.append(1)
        return factory()

    def make() -> Source:
        made.append(1)
        return good()

    with caplog.at_level(logging.INFO):
        assert prices_daily.run(spy, FIRST, SAMPLE, make) == 0
    assert opened == [] and made == []
    assert [r.getMessage() for r in caplog.records] == [
        "prices-daily 2027-01-12: nothing called or stored, sample mode is on"
    ]


def _imports_provider(path: Path) -> bool:
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.ImportFrom):
            names = [node.module or ""]
            names += [f"{node.module}.{a.name}" for a in node.names]
        elif isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        else:
            continue
        if any(n.startswith("app.providers") for n in names):
            return True
    return False


def test_s405_ac17_read_and_upload_never_call_out() -> None:
    """Sockets are blocked above. Only a job, or S109's two presses, may import a provider; the app loads none."""
    app = BACKEND / "app"
    users = {
        p.relative_to(app).as_posix()
        for p in app.rglob("*.py")
        if "providers" not in p.relative_to(app).parts and _imports_provider(p)
    }
    # S109: Find and Follow, and nothing else that answers a request
    assert users == {
        "jobs/prices_daily.py",
        "jobs/reports_weekly.py",
        "jobs/worth_step.py",
        "jobs/business_step.py",  # S323: the weekend job's last step
        "api/market_out.py",
    }
    code = (
        "import sys, app.main, app.records.imports.positions, app.records.imports.csv_parser;"
        "from tests.auth_helpers import make_settings;"
        "app.main.create_app(make_settings(), db_factory=lambda: None);"
        "bad=[m for m in sys.modules if m.startswith(('app.providers','app.jobs','yfinance'))];"
        "print(','.join(bad)); sys.exit(1 if bad else 0)"
    )
    done = subprocess.run(
        [sys.executable, "-c", code],
        capture_output=True,
        text=True,
        check=False,
        cwd=str(BACKEND),
    )
    assert done.returncode == 0, done.stdout + done.stderr


def test_s405_ac17_upload_and_read_succeed_with_calls_refused(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP, DEMO3)  # the upload's store
    with factory() as s:
        world = build_world(RealSource(s, today=lambda: date(2027, 1, 12)).inputs())
    assert len(world.towers) == 2


# The command line -------------------------------------------------------------------------


def test_s405_ac18_the_command_line_starts_prices_daily(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[tuple[object, ...]] = []
    monkeypatch.setattr(prices_daily, "run", lambda *a: seen.append(a) or 0)
    assert jobs_main.main(["prices-daily"]) == 0
    assert len(seen) == 1 and len(seen[0]) == 3
    assert "prices-daily" in jobs_main.JOBS
