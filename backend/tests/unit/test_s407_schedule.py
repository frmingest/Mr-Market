"""S407-T8: the schedule of the weekend report job (`railway.reports.json`, plan decision 1).

That the file is the same image with the right start command is in `test_s403_schedule.py` (one row per
cron service). These tests cannot show how Railway starts it: the first weekend is Faiz's check (criterion 16).
"""

from __future__ import annotations

import json
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import create_engine, text

import app.models  # noqa: F401  (registers every table on Base)
from app.models.base import Base

ROOT = Path(__file__).resolve().parents[3]
CONFIG = ROOT / "railway.reports.json"


def _deploy() -> dict[str, str]:
    deploy: dict[str, str] = json.loads(CONFIG.read_text(encoding="utf-8"))["deploy"]
    return deploy


def test_s407_ac10_sunday_follows_every_saturday_one_start_a_day() -> None:
    minute, hour, day_of_month, month, weekdays = _deploy()["cronSchedule"].split()
    assert minute.isdigit() and hour.isdigit()  # one start a day
    assert (day_of_month, month) == ("*", "*")
    cron_days = {int(d) for d in weekdays.split(",")}  # cron: 0 is Sunday
    first = date(2027, 1, 1)
    starts = [
        day
        for day in (first + timedelta(days=n) for n in range(365))
        if day.isoweekday() % 7 in cron_days
    ]
    assert len(starts) == 104
    assert [d.strftime("%a") for d in starts] == ["Sat", "Sun"] * 52


def test_s407_ac14_the_start_command_needs_only_the_database_url(
    tmp_path: Path,
) -> None:
    """The real command with the one variable the service is given; nothing held, so no call."""
    url = f"sqlite:///{tmp_path / 'job.db'}"
    engine = create_engine(url)
    Base.metadata.create_all(engine)
    script, *args = _deploy()["startCommand"].split()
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
    assert "reports-weekly " in done.stderr and ": ok, companies=0 " in done.stderr
    with engine.connect() as connection:
        runs = connection.execute(text("SELECT job, slot, outcome FROM job_runs")).all()
    assert [tuple(row) for row in runs] == [("reports-weekly", "weekend", "ok")]


def test_s407_ac15_the_scheduled_calls_are_registered() -> None:
    compliance = ROOT / "docs" / "compliance"
    data_map = (compliance / "data-map.md").read_text(encoding="utf-8").splitlines()
    (flow,) = [x for x in data_map if x.startswith("| Yearly report request")]
    register = (compliance / "third-party-register.md").read_text(encoding="utf-8")
    (host,) = [x for x in register.splitlines() if x.startswith("| Railway (host")]
    for row in (flow, host):
        assert "mr-market-reports" in row and "`DATABASE_URL` only" in row
    steps = (ROOT / "docs/railway-reports-job.md").read_text(encoding="utf-8")
    assert "/railway.reports.json" in steps and "`DATABASE_URL`" in steps
    assert _deploy()["cronSchedule"] in steps
    assert steps.index("Newsweb's terms") < steps.index("## Steps")
