"""`GET /api/whys` and `POST /api/whys`: the owner's whys, read and pinned (S104-T2, plan "API contracts").

The words are private (S104-AC7). A refusal is a code only. A failure is caught here and logged by its type, so no
traceback (which would carry the words) is ever written. One log line per write: the outcome, never an id or a text.
The wall kept with a why is copied from the world as built at that moment, never taken from the browser (S104-AC4).
Order of a write: sample mode, content type, size, shape, the two lines, held or not, store.
"""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

from app.auth.gate import NO_STORE, require_owner
from app.facts.market.oslo_clock import oslo_time
from app.models.whys import Why
from app.records.why_text import WhyRefusal, read_why
from app.records.whys import current_whys, pin
from app.schemas.whys_v1 import NewWhyV1, WhyError, WhyRefusedV1, WhysV1, WhyV1
from app.schemas.world_v1 import Fact, WorldStateV1
from app.world.build import build_world
from app.world.sample_guard import REFUSED
from app.world.sources import RealSource

log = logging.getLogger(__name__)
router = APIRouter()

MAX_BYTES = 8_192
CONTENT_TYPE = "application/json"
SAMPLE = "No whys in sample mode"

_READ: dict[int | str, dict[str, Any]] = {404: {"description": SAMPLE}}
_WRITE: dict[int | str, dict[str, Any]] = {
    404: {"model": WhyRefusedV1, "description": "The company is not held now"},
    413: {"model": WhyRefusedV1, "description": "Over 8 KB"},
    422: {"model": WhyRefusedV1, "description": "A line is empty or too long"},
}
# The body is read by hand (capped, never echoed), so its shape is named for the contract here.
_BODY: dict[str, Any] = {
    "requestBody": {
        "required": True,
        "content": {CONTENT_TYPE: {"schema": NewWhyV1.model_json_schema()}},
    }
}


def _answer(status: int, body: Any) -> JSONResponse:
    return JSONResponse(body, status_code=status, headers=NO_STORE)


def _refuse(status: int, error: WhyError) -> JSONResponse:
    log.info("why: %s", error)
    return _answer(status, WhyRefusedV1(error=error).model_dump())


def _failed(doing: str, exc: Exception) -> JSONResponse:
    log.error("%s: failed %s", doing, type(exc).__name__)  # the message may hold words
    return _answer(500, {"error": "failed"})


def _sample_mode(request: Request) -> bool:
    cfg = getattr(request.app.state, "cfg", None)
    return bool(cfg is not None and cfg.sample_mode)


def _world(session: Session, now: datetime) -> WorldStateV1:
    return build_world(RealSource(session, lambda: oslo_time(now).date()).inputs())


def _item(row: Why) -> WhyV1:
    return WhyV1(
        id=str(row.id),
        company=str(row.company_id),
        why=row.why,
        wrong_if=row.wrong_if,
        written_on=row.written_on,
        wall_then=Fact(
            value=row.wall_value,
            reason=row.wall_reason,
            source=row.wall_source,
            as_of=row.wall_as_of,
        ),
        world_rules=row.world_rules,
    )


async def _read_capped(request: Request) -> bytes | None:
    """The body, or None once it passes the cap; nothing after that chunk is read."""
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > MAX_BYTES:
            return None
    return bytes(data)


def _parse(data: bytes) -> tuple[str, str, str] | None:
    """(company, why, wrong_if), or None for any other shape.

    Plain `json`, not the model: half an emoji (a lone surrogate) is cleaned by `read_why`, not refused.
    """
    try:
        body = json.loads(data)
    except (ValueError, RecursionError):
        return None
    if not isinstance(body, dict) or set(body) != set(NewWhyV1.model_fields):
        return None
    company, why, wrong_if = body["company"], body["why"], body["wrong_if"]
    if not (
        isinstance(company, str) and isinstance(why, str) and isinstance(wrong_if, str)
    ):
        return None
    return company, why, wrong_if


def _pin(session: Session, data: bytes, now: datetime) -> JSONResponse:
    parsed = _parse(data)
    if parsed is None:
        return _refuse(422, "not_valid")
    company, why, wrong_if = parsed
    lines = read_why(why, wrong_if)
    if isinstance(lines, WhyRefusal):
        return _refuse(422, lines.code)
    world = _world(session, now)
    tower = next((t for t in world.towers if t.id == company), None)
    if tower is None:
        return _refuse(404, "not_held")
    row = pin(
        session,
        uuid.UUID(tower.id),
        lines,
        tower.wall,
        world.rules_version.world_rules,
        now,
    )
    body = _item(row).model_dump(mode="json")
    session.commit()
    log.info("why: stored")
    return _answer(201, body)


@router.get("/api/whys", response_model=WhysV1, responses=_READ)
def get_whys(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    if _sample_mode(request):  # before any session opens, so no table is read
        return JSONResponse({"detail": SAMPLE}, status_code=404, headers=NO_STORE)
    try:
        with request.app.state.db_factory() as session:
            towers = _world(session, request.app.state.clock()).towers
            held = [uuid.UUID(t.id) for t in towers]
            rows = current_whys(session, held)
            body = WhysV1(whys=[_item(rows[i]) for i in held if i in rows])
            return _answer(200, body.model_dump(mode="json"))
    except Exception as exc:  # noqa: BLE001  type only
        return _failed("whys read", exc)


@router.post(
    "/api/whys",
    response_model=WhyV1,
    status_code=201,
    responses=_WRITE,
    openapi_extra=_BODY,
)
async def post_why(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    # S402's write guard already answers 403 in front of this; the route refuses on its own too.
    if _sample_mode(request):
        log.info("why: sample_mode")
        return _answer(403, REFUSED)
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind != CONTENT_TYPE:
        return _refuse(422, "not_valid")
    data = await _read_capped(request)
    if data is None:
        return _refuse(413, "too_big")

    def run() -> JSONResponse:
        try:
            # closing without commit rolls back
            with request.app.state.db_factory() as session:
                return _pin(session, data, request.app.state.clock())
        except Exception as exc:  # noqa: BLE001  type only
            return _failed("why", exc)

    return await run_in_threadpool(run)
