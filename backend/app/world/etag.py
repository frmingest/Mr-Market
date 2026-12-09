"""The tag of a world answer: a hash of the body, so the same inputs give the same tag."""

from __future__ import annotations

import hashlib
import json

from app.schemas.world_v1 import WorldStateV1

PREFIX = "w1-"


def etag_for(state: WorldStateV1) -> str:
    """`"w1-"` plus 32 hex of SHA-256 over the sorted-key JSON body, in quotes."""
    body = json.dumps(
        state.model_dump(mode="json"),
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    digest = hashlib.sha256(body.encode("utf-8")).hexdigest()[:32]
    return f'"{PREFIX}{digest}"'


def matches(header: str | None, tag: str) -> bool:
    """True when the client's `If-None-Match` lists this tag (weak marks ignored) or is `*`."""
    if not header:
        return False
    for part in header.split(","):
        candidate = part.strip().removeprefix("W/")
        if candidate == "*" or candidate == tag:
            return True
    return False
