"""Pages and static files (S901-AC2, plan decisions 3 and 10).

The gate has already decided who may reach these routes: files inside dist/assets/ are open; a page request
(GET or HEAD outside /api, Accept names text/html) reaches the router only with a session. Without one the gate
answers with `login.html` (see `login_page_from`). Everything else a signed-in owner asks for and we do not have is 404.
"""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

from fastapi import APIRouter, Request
from starlette.responses import FileResponse, HTMLResponse, JSONResponse, Response

from app.auth import open_routes
from app.auth.gate import LOGIN_PLACEHOLDER, NO_STORE

_PAGE_HEADERS = {**NO_STORE, "Vary": "Cookie"}
_ASSET_HEADERS = {"Cache-Control": "public, max-age=31536000, immutable"}


def login_page_from(dist: Path) -> Callable[[], Response]:
    """The built login.html (read each time, so a new build shows at once); a bare page if it is missing."""

    def page() -> Response:
        try:
            body = (dist / "login.html").read_text(encoding="utf-8")
        except OSError:
            body = LOGIN_PLACEHOLDER
        return HTMLResponse(body, headers=_PAGE_HEADERS)

    return page


def build_router(dist: Path) -> APIRouter:
    router = APIRouter()
    assets = dist / "assets"

    @router.get("/assets/{rest:path}", include_in_schema=False)
    @router.head("/assets/{rest:path}", include_in_schema=False)
    def asset(request: Request, rest: str) -> Response:
        # Same check the gate used: a normalised path to a real file inside assets/.
        if not open_routes.is_static_asset(request.url.path, assets):
            return JSONResponse(
                {"detail": "Not found"}, status_code=404, headers=NO_STORE
            )
        return FileResponse(assets / rest, headers=_ASSET_HEADERS)

    return router


def not_found_handler(dist: Path) -> Callable[[Request, Exception], Response]:
    """404 handler: a signed-in page request gets the world shell; everything else is a plain 404.

    A handler, not a catch-all route, so routes added after `create_app` are never shadowed.
    """

    def handler(request: Request, _: Exception) -> Response:
        path = request.url.path
        if (
            request.method in ("GET", "HEAD")
            and not open_routes.is_api(path)
            and open_routes.wants_html(request.headers.get("accept"))
        ):
            try:
                body = (dist / "index.html").read_text(encoding="utf-8")
            except OSError:
                body = None
            if body is not None:
                return HTMLResponse(body, headers=_PAGE_HEADERS)
        return JSONResponse({"detail": "Not found"}, status_code=404, headers=NO_STORE)

    return handler
