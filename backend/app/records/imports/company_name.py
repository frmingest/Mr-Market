"""Company names from a broker file are text, nothing more (S404 plan decision 4, AC14). Pure.

Drop Unicode categories Cc and Cf (controls, bidi and zero-width marks), fold whitespace, trim, cut to
80 code points. Markup and sentences are kept as written: stored as data, nothing acts on it.
"""

from __future__ import annotations

import unicodedata

MAX_NAME = 80


def clean_name(raw: str) -> str | None:
    """The cleaned name, or None when nothing is left (the caller refuses: `missing_field`)."""
    # Whitespace controls (tab, newline) fold to a space before the other controls go.
    spaced = "".join(" " if ch.isspace() else ch for ch in raw)
    kept = "".join(ch for ch in spaced if unicodedata.category(ch) not in ("Cc", "Cf"))
    folded = " ".join(kept.split())[:MAX_NAME].strip()
    return folded or None
