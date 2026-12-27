"""The owner's three Genie routes (S408-T6, plan "API contracts"). His session opens them; all answer `no-store`.

    GET  /api/genie               who can be studied, and the helper's state
    GET  /api/genie/{company_id}  the newest reading of one held company
    POST /api/genie/wishes        {"company": id} or {"all": true}: 202 {"asked": n}

With no helper key the lamp is cold: stored readings still open and a wish answers 409 "off". The sample town
reads 404 and writes 403, before any table is read. A wish is `application/json`, which a form on another page
cannot send (as S104's whys), of at most 1 KB counted as received. The reads write nothing. A failure, a missing
banned-words list or question among them, is 500 "failed", logged by its type only: never a company, a fact,
a line or the key.
"""

from __future__ import annotations

import json
import logging
import uuid
from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

from app.auth import helper_key
from app.auth.gate import NO_STORE, require_owner
from app.facts.market.oslo_clock import oslo_time
from app.records import genie, genie_panel
from app.records.helper_word import helper_state
from app.schemas.genie_v1 import (
    GenieAskedV1,
    GenieCompanyV1,
    GenieError,
    GenieFactV1,
    GeniePartsV1,
    GenieReadingV1,
    GenieRefusedV1,
    GenieV1,
    WishAllV1,
    WishCompanyV1,
)
from app.web.body import read_capped
from app.world.sample_guard import REFUSED

log = logging.getLogger(__name__)
router = APIRouter()

MAX_BYTES = 1024
CONTENT_TYPE = "application/json"
SAMPLE = "No Genie in sample mode"

_STATUS: dict[GenieError, int] = {
    "off": 409,
    "cannot": 409,
    "nothing_new": 409,
    "not_held": 404,
    "no_reading": 404,
    "too_big": 413,
    "not_valid": 422,
}
_LIST: dict[int | str, dict[str, Any]] = {404: {"description": SAMPLE}}
_ONE: dict[int | str, dict[str, Any]] = {
    404: {"model": GenieRefusedV1, "description": "Not held, or no reading"}
}
_WISH: dict[int | str, dict[str, Any]] = {
    404: {"model": GenieRefusedV1, "description": "The company is not held"},
    409: {"model": GenieRefusedV1, "description": "Off, cannot, or nothing new"},
    413: {"model": GenieRefusedV1, "description": "Over 1 KB"},
    422: {"model": GenieRefusedV1, "description": "Not one company or all"},
}
_BODY = {
    "requestBody": {
        "required": True,
        "content": {
            CONTENT_TYPE: {
                "schema": {
                    "oneOf": [
                        WishCompanyV1.model_json_schema(),
                        WishAllV1.model_json_schema(),
                    ]
                }
            }
        },
    }
}


def _answer(status: int, body: Any) -> JSONResponse:
    return JSONResponse(body, status_code=status, headers=NO_STORE)


def _refuse(error: GenieError) -> JSONResponse:
    log.info("genie: %s", error)
    return _answer(_STATUS[error], GenieRefusedV1(error=error).model_dump())


def _sample_mode(request: Request) -> bool:
    cfg = getattr(request.app.state, "cfg", None)
    return bool(cfg is not None and cfg.sample_mode)


def _on(request: Request) -> bool:
    return helper_key.is_set(request.app.state.cfg.genie_helper_key)


def _run(
    request: Request, doing: str, work: Callable[[Session], JSONResponse]
) -> JSONResponse:
    try:
        # closing without commit rolls back
        with request.app.state.db_factory() as db:
            return work(db)
    except Exception as exc:  # noqa: BLE001  the message may hold facts or lines: type only
        log.error("genie %s: failed %s", doing, type(exc).__name__)
        return _answer(500, {"error": "failed"})


