"""The helper's two routes (S408-T5; plan decisions 13 and 14, "API contracts"). The key opens them, not a session.

POST /api/genie/helper/next  {"state": ready|busy|no_ollama|no_model, "model": "qwen3:14b"}
     200 {"id", "messages", "schema"} only to "ready" with a wish waiting; else 204. 413 over 1 KB; 422 other shape.
POST /api/genie/helper/{id}  {"answer": <Ollama's message text, or it decoded>} or {"failed": <code>}
     204; 409 the wish no longer waits; 413 over 64 KB. Any other body fails the wish at once ("bad_shape", 204).
`<code>` is one of `genie.HELPER_REASONS`. Both: 401 without the key; 403 in the sample town.

Bytes are counted as they arrive, whatever Content-Length says. Answers are fixed codes. A failure is logged
by its type only: never the key, the body, a company, a fact or a line.
"""

from __future__ import annotations

import json
import logging
import uuid
from collections.abc import Callable
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse, Response

from app.auth.gate import NO_STORE, require_helper
from app.config.auth_settings import AuthSettings
from app.records import genie
from app.records.genie_model import fits_model
from app.records.helper_word import SAID, HelperWord, Said
from app.web.body import read_capped
from app.world.sample_guard import REFUSED

log = logging.getLogger(__name__)

PREFIX = "/api/genie/helper"
MAX_ANSWER_BYTES = 64 * 1024
MAX_WORD_BYTES = 1024


def _answer(status: int, body: Any) -> JSONResponse:
    return JSONResponse(body, status_code=status, headers=NO_STORE)


def _nothing() -> Response:
    return Response(status_code=204, headers=NO_STORE)


def _refuse(status: int, error: str) -> JSONResponse:
    log.info("genie helper: %s", error)
    return _answer(status, {"error": error})


def _json(data: bytes) -> object:
    """The decoded body, or None for what is not JSON."""
    try:
        return json.loads(data)
    except (ValueError, RecursionError):
        return None


def _word(data: bytes) -> tuple[Said, str] | None:
    body = _json(data)
    if not isinstance(body, dict) or set(body) != {"state", "model"}:
        return None
    state, model = body["state"], body["model"]
    if state not in SAID or not isinstance(model, str) or not fits_model(model):
        return None
    return state, model


def _hand_in(
    db: Session, reading_id: uuid.UUID, data: bytes, now: datetime
) -> Response:
    body = _json(data)
    if isinstance(body, dict) and set(body) == {"answer"}:
        kept = genie.finish(db, reading_id, body["answer"], now) != "refused"
    else:
        said = (
            body["failed"]
            if isinstance(body, dict) and set(body) == {"failed"}
            else None
        )
        code = (
            said
            if isinstance(said, str) and said in genie.HELPER_REASONS
            else "bad_shape"
        )
        kept = genie.fail(db, reading_id, code, now)
    db.commit()  # also when refused: a wish that ran out of time is written down
    if not kept:
        return _refuse(409, "not_waiting")
    log.info("genie helper: handed in")
    return _nothing()


async def _in_session(
    request: Request, work: Callable[[Session], Response]
) -> Response:
    def run() -> Response:
        try:
            # closing without commit rolls back
            with request.app.state.db_factory() as db:
                return work(db)
        except Exception as exc:  # noqa: BLE001  the message may hold facts or lines: type only
            log.error("genie helper: failed %s", type(exc).__name__)
            return _answer(500, {"error": "failed"})

    return await run_in_threadpool(run)


def build_router(
    cfg: AuthSettings, clock: Callable[[], datetime], word: HelperWord
) -> APIRouter:
    router = APIRouter()

    @router.post(f"{PREFIX}/next")
    async def next_one(request: Request, _: None = Depends(require_helper)) -> Response:
        # S402's write guard already answers 403 in front of this; the route refuses on its own too.
        if cfg.sample_mode:
            return _answer(403, REFUSED)
        data = await read_capped(request, MAX_WORD_BYTES)
        if data is None:
            return _refuse(413, "too_big")
        said = _word(data)
        if said is None:
            return _refuse(422, "not_valid")
        state, model = said
        now = clock()
        word.hear(state, now)
        if state != "ready":
            return _nothing()

        def take(db: Session) -> Response:
            wish = genie.next_wish(db, model, now)
            db.commit()  # taken before it is handed out
            if wish is None:
                return _nothing()
            return _answer(
                200,
                {"id": str(wish.id), "messages": wish.messages, "schema": wish.schema},
            )

        return await _in_session(request, take)

    @router.post(f"{PREFIX}/{{reading_id}}")
    async def hand_in(
        reading_id: str, request: Request, _: None = Depends(require_helper)
    ) -> Response:
        if cfg.sample_mode:
            return _answer(403, REFUSED)
        now = clock()
        word.alive(now)
        data = await read_capped(request, MAX_ANSWER_BYTES)
        if data is None:
            return _refuse(413, "too_big")
        wish = uuid.UUID(reading_id)  # the gate let only an id's shape through
        return await _in_session(request, lambda db: _hand_in(db, wish, data, now))

    return router
