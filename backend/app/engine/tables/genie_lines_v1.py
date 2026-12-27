"""What a Genie line may not hold, version 1 (S408-AC7; plan decisions 7, 8 and 12).

Read by `app/brain/lines_v1.py`, which matches whole words after folding. The banned words are not here:
their one home is `docs/compliance/banned-words.txt`. A dropped line costs little and a wrong one costs
trust, so a doubtful word is in.

Once frozen, a change is `genie_lines_v2.py`, never an edit here.
"""

from __future__ import annotations

from typing import Final

VERSION: Final = "genie_lines_v1"

LINES_A_PART: Final = 6
MAX_CHARS: Final = 240  # characters of the folded line; 241 is left out
MAX_MESSAGE_BYTES: Final = 12_000  # all messages together, in UTF-8

# Letters that count as Latin beside a to z with any accent.
EXTRA_LETTERS: Final = frozenset("æÆøØß")
# Signs a plain sentence uses. Every other sign drops the line, so mark-up needs no list.
SIGNS: Final = frozenset(" .,;:!?'\"()-+/&$’‘“”–—")


def _words(said: str) -> list[str]:
    return said.split()


_UNITS = _words("one two three four five six seven eight nine")
_TEENS = _words(
    "ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen"
)
_TENS = _words("twenty thirty forty fifty sixty seventy eighty ninety")
_BIG = _words("hundred thousand million billion trillion")
# "first" and "second" are left out: they order years more often than they size anything.
# "one" is in, though "no one" is lost with it. "quarter" and "third" are in as parts of a whole.
_PARTS = _words(
    "half halves halved halving third thirds quarter quarters fourth fifth sixth "
    "seventh eighth ninth tenth tenths hundredth hundredths halfway"
)
_TIMES = _words(
    "double doubles doubled doubling triple triples tripled tripling treble trebled "
    "quadruple quadrupled twice thrice twofold manyfold"
)
_OTHER = _words(
    "zero nil dozen dozens percent percentage percentages pct decade decades century "
    "centuries"
)

AMOUNT_WORDS: Final = frozenset(
    [*_UNITS, *_TEENS, *_TENS, *_BIG, *_PARTS, *_TIMES, *_OTHER]
    + [f"{word}s" for word in _BIG]
    + [f"{word}fold" for word in [*_UNITS, *_TEENS, *_TENS, *_BIG]]
    + [f"{tens}{unit}" for tens in _TENS for unit in _UNITS]
    + ["per cent", "per cents"]
)

# Kept on purpose: "holds", "held", "holding", "holdings" and "investment(s)" describe a company.
# "hold" alone is a rating or an order, so "hold cash" is lost with it.
ADVICE_WORDS: Final = frozenset(
    _words(
        "should shouldn shouldnt must mustn mustnt ought oughtn oughtnt "
        "you your yours yourself yourselves youre youve youll youd "
        "cheap cheaper cheapest cheaply expensive pricey overpriced underpriced "
        "undervalued overvalued attractive unattractive opportunity opportunities worth "
        "worthwhile hold invest invests invested investing investor investors "
        "purchase purchases purchasing consider avoid wait exit entry wise unwise"
    )
    + ["under valued", "over valued", "under priced", "over priced", "fair value"]
)
