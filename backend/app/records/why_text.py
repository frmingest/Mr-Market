"""The owner's two lines, "Why I own it" and "I'm wrong if" (S104 plan decision 5). Pure.

Line breaks and tabs become a space; other controls, invisible marks and lone surrogates (Unicode Cc, Cf, Cs)
go; spaces fold and the ends are trimmed. Then each line holds 1 to 280 code points or the pair is refused:
his words are never cut. A refusal is a code, never the text (S104-AC7). Markup is kept as plain text.
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass, field
from typing import Literal

MAX_LINE = 280
_DROPPED = frozenset({"Cc", "Cf", "Cs"})

RefusalCode = Literal["why_empty", "why_long", "wrong_if_empty", "wrong_if_long"]


@dataclass(frozen=True)
class WhyLines:
    """Both lines, clean. Left out of `repr`, so a log line or a traceback cannot carry them."""

    why: str = field(repr=False)
    wrong_if: str = field(repr=False)


@dataclass(frozen=True)
class WhyRefusal:
    code: RefusalCode


def clean_line(raw: str) -> str:
    spaced = "".join(" " if ch.isspace() else ch for ch in raw)
    kept = "".join(ch for ch in spaced if unicodedata.category(ch) not in _DROPPED)
    return " ".join(kept.split())


def read_why(why: str, wrong_if: str) -> WhyLines | WhyRefusal:
    """The clean pair, or the first thing wrong with it: the why is judged first."""
    clean_why = clean_line(why)
    if not clean_why:
        return WhyRefusal("why_empty")
    if len(clean_why) > MAX_LINE:
        return WhyRefusal("why_long")
    clean_wrong = clean_line(wrong_if)
    if not clean_wrong:
        return WhyRefusal("wrong_if_empty")
    if len(clean_wrong) > MAX_LINE:
        return WhyRefusal("wrong_if_long")
    return WhyLines(clean_why, clean_wrong)
