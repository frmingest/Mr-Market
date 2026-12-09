"""Where the world's inputs come from (S401 plan, decision 7).

`RealSource` reads the stored facts. `get_world_source` is the one seam the route picks a source through:
real by default; `cfg.sample_mode` (S901's `SAMPLE_MODE`, default off, S402-T2) picks the sample source instead.
The clock lives here, not in the build or the gatherer.
"""

from __future__ import annotations

from collections.abc import Callable, Iterator
from datetime import date
from typing import Protocol

from fastapi import Request
from sqlalchemy.orm import Session

from app.world.gather import gather_inputs
from app.world.inputs import WorldInputs, read_sample_inputs


class WorldSource(Protocol):
    def inputs(self) -> WorldInputs: ...


class RealSource:
    def __init__(
        self, session: Session, today: Callable[[], date] = date.today
    ) -> None:
        self._session = session
        self._today = today

    def inputs(self) -> WorldInputs:
        return gather_inputs(self._session, self._today())


class SampleSource:
    """The made-up town, read from its file. No session, no stored row, no clock (S402-AC1)."""

    def inputs(self) -> WorldInputs:
        return read_sample_inputs()


def get_world_source(request: Request) -> Iterator[WorldSource]:
    """The route's source, picked once per request, and its session closed after.

    Sample mode is one server setting (S402-AC2): nothing here or in a request can turn it on.
    """
    cfg = getattr(request.app.state, "cfg", None)
    if cfg is not None and cfg.sample_mode:
        yield SampleSource()
        return
    with request.app.state.db_factory() as session:
        yield RealSource(session)
