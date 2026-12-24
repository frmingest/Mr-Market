"""S405-T5: the schedule of the price job (`railway.prices.json`, plan decision 1).

The config's own cron line is expanded into UTC starts and fed to the job's rules. That the file is
the same image with the right start command is in `test_s403_schedule.py` (one row per cron service).
These tests cannot show how Railway starts it: the live weekday run is Faiz's check (criterion 11).
"""

from __future__ import annotations

import json
import subprocess
import sys
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

import app.models  # noqa: F401  (registers every table on Base)
from app.facts.market.oslo_clock import oslo_time, run_slot
from app.models.base import Base
from tests.integration.price_job_helpers import (
    DEMO3,
    PIP,
    down,
    factory,
    good,
    hold,
    no_outside_call,
    run,
    runs,
)

__all__ = ["factory", "no_outside_call"]  # fixtures used by name

ROOT = Path(__file__).resolve().parents[3]
CONFIG = ROOT / "railway.prices.json"


def _starts(day: date) -> list[datetime]:
    """The UTC starts that the config's cron line gives on one date."""
    cron = json.loads(CONFIG.read_text(encoding="utf-8"))["deploy"]["cronSchedule"]
    minute, hours, *rest = cron.split()
    assert rest == ["*", "*", "*"]  # every day: the job itself skips weekends (AC2)
    return [
        datetime(day.year, day.month, day.day, int(h), int(minute), tzinfo=UTC)
        for h in hours.split(",")
    ]


def test_s405_ac2_every_weekday_of_a_year_gets_1830_and_1930_oslo() -> None:
    """Both seasons and both clock changes: one start per slot, the third skipped."""
    day = date(2027, 1, 1)
    seen: set[tuple[int | None, ...]] = set()
    while day.year == 2027:
        slots = [run_slot(t) for t in _starts(day)]
        if day.weekday() >= 5:
            assert slots == [None, None, None], day
        else:
            ran = [(run_slot(t), oslo_time(t)) for t in _starts(day) if run_slot(t)]
            assert [(s, o.date(), o.hour, o.minute) for s, o in ran] == [
                (1, day, 18, 30),
                (2, day, 19, 30),
            ], day
            seen.add(tuple(slots))
        day += timedelta(days=1)
    assert seen == {(None, 1, 2), (1, 2, None)}  # winter, summer


# 2027-01-12 is a winter Tuesday, 2027-07-09 a summer Friday.
@pytest.mark.parametrize("day", [date(2027, 1, 12), date(2027, 7, 9)])
@pytest.mark.parametrize("outage", [False, True], ids=["good", "outage"])
def test_s405_ac14_the_three_starts_give_at_most_one_retry(
    factory: sessionmaker[Session], day: date, outage: bool
) -> None:
    hold(factory, PIP, DEMO3)
    source = down() if outage else good()
    for start in _starts(day):
        run(factory, source, start)
    expected = [("1", "outage"), ("2", "outage")] if outage else [("1", "ok")]
    assert [(s, o) for s, o, _ in runs(factory)] == expected
    assert len(source.calls) == len(expected)


def test_s405_ac18_the_start_command_needs_only_the_database_url(
    tmp_path: Path,
) -> None:
    """The real command with the one variable the service is given; nothing held, no call."""
    url = f"sqlite:///{tmp_path / 'job.db'}"
    engine = create_engine(url)
    Base.metadata.create_all(engine)
    command = json.loads(CONFIG.read_text(encoding="utf-8"))["deploy"]["startCommand"]
    script, *args = command.split()
    assert script == "/app/entrypoint.sh"
    done = subprocess.run(
        [str(ROOT / "docker" / "backend-entrypoint.sh"), *args],
        cwd=ROOT / "backend",
        env={
            "PATH": f"{Path(sys.executable).parent}:/usr/bin:/bin",
            "DATABASE_URL": url,
        },
        capture_output=True,
        text=True,
        timeout=90,
        check=False,
    )
    assert done.returncode == 0, done.stderr
    assert "prices-daily " in done.stderr
    with engine.connect() as connection:
        assert (
            connection.execute(text("SELECT count(*) FROM price_points")).scalar() == 0
        )


def test_s405_ac10_the_scheduled_call_is_in_the_data_map() -> None:
    lines = (ROOT / "docs/compliance/data-map.md").read_text().splitlines()
    row = next(x for x in lines if x.startswith("| Price request"))
    assert "mr-market-prices" in row and "DATABASE_URL" in row
    steps = (ROOT / "docs/railway-prices-job.md").read_text(encoding="utf-8")
    assert "/railway.prices.json" in steps and "`DATABASE_URL`" in steps
