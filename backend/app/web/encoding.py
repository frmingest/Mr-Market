"""Which compressed copy a browser takes (S312-AC1, plan decision 1). Pure: a header in, names out."""

from __future__ import annotations

# Our order of preference: brotli is the smaller of the two.
SUFFIX = {"br": ".br", "gzip": ".gz"}


def _quality(params: str) -> float:
    """The q value of one entry: 1 when absent, 0 (refused) when it is not a number from 0 to 1."""
    for param in params.split(";"):
        name, _, value = param.partition("=")
        if name.strip().lower() == "q":
            try:
                q = float(value)
            except ValueError:
                return 0.0
            return q if 0.0 <= q <= 1.0 else 0.0
    return 1.0


def encodings_accepted(accept_encoding: str | None) -> list[str]:
    """The encodings we make that this Accept-Encoding allows, best first. No header means none."""
    asked: dict[str, float] = {}
    for entry in (accept_encoding or "").split(","):
        name, _, params = entry.partition(";")
        if name.strip():
            asked[name.strip().lower()] = _quality(params)
    rest = asked.get("*", 0.0)
    return [name for name in SUFFIX if asked.get(name, rest) > 0]
