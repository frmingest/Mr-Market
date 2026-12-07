"""Login, logout and me (S901-AC1, AC5, AC6, AC7, AC10).

The body is parsed by hand: anything but a 1 to 1,024 character `passphrase` string is a counted failure with the
same answer as a wrong passphrase. A process lock lets one hash run at a time. The 429 check comes before any
hashing, and a 429 is never counted. Hashing runs in a threadpool. Nothing secret is logged: only outcome names.
"""

from __future__ import annotations

import hmac
import json
import logging
import threading
from collections.abc import Callable
from datetime import datetime

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse, Response

from app.auth import caller as caller_rules
from app.auth import store
from app.auth.gate import COOKIE_NAME, NO_STORE, require_owner
from app.auth.passphrase import verify_passphrase
from app.config.auth_settings import AuthSettings

log = logging.getLogger(__name__)

MAX_PASSPHRASE_CHARS = 1024
MAX_BODY_BYTES = 8 * 1024
WRONG = {"detail": "That did not work"}


async def _read_passphrase(request: Request) -> str | None:
    """The passphrase, or None for anything that is not a 1 to 1,024 character string. Never raises."""
    raw = b""
    try:
        async for chunk in request.stream():
            raw += chunk
            if len(raw) > MAX_BODY_BYTES:
                return None
        data = json.loads(raw.decode("utf-8"))
    except (ValueError, RuntimeError):  # bad bytes, bad JSON, client gone
        return None
    value = data.get("passphrase") if isinstance(data, dict) else None
    if isinstance(value, str) and 1 <= len(value) <= MAX_PASSPHRASE_CHARS:
        return value
    return None


def _matches(cfg: AuthSettings, candidate: str) -> bool:
    """Owner passphrase, or the CI test passphrase only with sample mode on and production off (AC7)."""
    ok = verify_passphrase(candidate, cfg.owner_passphrase_hash)  # always hashes
    test = cfg.test_owner_passphrase
    if test and cfg.sample_mode and not cfg.is_production:
        ok = hmac.compare_digest(candidate.encode(), test.encode()) or ok
    return ok


_COOKIE_ARGS: dict[str, object] = {
    "httponly": True,
    "secure": True,
    "samesite": "strict",
    "path": "/",
}


def build_router(
    cfg: AuthSettings, clock: Callable[[], datetime], db_factory: Callable[[], Session]
) -> APIRouter:
    router = APIRouter(prefix="/api/auth")
    lock = threading.Lock()

    def locked_out(caller: str) -> int | None:
        with db_factory() as db:
            return store.retry_after(db, cfg, caller, now=clock())

    def refuse(wait: int) -> JSONResponse:
        return JSONResponse(
            {"detail": "Too many tries", "retry_after_seconds": wait},
            status_code=429,
            headers={**NO_STORE, "Retry-After": str(wait)},
        )

    def attempt(candidate: str | None, caller: str) -> tuple[str, int | str | None]:
        """('locked', seconds) | ('wrong', None) | ('ok', token). One at a time; checks the lock first."""
        with lock:
            wait = locked_out(caller)
            if wait is not None:
                return "locked", wait
            matched = _matches(cfg, candidate if candidate is not None else "")
            with db_factory() as db:
                if candidate is not None and matched:
                    return "ok", store.create_session(db, cfg, now=clock())
                store.record_failure(db, cfg, caller, now=clock())
            return "wrong", None

    @router.post("/login")
    async def login(request: Request) -> Response:
        caller = caller_rules.caller_key(
            request.headers.get("x-forwarded-for"),
            request.client.host if request.client else None,
            hops=cfg.trusted_proxy_hops,
        )
        # Cheap pre-check: a locked caller never waits for the lock or the hash.
        try:
            wait = await run_in_threadpool(locked_out, caller)
        except Exception as exc:  # noqa: BLE001  database down: same line as a wrong try, no cookie
            log.error("login failed to run: %s", type(exc).__name__)
            return JSONResponse(WRONG, status_code=401, headers=NO_STORE)
        if wait is not None:
            return refuse(wait)
        candidate = await _read_passphrase(request)
        try:
            outcome, value = await run_in_threadpool(attempt, candidate, caller)
        except Exception as exc:  # noqa: BLE001  database down: same line as a wrong try, no cookie
            log.error("login failed to run: %s", type(exc).__name__)
            return JSONResponse(WRONG, status_code=401, headers=NO_STORE)
        if outcome == "locked":
            return refuse(int(value or 1))
        if outcome == "ok":
            response = Response(status_code=204, headers=NO_STORE)
            response.set_cookie(
                COOKIE_NAME,
                str(value),
                max_age=cfg.session_max_age_hours * 3600,
                **_COOKIE_ARGS,  # type: ignore[arg-type]
            )
            log.info("login ok")
            return response
        log.info("login refused")
        return JSONResponse(WRONG, status_code=401, headers=NO_STORE)

    @router.post("/logout")
    async def logout(request: Request, _: str = Depends(require_owner)) -> Response:
        token = request.cookies.get(COOKIE_NAME, "")

        def drop() -> None:
            with db_factory() as db:
                store.delete_session(db, cfg, token)

        await run_in_threadpool(drop)
        response = Response(status_code=204, headers=NO_STORE)
        response.set_cookie(COOKIE_NAME, "", max_age=0, **_COOKIE_ARGS)  # type: ignore[arg-type]
        return response

    @router.get("/me")
    async def me(_: str = Depends(require_owner)) -> Response:
        return Response(status_code=204, headers=NO_STORE)

    return router
