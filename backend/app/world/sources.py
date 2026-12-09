"""Where the world's inputs come from (S401 plan, decision 7).

`RealSource` reads the stored facts. The `get_world_source` seam and the sample source come later
(S401-T5, S402). The clock lives here, not in the build or the gatherer.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import date
from typing import Protocol

from sqlalchemy.orm import Session

from app.world.gather import gather_inputs
from app.world.inputs import WorldInputs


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
