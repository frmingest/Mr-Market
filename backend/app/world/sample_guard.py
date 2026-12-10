"""The sample write guard (S402-AC7, plan decision 4): deny by default while sample mode is on.

Pure rules first: `normalise(path)` and `refuses_write(method, path, sample_mode)` take strings and return a path or a
bool; no I/O. Then the ASGI middleware, added just before `SessionGate`, so a signed-out request meets the gate's 401
before this 403.

Only reads (GET, HEAD, OPTIONS) and the two exempt session routes pass. Everything else is refused, new routes included.
"""

from __future__ import annotations

import re

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
EXEMPT_PATHS = frozenset({"/api/auth/login", "/api/auth/logout"})
REFUSED = {"detail": "This is the sample town: nothing is saved."}
_SLASHES = re.compile(r"/{2,}")


def normalise(path: str) -> str:
    """Lower case, doubled slashes collapsed, trailing slash removed. The root stays `/`."""
    collapsed = _SLASHES.sub("/", path.lower())
    if not collapsed.startswith("/"):
        collapsed = "/" + collapsed
    return collapsed.rstrip("/") or "/"


def refuses_write(method: str, path: str, sample_mode: bool) -> bool:
    if not sample_mode:
        return False
    if method.upper() in SAFE_METHODS:
        return False
    return normalise(path) not in EXEMPT_PATHS


class SampleWriteGuard:
    def __init__(self, app: ASGIApp, *, enabled: bool) -> None:
        self.app = app
        self.enabled = enabled

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and refuses_write(
            scope["method"], scope["path"], self.enabled
        ):
            response = JSONResponse(
                REFUSED, status_code=403, headers={"Cache-Control": "no-store"}
            )
            await response(scope, receive, send)
            return
        await self.app(scope, receive, send)
