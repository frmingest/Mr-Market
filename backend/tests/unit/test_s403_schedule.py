"""S403-T5: the files the Railway cron service uses (plan decisions 4 and 7).

The entrypoint script runs for real under `sh`. These tests cannot show how Railway starts it:
the live night (criterion 14 of the spec) is Faiz's check, recorded in `evidence.md`.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from sqlalchemy import create_engine, text

import app.models  # noqa: F401  (registers every table on Base)
from app.jobs.__main__ import JOBS
from app.models.base import Base

ROOT = Path(__file__).resolve().parents[3]
ENTRYPOINT = ROOT / "docker" / "backend-entrypoint.sh"

# One row per cron service: config file -> (job, cron in UTC).
JOB_CONFIGS = {
    "railway.jobs.json": ("world-frame", "0,30 21 * * *"),
    "railway.prices.json": ("prices-daily", "30 16,17,18 * * *"),
    "railway.reports.json": ("reports-weekly", "0 6 * * 6,0"),
}


def _stubs(tmp_path: Path, codes: dict[str, int] | None = None) -> dict[str, str]:
    """An environment where `python`, `alembic` and `uvicorn` only record how they were called."""
    for name in ("python", "alembic", "uvicorn"):
        stub = tmp_path / name
        code = (codes or {}).get(name, 0)
        stub.write_text(
            f'#!/bin/sh\necho "{name} $*" >> "{tmp_path}/calls"\nexit {code}\n'
        )
        stub.chmod(0o755)
    return {"PATH": f"{tmp_path}:/usr/bin:/bin"}


def _start(
    tmp_path: Path, args: list[str], env: dict[str, str]
) -> tuple[int, list[str]]:
    done = subprocess.run(
        ["sh", str(ENTRYPOINT), *args], env=env, timeout=30, check=False
    )
    calls = tmp_path / "calls"
    return done.returncode, calls.read_text().splitlines() if calls.exists() else []


@pytest.mark.parametrize("job", JOBS)
def test_s403_ac14_job_start_runs_only_the_job(tmp_path: Path, job: str) -> None:
    code, calls = _start(tmp_path, ["job", job], _stubs(tmp_path))
    assert code == 0
    assert calls == [f"python -m app.jobs {job}"]  # no migration, no web server


def test_s403_ac14_start_command_appended_to_the_entrypoint_runs_the_job(
    tmp_path: Path,
) -> None:
    """If Railway appends the start command instead of replacing the entrypoint."""
    args = [str(ENTRYPOINT), "job", "world-frame"]
    code, calls = _start(tmp_path, args, _stubs(tmp_path))
    assert code == 0
    assert calls == ["python -m app.jobs world-frame"]


@pytest.mark.parametrize("exit_code", [1, 2])
def test_s403_ac6_entrypoint_exits_with_the_jobs_code(
    tmp_path: Path, exit_code: int
) -> None:
    env = _stubs(tmp_path, {"python": exit_code})
    code, calls = _start(tmp_path, ["job", "world-frame"], env)
    assert code == exit_code
    assert calls == ["python -m app.jobs world-frame"]


def test_s403_ac14_no_argument_still_migrates_then_serves(tmp_path: Path) -> None:
    code, calls = _start(tmp_path, [], _stubs(tmp_path))
    assert code == 0
    assert calls == [
        "alembic upgrade head",
        "uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-proxy-headers",
    ]


@pytest.mark.parametrize("name", sorted(JOB_CONFIGS))
def test_s403_ac14_job_config_is_the_same_image_on_a_schedule(name: str) -> None:
    job, cron = JOB_CONFIGS[name]
    config = json.loads((ROOT / name).read_text(encoding="utf-8"))
    web = json.loads((ROOT / "railway.json").read_text(encoding="utf-8"))
    assert job in JOBS
    assert config["build"] == web["build"]
    # No health check: a job serves nothing. NEVER: a failed night stays a gap, not a retry loop.
    assert config["deploy"] == {
        "startCommand": f"/app/entrypoint.sh job {job}",
        "cronSchedule": cron,
        "restartPolicyType": "NEVER",
    }
    dockerfile = (ROOT / "Dockerfile").read_text(encoding="utf-8")
    assert 'ENTRYPOINT ["/app/entrypoint.sh"]' in dockerfile
    assert os.access(ENTRYPOINT, os.X_OK)


def test_s403_ac11_frame_starts_fall_in_the_21_utc_hour() -> None:
    minutes, hours, *rest = JOB_CONFIGS["railway.jobs.json"][1].split()
    config = json.loads((ROOT / "railway.jobs.json").read_text(encoding="utf-8"))
    assert config["deploy"]["cronSchedule"].split() == [minutes, hours, *rest]
    assert hours == "21"  # 22:00 Oslo in winter, 23:00 in summer: the same date
    assert minutes == "0,30"
    assert rest == ["*", "*", "*"]


def test_s403_ac15_job_needs_only_the_database_url_and_stores_once(
    tmp_path: Path,
) -> None:
    """The real command, through the entrypoint, with the one variable the service is given."""
    url = f"sqlite:///{tmp_path / 'job.db'}"
    engine = create_engine(url)
    Base.metadata.create_all(engine)
    env = {"PATH": f"{Path(sys.executable).parent}:/usr/bin:/bin", "DATABASE_URL": url}

    outputs = []
    for _ in range(2):
        done = subprocess.run(
            [str(ENTRYPOINT), "job", "world-frame"],
            cwd=ROOT / "backend",
            env=env,
            capture_output=True,
            text=True,
            timeout=90,
            check=False,
        )
        assert done.returncode == 0, done.stderr
        outputs.append(done.stderr)

    assert ": stored, 0 towers" in outputs[0]
    assert ": already stored, nothing changed, 0 towers" in outputs[1]
    with engine.connect() as connection:
        assert (
            connection.execute(text("SELECT count(*) FROM world_frames")).scalar() == 1
        )
