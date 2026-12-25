"""`GET /api/whys`, `POST /api/whys` and `PUT /api/whys/{id}/look-back`: the owner's whys, read, pinned and looked back
on (S104-T2 and S108-T2, plans "API contracts").

The words are private (S104-AC7). A refusal is a code only. A failure is caught here and logged by its type, so no
traceback (which would carry the words) is ever written. One log line per write: the outcome, never an id or a text.
The wall kept with a why is copied from the world as built at that moment, never taken from the browser (S104-AC4).
Order of a write: sample mode, content type, size, shape, the two lines, held or not, store. A look back is judged by
`records/look_backs.py`; which answer he picked is never logged.
"""

from __future__ import annotations

import json
import logging
import uuid
from collections.abc import Callable
from datetime import date, datetime
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

from app.auth.gate import NO_STORE, require_owner
from app.engine.tables.look_back_v1 import LOOK_BACK_RULES_VERSION, Seal
from app.engine.world_rules.look_back_v1 import due
from app.facts.market.oslo_clock import oslo_time
from app.models.whys import Why
from app.records.look_backs import Answered, answer, answered_seals
from app.records.why_text import WhyRefusal, read_why
from app.records.whys import current_whys, pin
from app.schemas.whys_v1 import (
    LookBackError,
    LookBackRefusedV1,
    LookBackV1,
    NewLookBackV1,
    NewWhyV1,
    WhyError,
    WhyRefusedV1,
    WhysV1,
    WhyV1,
)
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
_LOOK: dict[int | str, dict[str, Any]] = {
    404: {"model": LookBackRefusedV1, "description": "No such why"},
    409: {"model": LookBackRefusedV1, "description": "Closed, or not due"},
    413: {"model": LookBackRefusedV1, "description": "Over 8 KB"},
    422: {"model": LookBackRefusedV1, "description": "Not a seal and one answer"},
}
_LOOK_STATUS: dict[LookBackError, int] = {
    "not_found": 404,
    "closed": 409,
    "not_due": 409,
    "too_big": 413,
    "not_valid": 422,
}


def _body(model: type[NewWhyV1 | NewLookBackV1]) -> dict[str, Any]:
    """The body is read by hand (capped, never echoed), so its shape is named for the contract here."""
    schema = model.model_json_schema()
    return {
        "requestBody": {"required": True, "content": {CONTENT_TYPE: {"schema": schema}}}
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


def _item(row: Why, due_now: Seal | None) -> WhyV1:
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
        due=due_now,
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
    body = _item(row, None).model_dump(mode="json")  # pinned today: nothing is due
    session.commit()
    log.info("why: stored")
    return _answer(201, body)


@router.get("/api/whys", response_model=WhysV1, responses=_READ)
def get_whys(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    if _sample_mode(request):  # before any session opens, so no table is read
        return JSONResponse({"detail": SAMPLE}, status_code=404, headers=NO_STORE)
    try:
        with request.app.state.db_factory() as session:
            now = request.app.state.clock()
            today = oslo_time(now).date()
            held = [uuid.UUID(t.id) for t in _world(session, now).towers]
            rows = current_whys(session, held)
            done = answered_seals(session, [r.id for r in rows.values()])
            items = [
                _item(rows[i], due(rows[i].written_on, today, done.get(rows[i].id, ())))
                for i in held
                if i in rows
            ]
            body = WhysV1(
                whys=items, rules_version=LOOK_BACK_RULES_VERSION, as_of=today
            )
            return _answer(200, body.model_dump(mode="json"))
    except Exception as exc:  # noqa: BLE001  type only
        return _failed("whys read", exc)


@router.post(
    "/api/whys",
    response_model=WhyV1,
    status_code=201,
    responses=_WRITE,
    openapi_extra=_body(NewWhyV1),
)
async def post_why(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    # S402's write guard already answers 403 in front of this; the route refuses on its own too.
    if _sample_mode(request):
        log.info("why: sample_mode")
        return _answer(403, REFUSED)
    data = await _read_body(request)
    if not isinstance(data, bytes):
        return _refuse(413 if data == "too_big" else 422, data)
    return await _in_session(
        request, "why", lambda s: _pin(s, data, request.app.state.clock())
    )


async def _read_body(request: Request) -> bytes | Literal["too_big", "not_valid"]:
    """A JSON body under the cap, or the code of the refusal."""
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind != CONTENT_TYPE:
        return "not_valid"
    data = await _read_capped(request)
    return "too_big" if data is None else data


async def _in_session(
    request: Request, doing: str, work: Callable[[Session], JSONResponse]
) -> JSONResponse:
    def run() -> JSONResponse:
        try:
            # closing without commit rolls back
            with request.app.state.db_factory() as session:
                return work(session)
        except Exception as exc:  # noqa: BLE001  type only
            return _failed(doing, exc)

    return await run_in_threadpool(run)


def _refuse_look(error: LookBackError) -> JSONResponse:
    log.info("look back: %s", error)
    body = LookBackRefusedV1(error=error).model_dump()
    return _answer(_LOOK_STATUS[error], body)


def _look(session: Session, why_id: str, data: bytes, today: date) -> JSONResponse:
    try:
        asked = NewLookBackV1.model_validate_json(data)
    except ValidationError:
        return _refuse_look("not_valid")
    try:
        row = uuid.UUID(why_id)
    except ValueError:
        return _refuse_look("not_found")
    try:
        got = answer(session, row, asked.seal, asked.choice, today)
        session.commit()
    except IntegrityError:  # another device answered between the look and the insert
        session.rollback()
        got = answer(session, row, asked.seal, asked.choice, today)
        session.commit()
    if not isinstance(got, Answered):
        return _refuse_look(got)
    log.info("look back: stored")
    body = LookBackV1(answered_on=got.answered_on, opened=got.opened)
    return _answer(200, body.model_dump(mode="json"))


@router.put(
    "/api/whys/{why_id}/look-back",
    response_model=LookBackV1,
    responses=_LOOK,
    openapi_extra=_body(NewLookBackV1),
)
async def put_look_back(
    why_id: str, request: Request, _: str = Depends(require_owner)
) -> JSONResponse:
    if _sample_mode(request):
        log.info("look back: sample_mode")
        return _answer(403, REFUSED)
    data = await _read_body(request)
    if not isinstance(data, bytes):
        return _refuse_look(data)
    today = oslo_time(request.app.state.clock()).date()
    return await _in_session(
        request, "look back", lambda s: _look(s, why_id, data, today)
    )
