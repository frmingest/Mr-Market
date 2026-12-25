"""`/api/library`: which yearly reports are read, and one company's figures (S110-T1, plan "API contracts").

Both answer from what the weekend report job stored: no call goes out and nothing is written. Held companies only. A
failure is logged by its type, never with a name or a figure (S110-AC8).
"""

from __future__ import annotations

import logging
import uuid
from decimal import Context, Decimal
from typing import Any

from fastapi import APIRouter, Depends, Request
from starlette.responses import JSONResponse

from app.auth.gate import NO_STORE, require_owner
from app.facts.market.oslo_clock import oslo_time
from app.records.library import LINES, newsweb_link
from app.records.library_read import Book, Year, read_book, read_places
from app.schemas.library_v1 import FigureV1, LibraryBookV1, LibraryV1, PlaceV1, YearV1

log = logging.getLogger(__name__)
router = APIRouter()

SAMPLE = "No library in sample mode"
NOT_READ = "No such company here, or no report of it is read"
_PLAIN = Context(prec=60)  # more digits than the column holds: nothing is rounded

_LIST: dict[int | str, dict[str, Any]] = {404: {"description": SAMPLE}}
_BOOK: dict[int | str, dict[str, Any]] = {404: {"description": NOT_READ}}


def _text(value: Decimal) -> str:
    return format(value.normalize(_PLAIN), "f")


def _year(y: Year) -> YearV1:
    figures = []
    for line in LINES:
        value = y.values.get(line)
        figures.append(
            FigureV1(line=line, value=None, reason="not_found")
            if value is None
            else FigureV1(line=line, value=_text(value), reason=None)
        )
    return YearV1(
        year_end=y.year_end,
        currency=y.currency,
        source=f"newsweb:{y.filing.message_id}",
        figures=figures,
    )


def _book(b: Book) -> LibraryBookV1:
    return LibraryBookV1(
        id=str(b.company.id),
        name=b.company.name,
        newer_refused=b.shelf.newer_refused,
        published_on=oslo_time(b.published_at).date(),
        link=newsweb_link(b.url),
        years=[_year(y) for y in b.years],
    )


def _none(detail: str) -> JSONResponse:
    return JSONResponse({"detail": detail}, status_code=404, headers=NO_STORE)


def _failed(doing: str, exc: Exception) -> JSONResponse:
    log.error("library %s: failed %s", doing, type(exc).__name__)
    return JSONResponse({"error": "failed"}, status_code=500, headers=NO_STORE)


def _sample(request: Request) -> bool:
    cfg = getattr(request.app.state, "cfg", None)
    return bool(cfg is not None and cfg.sample_mode)


@router.get("/api/library", response_model=LibraryV1, responses=_LIST)
def get_library(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    if _sample(request):  # before any session opens, so no table is read
        return _none(SAMPLE)
    try:
        today = oslo_time(request.app.state.clock()).date()
        with request.app.state.db_factory() as session:
            body = LibraryV1(
                companies=[
                    PlaceV1(
                        id=str(p.company.id),
                        name=p.company.name,
                        state=p.shelf.state,
                        year=p.shelf.year,
                        too_old=p.shelf.too_old,
                        newer_refused=p.shelf.newer_refused,
                    )
                    for p in read_places(session, today)
                ]
            )
        return JSONResponse(body.model_dump(mode="json"), headers=NO_STORE)
    except Exception as exc:  # noqa: BLE001  type only
        return _failed("list", exc)


@router.get("/api/library/{company_id}", response_model=LibraryBookV1, responses=_BOOK)
def get_book(
    request: Request, company_id: str, _: str = Depends(require_owner)
) -> JSONResponse:
    if _sample(request):
        return _none(SAMPLE)
    try:
        key = uuid.UUID(company_id)
    except ValueError:
        return _none(NOT_READ)
    try:
        today = oslo_time(request.app.state.clock()).date()
        with request.app.state.db_factory() as session:
            book = read_book(session, key, today)
            if book is None:
                return _none(NOT_READ)
            body = _book(book)
        return JSONResponse(body.model_dump(mode="json"), headers=NO_STORE)
    except Exception as exc:  # noqa: BLE001  type only
        return _failed("book", exc)
