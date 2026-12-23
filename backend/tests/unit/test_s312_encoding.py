"""S312-AC1: which compressed copy a browser takes."""

from __future__ import annotations

import pytest

from app.web.encoding import encodings_accepted


@pytest.mark.parametrize(
    ("header", "expected"),
    [
        ("gzip, deflate, br", ["br", "gzip"]),
        ("gzip, deflate", ["gzip"]),
        ("GZIP", ["gzip"]),
        ("br;q=0, gzip;q=0.5", ["gzip"]),
        ("gzip;q=0.000", []),
        ("*", ["br", "gzip"]),
        ("br;q=0, *", ["gzip"]),
        ("*;q=0", []),
        ("identity", []),
        ("gzip;q=lots", []),
        ("gzip;q=nan", []),
        ("", []),
        (",;,", []),
        (None, []),
    ],
)
def test_s312_ac1_encodings_accepted(header: str | None, expected: list[str]) -> None:
    assert encodings_accepted(header) == expected
