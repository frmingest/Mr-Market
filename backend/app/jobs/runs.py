"""The retry memory of a scheduled job (S405 plan decision 3), over `job_runs`.

`may_run` is pure: slot 1 is the run, slot 2 the one retry, and only after slot 1 ended in an outage
(S405-AC14). A slot never runs twice, and there is no third slot. The caller commits.
"""

from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.prices import JobRun

OK = "ok"
OUTAGE = "outage"  # the whole source call failed or was rate-limited: retried once
FAILED = "failed"  # any other failure: not retried


def may_run(slot: int, today: dict[int, str]) -> bool:
    """`today` is slot -> outcome of the starts already stored for this job and day."""
    if slot in today:
        return False
    return slot == 1 or today.get(1) == OUTAGE


def outcomes(session: Session, job: str, day: date) -> dict[int, str]:
    rows = session.execute(
        select(JobRun.slot, JobRun.outcome).where(JobRun.job == job, JobRun.day == day)
    )
    return {int(slot): outcome for slot, outcome in rows}


def has_run(session: Session, job: str, day: date) -> bool:
    """A start of this job is already recorded for the day, whatever its outcome."""
    found = select(JobRun.id).where(JobRun.job == job, JobRun.day == day).limit(1)
    return session.scalar(found) is not None


def record(
    session: Session,
    job: str,
    day: date,
    slot: int | str,
    *,
    started_at: datetime,
    finished_at: datetime,
    outcome: str,
    counts: dict[str, int],
) -> None:
    session.add(
        JobRun(
            job=job,
            day=day,
            slot=str(slot),
            started_at=started_at,
            finished_at=finished_at,
            outcome=outcome,
            counts=counts,
        )
    )
    session.flush()
