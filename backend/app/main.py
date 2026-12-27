"""The app (S901-T3): `create_app(settings, clock)`. The world router (S401-T5) is added here.

Order, outermost first: the 500 handler (Starlette's ServerErrorMiddleware), safe headers, timing, the session gate, the sample write guard (S402-T3), routing.
No CORS: nothing allows another origin.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from sqlalchemy.orm import Session
from starlette.responses import JSONResponse

from app.api import auth as auth_api
from app.api import book as book_api
from app.api import frames as frames_api
from app.api import genie as genie_api
from app.api import genie_helper as genie_helper_api
from app.api import holdings as holdings_api
from app.api import library as library_api
from app.api import market as market_api
from app.api import market_out as market_out_api
from app.api import marks as marks_api
from app.api import my_data as my_data_api
from app.api import storm as storm_api
from app.api import what_changed as what_changed_api
from app.api import whys as whys_api
from app.api import world as world_api
from app.api.health import build_router, commit_name
from app.auth.gate import NO_STORE, SessionGate
from app.auth.startup_check import enforce_auth_settings
from app.config.auth_settings import AuthSettings
from app.records.helper_word import HelperWord
from app.timing import TimingMiddleware
from app.web import pages
from app.web.headers import SECURITY_HEADERS, SecurityHeaders
from app.world.sample_guard import SampleWriteGuard

log = logging.getLogger(__name__)


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def _invalid(_: Request, __: RequestValidationError) -> JSONResponse:
    """FastAPI's own 422 echoes the input; this one says nothing about it."""
    return JSONResponse(
        {"detail": "That request was not valid"}, status_code=422, headers=NO_STORE
    )


async def _server_error(request: Request, exc: Exception) -> JSONResponse:
    log.error(
        "unhandled error: %s", type(exc).__name__
    )  # type only: no message, path or input
    return JSONResponse(
        {"detail": "Something went wrong"},
        status_code=500,
        headers={**NO_STORE, **SECURITY_HEADERS},
    )


def create_app(
    settings: AuthSettings | None = None,
    clock: Callable[[], datetime] | None = None,
    *,
    db_factory: Callable[[], Session] | None = None,
) -> FastAPI:
    cfg = settings or AuthSettings()
    enforce_auth_settings(cfg)
    if db_factory is None:
        from app.config import database

        def db_factory() -> Session:
            if database.SessionLocal is None:
                raise RuntimeError("no database")
            return database.SessionLocal()

    application = FastAPI(
        docs_url="/api/docs", redoc_url=None, openapi_url="/api/openapi.json"
    )
    application.state.db_factory = db_factory
    application.state.cfg = cfg
    dist = Path(cfg.frontend_dist_dir)
    application.add_exception_handler(RequestValidationError, _invalid)  # type: ignore[arg-type]
    application.add_exception_handler(Exception, _server_error)
    application.include_router(build_router(db_factory, commit_name()))
    now = clock or _now
    application.state.clock = now
    application.include_router(auth_api.build_router(cfg, now, db_factory))
    application.include_router(world_api.router)
    application.include_router(frames_api.router)
    application.include_router(what_changed_api.router)
    application.include_router(holdings_api.build_router(cfg, now, db_factory))
    application.include_router(my_data_api.build_router(cfg, now, db_factory))
    application.include_router(whys_api.router)
    application.include_router(book_api.router)
    application.include_router(market_api.router)
    application.include_router(market_out_api.build_router())
    application.include_router(library_api.router)
    application.include_router(storm_api.router)
    application.include_router(marks_api.router)
    application.state.helper_word = HelperWord()
    application.include_router(genie_api.router)
    application.include_router(
        genie_helper_api.build_router(cfg, now, application.state.helper_word)
    )
    application.include_router(pages.build_router(dist))
    application.add_exception_handler(404, pages.not_found_handler(dist))
    application.add_middleware(SampleWriteGuard, enabled=cfg.sample_mode)
    application.add_middleware(
        SessionGate,
        cfg=cfg,
        clock=now,
        db_factory=db_factory,
        login_page=pages.login_page_from(dist),
    )
    application.add_middleware(TimingMiddleware)
    application.add_middleware(SecurityHeaders)
    return application


def __getattr__(name: str) -> Any:
    """`uvicorn app.main:app` builds the app on first use; importing this module needs no settings."""
    if name == "app":
        application = create_app()
        globals()["app"] = application
        return application
    raise AttributeError(name)
