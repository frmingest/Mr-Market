"""The Genie helper's door key (S408-AC16; plan decision 14). Pure: values in, a yes or no out.

The helper on the owner's computer sends the key in the header `X-Genie-Helper-Key` (`HEADER`). The server
holds it in the setting `GENIE_HELPER_KEY`. No setting, or one under 32 characters: the door is shut.

Only SHA-256 digests are compared, in constant time, so neither the key's length nor its first wrong letter
shows in the timing. `SessionGate` asks before anything reads the body. The key opens the two helper routes
(`open_routes.is_helper`) and nothing else; a session does not open them.
"""

from __future__ import annotations

import hashlib
import hmac
from typing import Final

HEADER: Final = "X-Genie-Helper-Key"
MIN_KEY_CHARS: Final = 32


def is_set(configured: str | None) -> bool:
    """A key long enough to open the door: the Genie is on. Spaces around it (a pasted line end) do not count."""
    return len((configured or "").strip()) >= MIN_KEY_CHARS


def opens(configured: str | None, given: bytes | None) -> bool:
    """`given` is the header's raw value."""
    if not is_set(configured) or given is None:
        return False
    key = (configured or "").strip()
    return hmac.compare_digest(
        hashlib.sha256(key.encode()).digest(), hashlib.sha256(given).digest()
    )
