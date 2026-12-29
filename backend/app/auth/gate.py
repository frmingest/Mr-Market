"""The one session check (S901-AC13, plan decision 9): an ASGI middleware before routing.

It sorts each request with `open_routes.classify`. A guarded request without a valid session gets 401 here, so an
unknown path never reaches the router (never 404, never 304). `require_owner` reads this result for routes.
The Genie helper's two paths take the helper's key instead (S408-AC16), checked here, before any body is read;
`require_helper` reads that result, so a session never opens them.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException, Request
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.responses import HTMLResponse, JSONResponse, Response
from starlette.types import ASGIApp, Receive, Scope, Send

from app.auth import helper_key, open_routes, store
from app.config.auth_settings import AuthSettings

log = logging.getLogger(__name__)

COOKIE_NAME = "__Host-mm_session"
SIGN_IN_FIRST = {"detail": "Sign in first"}
NO_STORE = {"Cache-Control": "no-store"}
_STATE_KEY = "owner_session_id"
_HELPER_STATE_KEY = "genie_helper"
_HELPER_HEADER = helper_key.HEADER.lower().encode()

LOGIN_PLACEHOLDER = (
    "<!doctype html><html lang=en><head><meta charset=utf-8><title>Sign in</title></head>"
    "<body><main><h1>Sign in</h1></main></body></html>"
)


def login_page() -> Response:
    """Bare login screen; S901-T4 serves the built login.html instead."""
    return HTMLResponse(LOGIN_PLACEHOLDER, headers={**NO_STORE, "Vary": "Cookie"})


def _cookie(headers: list[tuple[bytes, bytes]], name: str) -> str:
    for key, value in headers:
        if key == b"cookie":
            for part in value.decode("latin-1").split(";"):
                k, _, v = part.strip().partition("=")
                if k == name:
                    return v
    return ""


def _header(headers: list[tuple[bytes, bytes]], name: bytes) -> str | None:
    for key, value in headers:
        if key == name:
            return value.decode("latin-1")
    return None


class SessionGate:
    def __init__(
        self,
        app: ASGIApp,
        *,
        cfg: AuthSettings,
        clock: Callable[[], datetime],
        db_factory: Callable[[], Session],
        login_page: Callable[[], Response] = login_page,
    ) -> None:
        self.app = app
        self.cfg = cfg
        self.clock = clock
        self.db_factory = db_factory
        self.login_page = login_page
        self.assets_dir = Path(cfg.frontend_dist_dir) / "assets"

    def _find_session(self, token: str) -> str | None:
        try:
            with self.db_factory() as db:
                row = store.find_valid_session(db, self.cfg, token, now=self.clock())
                return str(row.id) if row is not None else None
        except Exception as exc:  # noqa: BLE001  fail closed; log the type only, never a value
            log.warning("session lookup failed: %s", type(exc).__name__)
            return None

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = scope["headers"]
        kind = open_routes.classify(
            scope["method"],
            scope["path"],
            _header(headers, b"accept"),
            assets_dir=self.assets_dir,
        )
        if kind == "open":
            await self.app(scope, receive, send)
            return
        if kind == "helper":
            given = next((v for k, v in headers if k == _HELPER_HEADER), None)
            if helper_key.opens(self.cfg.genie_helper_key, given):
                scope.setdefault("state", {})[_HELPER_STATE_KEY] = True
                await self.app(scope, receive, send)
                return
            refused = JSONResponse(SIGN_IN_FIRST, status_code=401, headers=NO_STORE)
            await refused(scope, receive, send)
            return
        token = _cookie(headers, COOKIE_NAME)
        owner = await run_in_threadpool(self._find_session, token) if token else None
        if owner is not None:
            scope.setdefault("state", {})[_STATE_KEY] = owner
            await self.app(scope, receive, send)
            return
        response: Response
        if kind == "page":
            response = self.login_page()
        else:
            response = JSONResponse(SIGN_IN_FIRST, status_code=401, headers=NO_STORE)
        await response(scope, receive, send)


def require_owner(request: Request) -> str:
    """Route dependency: the gate's result. Refuses on its own if the gate did not vouch for the request."""
    owner = request.scope.get("state", {}).get(_STATE_KEY)
    if not owner:
        raise HTTPException(status_code=401, detail="Sign in first", headers=NO_STORE)
    return str(owner)


def require_helper(request: Request) -> None:
    """Route dependency: the helper's key opened this request. A session does not."""
    if not request.scope.get("state", {}).get(_HELPER_STATE_KEY):
        raise HTTPException(status_code=401, detail="Sign in first", headers=NO_STORE)
