"""What the build reads: one input shape for both modes (S402 plan, decision 9).

The company models are S402's (`sample_town.py`); this module only wraps them with the
mode, the date the build judges on and the reasons places are later. The sample reader
is the only reader here; the real one comes with S401-T4.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Literal

from app.facts.market.fx_pick import FxRate
from app.world.sample_town import TOWN_FILE, CompanyIn, SampleTown, load_sample_town


@dataclass(frozen=True)
class WorldInputs:
    mode: Literal["real", "sample"]
    source: str  # names where the facts came from, written into each fact
    judged_on: date  # the day prices age to: today, or the town's written as-of
    places_later: dict[str, str] = field(default_factory=dict)
    companies: tuple[CompanyIn, ...] = ()
    fx_rates: tuple[
        FxRate, ...
    ] = ()  # stored NOK-per-unit rates; the build picks by `judged_on`


def inputs_from_town(town: SampleTown) -> WorldInputs:
    return WorldInputs(
        mode="sample",
        source=town.version,
        judged_on=town.as_of,
        places_later=dict(town.places_later),
        companies=town.companies,
    )


def read_sample_inputs(path: Path = TOWN_FILE) -> WorldInputs:
    """Read and validate the town file, then wrap it. A broken file raises."""
    return inputs_from_town(load_sample_town(path))
