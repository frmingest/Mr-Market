"""What may stand as a model's name (S408 plan decision 14): at the helper's door and when a copy is restored."""

from __future__ import annotations

import re

from app.brain.banned import lint_string, load_banned

# A short name such as "qwen3:14b". No slash, and no dot before two letters: never an address.
_PART = r"[A-Za-z0-9](?:[A-Za-z0-9_-]|\.(?![A-Za-z]{2}))"
_MODEL = re.compile(_PART + r"{0,39}(?::" + _PART + r"{0,38})?")


def fits_model(name: str) -> bool:
    """A short name with no banned word, read split at signs: a stolen key cannot show "sell-now".
    Raises if the banned-words list is missing."""
    if _MODEL.fullmatch(name) is None:
        return False
    allow, banned = load_banned()
    split = " ".join(re.findall(r"[^\W\d_]+", name))
    return not any(lint_string(said, allow, banned) for said in (name, split))
