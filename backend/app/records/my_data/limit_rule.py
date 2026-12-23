"""How often the owner's data may be copied, deleted or brought back (S905-T2, plan decision 10).

`full` is the rule: pure, times in, an answer out. `Slots` keeps the times in this server's memory, so a restart
clears them. A slot is taken before any of his data is read, so two tries at once cannot both pass on the last
one; it is given back when the try was refused by code, and kept when it worked or failed.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime, timedelta
from threading import Lock

WINDOW = timedelta(hours=1)
COPIES_AN_HOUR = 10
CHANGES_AN_HOUR = 5  # deletes and bring backs together


def in_window(
    times: Iterable[datetime], now: datetime, window: timedelta = WINDOW
) -> list[datetime]:
    """The tries of the last hour (or `window`). One exactly that old no longer counts."""
    return [t for t in times if now - t < window]


def full(
    times: Iterable[datetime], now: datetime, most: int, window: timedelta = WINDOW
) -> bool:
    return len(in_window(times, now, window)) >= most


class Slots:
    def __init__(self, most: int, window: timedelta = WINDOW) -> None:
        self._most = most
        self._window = window
        self._times: list[datetime] = []
        self._lock = Lock()

    def take(self, now: datetime) -> bool:
        with self._lock:
            self._times = in_window(self._times, now, self._window)
            if full(self._times, now, self._most, self._window):
                return False
            self._times.append(now)
            return True

    def give_back(self, taken_at: datetime) -> None:
        with self._lock:
            if taken_at in self._times:
                self._times.remove(taken_at)
