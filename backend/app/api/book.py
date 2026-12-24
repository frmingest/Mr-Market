"""`GET /api/book` and `PUT /api/book/moods`: the Book of Wisdom's pages (S108-T1, plan "API contracts").

The browser may ask for the moods page and no other, so only that path exists (S108-AC10). It sends no body, and one
sent anyway is never read. The four days are judged in the browser; the server takes its word (plan, "One choice to
know"). A failure is caught here and logged by its type.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy.exc import IntegrityError
from starlette.responses import JSONResponse

from app.auth.gate import NO_STORE, require_owner
from app.facts.market.oslo_clock import oslo_time
from app.records.book import open_page, opened_days
from app.schemas.book_v1 import BookPageV1, BookV1, PageOpenedV1
from app.world.sample_guard import REFUSED

log = logging.getLogger(__name__)
router = APIRouter()

SAMPLE = "No Book in sample mode"
_READ: dict[int | str, dict[str, Any]] = {404: {"description": SAMPLE}}


def _answer(status: int, body: Any) -> JSONResponse:
    return JSONResponse(body, status_code=status, headers=NO_STORE)


def _failed(doing: str, exc: Exception) -> JSONResponse:
    log.error("%s: failed %s", doing, type(exc).__name__)
    return _answer(500, {"error": "failed"})


def _sample_mode(request: Request) -> bool:
    cfg = getattr(request.app.state, "cfg", None)
    return bool(cfg is not None and cfg.sample_mode)


@router.get("/api/book", response_model=BookV1, responses=_READ)
def get_book(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    if _sample_mode(request):  # before any session opens, so no table is read
        return _answer(404, {"detail": SAMPLE})
    try:
        with request.app.state.db_factory() as session:
            pages = [
                BookPageV1(page=page, opened_on=day)
                for page, day in opened_days(session).items()
            ]
        return _answer(200, BookV1(pages=pages).model_dump(mode="json"))
    except Exception as exc:  # noqa: BLE001  type only
        return _failed("book read", exc)


@router.put("/api/book/moods", response_model=PageOpenedV1)
def put_moods(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    # S402's write guard already answers 403 in front of this; the route refuses on its own too.
    if _sample_mode(request):
        return _answer(403, REFUSED)
    try:
        today = oslo_time(request.app.state.clock()).date()
        with request.app.state.db_factory() as session:  # no commit: rolls back
            try:
                day, opened = open_page(session, "moods", today)
                session.commit()
            except IntegrityError:  # another device got there first: look again
                session.rollback()
                day, opened = open_page(session, "moods", today)
                session.commit()
        log.info("book: %s", "opened" if opened else "already open")
        body = PageOpenedV1(opened_on=day, opened=opened)
        return _answer(200, body.model_dump(mode="json"))
    except Exception as exc:  # noqa: BLE001  type only
        return _failed("book", exc)
