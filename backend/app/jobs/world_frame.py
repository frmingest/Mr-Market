"""The nightly frame job (S403-T3): build the world as the game does, keep the six facts, store once.

Order: the frame day is the run's UTC date; sample mode stores nothing; otherwise the stored
facts are gathered as on that day, built with S401's own rules, cut to a `frame_v1` and inserted.
A second run that day stores nothing (the unique day decides). Any failure stores nothing and
exits 1. Log lines hold the day, the tower count and the outcome only; a failure names the
error's class, never its message, so no holding can reach a log (S403-AC12, rule 9).
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime
from typing import Protocol

from sqlalchemy.orm import Session

from app.frames.build import frame_day, frame_from_world
from app.frames.store import store_frame
from app.world.build import build_world
from app.world.sources import RealSource

log = logging.getLogger("app.jobs.world_frame")


class ModeSettings(Protocol):
    """Only the server setting turns sample mode on (S402-AC2); the job reads it, never sets it."""

    @property
    def sample_mode(self) -> bool: ...


OK = 0
FAILED = 1


def run(factory: Callable[[], Session] | None, now: datetime, cfg: ModeSettings) -> int:
    """One night's run. Returns the exit code: 0 stored, already stored or sample mode; 1 failed."""
    day = frame_day(now)
    if cfg.sample_mode:
        log.info("world-frame %s: nothing stored, sample mode is on", day)
        return OK
    if factory is None:
        log.error("world-frame %s: failed, no database configured", day)
        return FAILED
    try:
        with factory() as session:
            inputs = RealSource(session, today=lambda: day).inputs()
            frame = frame_from_world(build_world(inputs), day)
            stored = store_frame(session, frame, now)
    except Exception as error:  # noqa: BLE001  (any failure is a failed night; nothing was stored)
        log.error("world-frame %s: failed, %s", day, type(error).__name__)
        return FAILED
    outcome = "stored" if stored else "already stored, nothing changed"
    log.info("world-frame %s: %s, %d towers", day, outcome, len(frame.entries))
    return OK
