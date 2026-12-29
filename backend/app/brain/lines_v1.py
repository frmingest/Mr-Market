"""The Genie's question and the check of its lines, version 1 (S408-AC7, S408-AC8; plan 7, 8 and 12).

Pure but for two files read at each call: the question and the banned-words list. Either one missing or
unreadable raises, so nothing is sent or shown. The check runs when an answer arrives and on every read.

`LINES_VERSION` covers this code and its table, not the banned-words list: a newly banned word hides stored
lines at the next read, and the question and facts that a reading was made from have not changed.

Provenance (constitution rule 3): `specs/408-the-genie/plan.md`. Once frozen, a change is `lines_v2.py`.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Sequence
from collections.abc import Set as AbstractSet
from dataclasses import dataclass
from pathlib import Path
from typing import Final

from app.brain.answer_v1 import PARTS, Answer, Line
from app.brain.banned import Allowed, Banned, lint_string, load_banned
from app.brain.facts_v1 import Fact, facts_text
from app.engine.tables import genie_lines_v1 as t

PROMPT_VERSION: Final = "genie/v1"
LINES_VERSION: Final = t.VERSION
PROMPT_PATH = Path(__file__).resolve().parents[2] / "prompts/genie/v1.md"

_NEEDS_A_VALUE: Final = ("strong", "weak")

_LINK = re.compile(
    r"://|\bwww\.|\b(javascript|vbscript)\s*:|\b(data|mailto|tel|file|ftp|https?):\S"
    r"|[^\W_]\.[^\W\d_]{2,}"
)
_ENTITY = re.compile(r"&(#\w+|\w+);")
_LIST_MARK = re.compile(r"^[-+]\s")
_ROMAN = re.compile(t.ROMAN_NUMERAL)


class MessagesTooLong(ValueError):
    """Ollama would cut them without saying so."""


@dataclass(frozen=True)
class Checked:
    answer: Answer  # the lines that pass, folded, in the order given
    left_out: int


def load_prompt() -> str:
    text = PROMPT_PATH.read_text(encoding="utf-8")
    if not text.strip():
        raise ValueError("the Genie's question is empty")
    return text


def build_messages(facts: Sequence[Fact]) -> list[dict[str, str]]:
    """For Ollama's /api/chat: the fixed question, then the numbered facts and nothing else."""
    load_banned()  # an answer that cannot be checked is not asked for
    messages = [
        {"role": "system", "content": load_prompt()},
        {"role": "user", "content": facts_text(facts)},
    ]
    if sum(len(m["content"].encode()) for m in messages) > t.MAX_MESSAGE_BYTES:
        raise MessagesTooLong("the question and facts do not fit")
    return messages


def _latin(char: str) -> bool:
    if char in t.EXTRA_LETTERS:
        return True
    base = unicodedata.normalize("NFD", char)[0]
    return base.isascii() and base.isalpha()


def _plain(char: str) -> str:
    """The letter without its accent, for matching only: "chèap" is "cheap"."""
    if char in "øØ":
        return "o"
    return "".join(
        c for c in unicodedata.normalize("NFD", char) if not unicodedata.combining(c)
    )


def _views(text: str) -> list[str]:
    """The ways a word can be read: split at signs, with signs inside it dropped, and spelled out."""
    views = []
    for said in (text, "".join(map(_plain, text))):
        low = said.casefold()
        split = re.findall(r"[^\W\d_]+", low)
        joined = [re.sub(r"[\W_]", "", word) for word in low.split()]
        spelled = re.sub(
            r"\b(?:[^\W\d_] )+[^\W\d_]\b",
            lambda m: m.group(0).replace(" ", ""),
            " ".join(split),
        )
        views += [" ".join(split), " ".join(w for w in joined if w), spelled]
    return views


def _holds(views: Sequence[str], words: AbstractSet[str]) -> bool:
    padded = [f" {view} " for view in views]
    return any(f" {word} " in view for word in words for view in padded)


def plain_line(folded: str) -> bool:
    """A folded line that is short, has no number and holds no link or mark-up."""
    if not folded or len(folded) > t.MAX_CHARS:
        return False
    if any(c.isnumeric() for c in folded):
        return False
    # Hidden, control, bidi and combining characters, other scripts and mark-up all fail here.
    if not all(c in t.SIGNS or _latin(c) for c in folded):
        return False
    low = folded.casefold()
    return not (_LINK.search(low) or _ENTITY.search(low) or _LIST_MARK.search(low))


def _passed(text: str, allow: Allowed, banned: Banned) -> str | None:
    """The line as it is shown, folded. None: it is left out."""
    folded = unicodedata.normalize("NFKC", text).strip(" ")
    # Before folding too: "Ⅻ" folds to letters.
    if any(c.isnumeric() for c in text) or not plain_line(folded):
        return None
    # Before the views, which lower the case.
    if _ROMAN.search("".join(map(_plain, folded))):
        return None
    views = _views(folded)
    if _holds(views, t.AMOUNT_WORDS) or _holds(views, t.ADVICE_WORDS):
        return None
    if any(lint_string(view, allow, banned) for view in [folded, *views]):
        return None
    return folded


def check_answer(answer: Answer, facts: Sequence[Fact]) -> Checked:
    """`facts` are the ones that were sent with the question."""
    load_prompt()
    allow, banned = load_banned()
    known = {f.number: f.known for f in facts}
    kept: dict[str, list[Line]] = {part: [] for part in PARTS}
    left_out = 0
    for part in PARTS:
        for line in getattr(answer, part):
            text = _passed(line.text, allow, banned)
            numbers = list(dict.fromkeys(line.facts))
            sent = all(n in known for n in numbers)
            valued = part not in _NEEDS_A_VALUE or any(known.get(n) for n in numbers)
            if text is None or not sent or not valued:
                left_out += 1
            else:
                kept[part].append(Line(text=text, facts=numbers))
    return Checked(Answer(**kept), left_out)
