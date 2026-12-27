"""The shape of the Genie's answer, version 1 (S408-AC8; plan decision 6).

Four lists of `{text, facts}`. Nothing is coerced, an extra field refuses the whole answer, and only the
first six lines of a part are kept. `SCHEMA` is what Ollama's `format` gets: the same shape, written out.

Provenance (constitution rule 3): `specs/408-the-genie/plan.md`. Once frozen, a change is `answer_v2.py`.
"""

from __future__ import annotations

import json
from typing import Any, Final

from pydantic import BaseModel, ConfigDict, field_validator

from app.engine.tables.genie_lines_v1 import LINES_A_PART

PARTS: Final = ("strong", "weak", "missing", "ask_next")

_CLOSED = ConfigDict(
    extra="forbid", strict=True, frozen=True, hide_input_in_errors=True
)


class Line(BaseModel):
    model_config = _CLOSED

    text: str
    facts: list[int]


class Answer(BaseModel):
    model_config = _CLOSED

    strong: list[Line]
    weak: list[Line]
    missing: list[Line]
    ask_next: list[Line]

    @field_validator(*PARTS, mode="before")
    @classmethod
    def _first_lines(cls, value: object) -> object:
        return value[:LINES_A_PART] if isinstance(value, list) else value


def _closed(**properties: object) -> dict[str, Any]:
    return {
        "type": "object",
        "properties": properties,
        "required": list(properties),
        "additionalProperties": False,
    }


_LINE = _closed(
    text={"type": "string"},
    facts={"type": "array", "items": {"type": "integer"}},
)
SCHEMA: Final[dict[str, Any]] = _closed(
    **{p: {"type": "array", "items": _LINE, "maxItems": LINES_A_PART} for p in PARTS}
)


def parse_answer(said: object) -> Answer:
    """From JSON text or its decoded value. Any other shape raises ValueError."""
    if isinstance(said, str | bytes):
        try:
            said = json.loads(said)
        except RecursionError as exc:
            raise ValueError("the answer is nested too deep") from exc
    return Answer.model_validate(said)
