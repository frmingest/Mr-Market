"""`GET /api/world`: the whole world in one answer (S401-AC1, AC5, AC6, AC9).

Closed by the session gate before this runs (401, never 304, no body); `require_owner` refuses again on its own.
The route only reads stored facts through the source the seam picks, builds with pure code and tags the body.
It makes no outside call and writes nothing.
"""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, Request
from starlette.responses import Response

from app.auth.gate import require_owner
from app.schemas.world_v1 import WorldStateV1
from app.world.build import build_world
from app.world.etag import etag_for
from app.world.sources import WorldSource, get_world_source

router = APIRouter()

HEADERS = {"Cache-Control": "private, no-cache", "Vary": "Cookie"}


def _matches(header: str | None, tag: str) -> bool:
    """True when the client's `If-None-Match` lists this tag (weak marks ignored) or is `*`."""
    if not header:
        return False
    for part in header.split(","):
        candidate = part.strip().removeprefix("W/")
        if candidate == "*" or candidate == tag:
            return True
    return False


@router.get("/api/world", response_model=WorldStateV1)
def get_world(
    request: Request,
    _: str = Depends(require_owner),
    source: WorldSource = Depends(get_world_source),
) -> Response:
    state = build_world(source.inputs())
    tag = etag_for(state)
    headers = {**HEADERS, "ETag": tag}
    if _matches(request.headers.get("if-none-match"), tag):
        return Response(status_code=304, headers=headers)
    body = json.dumps(state.model_dump(mode="json"), ensure_ascii=False)
    return Response(body, media_type="application/json", headers=headers)
