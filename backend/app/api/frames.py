"""`GET /api/frames/latest` and `GET /api/frames/{day}`: one stored night (S403-T4, plan "API contracts").

Closed by the session gate before this runs; `require_owner` refuses again on its own (S403-AC9).
Sample mode answers before any session is opened, so no table is read (S403-AC7). A day is read by exact
date: a missing night is "No snapshot that night", never a neighbour (S403-AC5). The routes only read.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse

from app.auth.gate import require_owner
from app.frames.store import read_frame, read_latest
from app.schemas.frame_v1 import FrameV1

router = APIRouter()

HEADERS = {"Cache-Control": "private, no-cache", "Vary": "Cookie"}
NO_FRAMES = "No snapshots yet"
NO_FRAME_THAT_NIGHT = "No snapshot that night"
SAMPLE = "No snapshots in sample mode"

_NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"description": "No snapshot: none yet, none that night, or sample mode"}
}


def _sample_mode(request: Request) -> bool:
    cfg = getattr(request.app.state, "cfg", None)
    return bool(cfg is not None and cfg.sample_mode)


def _missing(detail: str) -> JSONResponse:
    return JSONResponse({"detail": detail}, status_code=404, headers=HEADERS)


def _found(frame: FrameV1) -> JSONResponse:
    return JSONResponse(frame.model_dump(mode="json"), headers=HEADERS)


@router.get("/api/frames/latest", response_model=FrameV1, responses=_NOT_FOUND)
def get_latest_frame(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    if _sample_mode(request):
        return _missing(SAMPLE)
    with request.app.state.db_factory() as session:
        frame = read_latest(session)
    return _missing(NO_FRAMES) if frame is None else _found(frame)


@router.get("/api/frames/{day}", response_model=FrameV1, responses=_NOT_FOUND)
def get_frame(
    day: date, request: Request, _: str = Depends(require_owner)
) -> JSONResponse:
    if _sample_mode(request):
        return _missing(SAMPLE)
    with request.app.state.db_factory() as session:
        frame = read_frame(session, day)
    return _missing(NO_FRAME_THAT_NIGHT) if frame is None else _found(frame)
