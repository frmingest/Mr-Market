"""`GET /api/businesses` and `PUT /api/businesses/{company_id}`: each held tower's business, read and picked
(S323-T3, plan "API contracts" and decision 2).

Apart from the world answer, which feeds the nightly frame. No call goes out. A refusal is a code only; a failure is
logged by its type. One log line per write: the outcome, never a company or a name. Sample mode reads no table.
Order of a write: sample mode, content type, size, shape, held or not, store.
"""

from __future__ import annotations

import logging
import uuid
from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

from app.auth.gate import NO_STORE, require_owner
from app.engine.tables import businesses_v1 as t
from app.facts.market.oslo_clock import oslo_time
from app.records.businesses import pick, read_businesses
from app.schemas.businesses_v1 import (
    BusinessError,
    BusinessesV1,
    BusinessRefusedV1,
    BusinessV1,
    NewBusinessV1,
)
from app.web.body import read_capped
from app.world.sample_guard import REFUSED

log = logging.getLogger(__name__)
router = APIRouter()

MAX_BYTES = 1_024
CONTENT_TYPE = "application/json"
SAMPLE = "No businesses in sample mode"

_READ: dict[int | str, dict[str, Any]] = {404: {"description": SAMPLE}}
_WRITE: dict[int | str, dict[str, Any]] = {
    404: {"model": BusinessRefusedV1, "description": "The company is not held now"},
    413: {"model": BusinessRefusedV1, "description": "Over 1 KB"},
    422: {"model": BusinessRefusedV1, "description": "Not one of the twelve"},
}


def _answer(status: int, body: Any) -> JSONResponse:
    return JSONResponse(body, status_code=status, headers=NO_STORE)


def _refuse(status: int, error: BusinessError) -> JSONResponse:
    log.info("business: %s", error)
    return _answer(status, BusinessRefusedV1(error=error).model_dump())


def _failed(doing: str, exc: Exception) -> JSONResponse:
    log.error("%s: failed %s", doing, type(exc).__name__)
    return _answer(500, {"error": "failed"})


def _sample_mode(request: Request) -> bool:
    cfg = getattr(request.app.state, "cfg", None)
    return bool(cfg is not None and cfg.sample_mode)


def _today(request: Request) -> date:
    return oslo_time(request.app.state.clock()).date()


@router.get("/api/businesses", response_model=BusinessesV1, responses=_READ)
def get_businesses(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    if _sample_mode(request):  # before any session opens, so no table is read
        return _answer(404, {"detail": SAMPLE})
    try:
        today = _today(request)
        with request.app.state.db_factory() as session:
            body = BusinessesV1(
                rules_version=t.RULES_VERSION,
                as_of=today,
                companies=read_businesses(session, today),
            )
        return _answer(200, body.model_dump(mode="json"))
    except Exception as exc:  # noqa: BLE001  type only
        return _failed("businesses read", exc)


def _store(
    session: Session, company_id: uuid.UUID, name: str | None, today: date
) -> JSONResponse:
    try:
        item = pick(session, company_id, name, today)
        session.commit()
    except (
        IntegrityError
    ):  # the weekend job made the row between the look and the insert
        session.rollback()
        item = pick(session, company_id, name, today)
        session.commit()
    if item is None:
        return _refuse(404, "not_held")
    log.info("business: stored")
    return _answer(200, item.model_dump(mode="json"))


@router.put(
    "/api/businesses/{company_id}",
    response_model=BusinessV1,
    responses=_WRITE,
    openapi_extra={  # the body is read by hand (capped, never echoed)
        "requestBody": {
            "required": True,
            "content": {CONTENT_TYPE: {"schema": NewBusinessV1.model_json_schema()}},
        }
    },
)
async def put_business(
    company_id: str, request: Request, _: str = Depends(require_owner)
) -> JSONResponse:
    # S402's write guard already answers 403 in front of this; the route refuses on its own too.
    if _sample_mode(request):
        log.info("business: sample_mode")
        return _answer(403, REFUSED)
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind != CONTENT_TYPE:
        return _refuse(422, "not_valid")
    data = await read_capped(request, MAX_BYTES)
    if data is None:
        return _refuse(413, "too_big")
    try:
        asked = NewBusinessV1.model_validate_json(data)
    except ValidationError:
        return _refuse(422, "not_valid")
    try:
        company = uuid.UUID(company_id)
    except ValueError:
        return _refuse(404, "not_held")
    today = _today(request)

    def run() -> JSONResponse:
        try:
            # closing without commit rolls back
            with request.app.state.db_factory() as session:
                return _store(session, company, asked.business, today)
        except Exception as exc:  # noqa: BLE001  type only
            return _failed("business", exc)

    return await run_in_threadpool(run)
