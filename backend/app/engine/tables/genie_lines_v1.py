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
    "seventh eighth ninth tenth tenths eleventh twelfth twentieth hundredth hundredths "
    "thousandth thousandths millionth millionths billionth billionths trillionth "
    "trillionths halfway couple couples"
)
_TIMES = _words(
    "double doubles doubled doubling triple triples tripled tripling treble trebled "
    "quadruple quadrupled twice thrice twofold manyfold"
)
_OTHER = _words(
    "zero nil zilch nought noughts naught dozen dozens percent percentage percentages "
    "pct decade decades century centuries"
)

AMOUNT_WORDS: Final = frozenset(
    [*_UNITS, *_TEENS, *_TENS, *_BIG, *_PARTS, *_TIMES, *_OTHER]
    + [f"{word}s" for word in _BIG]
    + [f"{word}fold" for word in [*_UNITS, *_TEENS, *_TENS, *_BIG]]
    + [f"{tens}{unit}" for tens in _TENS for unit in _UNITS]
    + ["per cent", "per cents"]
)

# A Roman numeral of two or more letters in capitals: "XII times". "CD" and its like are lost.
ROMAN_NUMERAL: Final = r"(?<![^\W\d_])[IVXLCDM]{2,}(?:st|nd|rd|th|x|fold)?(?![^\W\d_])"

# Kept on purpose: "holds", "held", "holding", "holdings" and "investment(s)" describe a company.
# "hold" alone is a rating or an order, so "hold cash" is lost with it. In the same way "keep" and "add"
# are out and "keeps" and "adds" pass. "stock" is lost even where it means goods in store.
ADVICE_WORDS: Final = frozenset(
    _words(
        "should shouldn shouldnt must mustn mustnt ought oughtn oughtnt "
        "you your yours yourself yourselves youre youve youll youd "
        "cheap cheaper cheapest cheaply expensive pricey overpriced underpriced "
        "undervalued overvalued attractive unattractive opportunity opportunities worth "
        "worthwhile hold invest invests invested investing investor investors "
        "purchase purchases purchasing consider avoid wait exit entry wise unwise "
        "price prices priced pricing stock stocks stake stakes position positions "
        "deal deals steal steals bargains gem keep add load loads loading "
        "unload unloads unloading dump dumps dumped dumping grab grabs grabbing "
        "offload ditch shun skip scoop lighten bet bets gamble "
        "advised advisable recommends recommended"
    )
    + ["under valued", "over valued", "under priced", "over priced", "fair value"]
    + ["good value", "great value"]
    # Plain orders that hold no word above.
    + ["now is", "good time", "right time", "great time", "time to", "time for"]
    + ["get in", "get into", "get out", "get more", "get some", "get rid"]
    + ["jump in", "go in", "go for it", "go all in", "go long", "short it"]
    + ["stay in", "stay out", "stay away", "walk away", "run away", "steer clear"]
    + ["stand aside", "sit tight", "hang on", "hang onto", "stick with", "leave it"]
    + ["let it go", "let go", "pass on it", "pass on this", "own it", "own more"]
    + ["pick it up", "pick some up", "pick up some", "snap up", "snap it up"]
    + ["top up", "top it up", "cash out", "take profit", "take profits", "take gains"]
    + ["lock in", "cut losses", "reduce exposure", "increase exposure", "put money"]
    + ["better to", "best to", "do not miss", "let us", "let s"]
)
