"""Route walk helper (S901-T3, moved here by S402-T3 so more than one test can walk the app's routes)."""

from __future__ import annotations

from collections.abc import Iterable, Iterator
from typing import Any


def all_routes(routes: Iterable[Any]) -> Iterator[Any]:
    """Flatten routers the app includes (FastAPI wraps them)."""
    for route in routes:
        inner = getattr(route, "original_router", None)
        if inner is not None:
            yield from all_routes(inner.routes)
        else:
            yield route