@router.get("/api/genie", response_model=GenieV1, responses=_LIST)
def get_genie(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    if _sample_mode(request):  # before any session opens, so no table is read
        return _answer(404, {"detail": SAMPLE})

    def work(db: Session) -> JSONResponse:
        now = request.app.state.clock()
        companies = []
        for study in genie.studies(db, oslo_time(now).date(), now):
            state, reason = genie_panel.panel_state(
                study.shelf, study.state, study.reason, study.current
            )
            made = study.reading.made_at if study.reading else None
            companies.append(
                GenieCompanyV1(
                    id=str(study.company.id),
                    name=study.company.name,
                    state=state,
                    reason=reason,
                    year=study.shelf.year,
                    reading_on=oslo_time(made).date() if made else None,
                )
            )
        body = GenieV1(
            on=_on(request),
            helper=helper_state(request.app.state.helper_word.last, now),
            companies=companies,
        )
        return _answer(200, body.model_dump(mode="json"))

    return _run(request, "list", work)


@router.get("/api/genie/{company_id}", response_model=GenieReadingV1, responses=_ONE)
def get_reading(
    request: Request, company_id: str, _: str = Depends(require_owner)
) -> JSONResponse:
    if _sample_mode(request):
        return _answer(404, {"detail": SAMPLE})
    try:
        key = uuid.UUID(company_id)
    except ValueError:
        return _refuse("not_held")

    def work(db: Session) -> JSONResponse:
        today = oslo_time(request.app.state.clock()).date()
        found = genie.one_reading(db, key, today)
        if found is None:
            return _refuse("no_reading")
        if found == "not_held":
            return _refuse("not_held")
        body = GenieReadingV1(
            made_on=oslo_time(found.made_at).date(),
            model=found.model,
            current=found.current,
            older=found.older,
            left_out=found.left_out,
            parts=GeniePartsV1.model_validate(found.answer.model_dump()),
            facts=[
                GenieFactV1(number=f.number, text=f.text, known=f.known)
                for f in found.facts
            ],
        )
        return _answer(200, body.model_dump(mode="json"))

    return _run(request, "reading", work)


def _parse(data: bytes) -> WishCompanyV1 | WishAllV1 | None:
    try:
        body = json.loads(data)
    except (ValueError, RecursionError):
        return None
    if not isinstance(body, dict):
        return None
    if set(body) == {"company"} and isinstance(body["company"], str):
        return WishCompanyV1(company=body["company"])
    if set(body) == {"all"} and body["all"] is True:  # 1 is not true
        return WishAllV1(all=True)
    return None


def _wish(db: Session, request: Request, data: bytes) -> JSONResponse:
    wish = _parse(data)
    if wish is None:
        return _refuse("not_valid")
    now = request.app.state.clock()
    today = oslo_time(now).date()
    if isinstance(wish, WishAllV1):
        asked = genie.ask_all(db, today, now)
        nothing = not asked and not genie_panel.any_waiting(db, today)
        db.commit()  # also then: a wish that ran out of time is written down
        if nothing:
            return _refuse("nothing_new")
    else:
        try:
            company = uuid.UUID(wish.company)
        except ValueError:
            return _refuse("not_held")
        said = genie.ask_one(db, company, today, now)
        db.commit()
        if said == "not_held" or said == "cannot" or said == "nothing_new":
            return _refuse(said)
        asked = int(said == "asked")
    log.info("genie: asked")
    return _answer(202, GenieAskedV1(asked=asked).model_dump())


@router.post(
    "/api/genie/wishes",
    status_code=202,
    response_model=GenieAskedV1,
    responses=_WISH,
    openapi_extra=_BODY,
)
async def post_wish(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    # S402's write guard already answers 403 in front of this; the route refuses on its own too.
    if _sample_mode(request):
        return _answer(403, REFUSED)
    if not _on(request):
        return _refuse("off")
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind != CONTENT_TYPE:
        return _refuse("not_valid")
    data = await read_capped(request, MAX_BYTES)
    if data is None:
        return _refuse("too_big")
    return await run_in_threadpool(
        _run, request, "wish", lambda db: _wish(db, request, data)
    )
