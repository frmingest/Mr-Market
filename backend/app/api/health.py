"""Open probes (S901-AC13): /health, /ready, /version. None reads owner data; /ready never shows error text."""

from __future__ import annotations

import logging
import os
from collections.abc import Callable
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory
from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

log = logging.getLogger(__name__)

_ALEMBIC_DIR = Path(__file__).resolve().parents[2] / "alembic"


def migration_head() -> str:
    cfg = Config()
    cfg.set_main_option("script_location", str(_ALEMBIC_DIR))
    head = ScriptDirectory.from_config(cfg).get_current_head()
    if head is None:
        raise RuntimeError("no migration head")
    return head


def commit_name(env: dict[str, str] | None = None) -> str:
    sha = (env if env is not None else os.environ).get("RAILWAY_GIT_COMMIT_SHA", "")
    return sha[:7] if sha else "unknown"


def build_router(db_factory: Callable[[], Session], commit: str) -> APIRouter:
    router = APIRouter()

    @router.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @router.get("/ready")
    def ready() -> JSONResponse:
        try:
            with db_factory() as db:
                version = db.execute(
                    text("SELECT version_num FROM alembic_version")
                ).scalar_one()
            if version == migration_head():
                return JSONResponse({"status": "ok"})
        except Exception as exc:  # noqa: BLE001
            # The answer carries no error text; the log carries the type only.
            log.warning("not ready: %s", type(exc).__name__)
        return JSONResponse({"status": "not ready"}, status_code=503)

    @router.get("/version")
    def version() -> dict[str, str]:
        return {"commit": commit}

    return router
