"""Oslo time without a zone database (S405 plan decision 2). Pure: a UTC time in, numbers out.

EU summer time runs from 01:00 UTC on the last Sunday of March to 01:00 UTC on the last Sunday of
October. Oslo is UTC+1 in winter and UTC+2 in summer. The job is started at 16:30, 17:30 and 18:30 UTC;
Oslo hour 18 is the run (slot 1), hour 19 the one retry (slot 2), any other hour or a weekend is no run.
"""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta

RUN_HOUR = 18
RETRY_HOUR = 19


def _last_sunday(year: int, month: int) -> date:
    d = date(year + (month == 12), month % 12 + 1, 1) - timedelta(days=1)
    return d - timedelta(days=(d.weekday() + 1) % 7)


def oslo_offset_hours(now_utc: datetime) -> int:
    """1 in winter, 2 in summer, for an aware UTC time."""
    t = now_utc.astimezone(UTC)
    y = t.year
    start = datetime.combine(_last_sunday(y, 3), datetime.min.time(), UTC) + timedelta(
        hours=1
    )
    end = datetime.combine(_last_sunday(y, 10), datetime.min.time(), UTC) + timedelta(
        hours=1
    )
    return 2 if start <= t < end else 1


def oslo_time(now_utc: datetime) -> datetime:
    """The Oslo wall clock as a naive datetime."""
    t = now_utc.astimezone(UTC)
    return (t + timedelta(hours=oslo_offset_hours(t))).replace(tzinfo=None)


def price_day(now_utc: datetime) -> date:
    """The Oslo date of the run."""
    return oslo_time(now_utc).date()


def run_slot(now_utc: datetime) -> int | None:
    """1 for the 18:30 run, 2 for the 19:30 retry, None on a weekend or any other hour."""
    local = oslo_time(now_utc)
    if local.weekday() >= 5:
        return None
    if local.hour == RUN_HOUR:
        return 1
    if local.hour == RETRY_HOUR:
        return 2
    return None
