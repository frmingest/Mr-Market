"""The helper's last word, kept in memory (S408-AC9; plan decision 13). One server, so no table.

The helper says one of four states. `helper_state` turns the last word into what may be shown: "unknown"
before the first word since the server started, "asleep" after two silent minutes.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Final, Literal, get_args

Said = Literal["ready", "busy", "no_ollama", "no_model"]
Shown = Literal["unknown", "asleep", "ready", "busy", "no_ollama", "no_model"]
SAID: Final[tuple[Said, ...]] = get_args(Said)
ASLEEP_AFTER: Final = timedelta(minutes=2)


@dataclass(frozen=True)
class Word:
    state: Said
    at: datetime


def helper_state(word: Word | None, now: datetime) -> Shown:
    if word is None:
        return "unknown"
    return "asleep" if now - word.at >= ASLEEP_AFTER else word.state


class HelperWord:
    """Replaced whole on each word, so a reader never sees half of one."""

    def __init__(self) -> None:
        self.last: Word | None = None

    def hear(self, state: Said, at: datetime) -> None:
        self.last = Word(state, at)

    def alive(self, at: datetime) -> None:
        """An answer handed in: it is there, and it says what it said before. It was at work: "busy"."""
        self.last = Word(self.last.state if self.last else "busy", at)
