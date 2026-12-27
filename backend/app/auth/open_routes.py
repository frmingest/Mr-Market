"""The closed-by-default list (S901-AC13, plan decisions 9 and 10). Pure: strings in, a kind out.

open     answers without a session: health, readiness, version, login, and real files in dist/assets/.
page     GET or HEAD outside /api whose Accept names text/html; without a session it gets the login screen.
helper   POST on the Genie helper's two paths: the helper's key (`auth/helper_key.py`), never a session.
guarded  everything else, unknown paths included: one session check, 401 without it.

Adding a path to OPEN_PATHS, or to the helper's two, revises the spec.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Literal

Kind = Literal["open", "page", "helper", "guarded"]

OPEN_PATHS = frozenset({"/health", "/ready", "/version", "/api/auth/login"})
ASSETS_PREFIX = "/assets/"
# `next`, or a wish's id exactly as the server writes it.
_HELPER_PATH = re.compile(
    r"/api/genie/helper/(?:next|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})"
)


def is_helper(method: str, path: str) -> bool:
    return method == "POST" and _HELPER_PATH.fullmatch(path) is not None


def wants_html(accept: str | None) -> bool:
    if not accept:
        return False
    return any(
        part.split(";", 1)[0].strip().lower() == "text/html"
        for part in accept.split(",")
    )


def is_api(path: str) -> bool:
    return path == "/api" or path.startswith("/api/")


def is_static_asset(path: str, assets_dir: Path | None) -> bool:
    """A normalised path to an existing file inside dist/assets/. Escapes, directories and odd bytes are not."""
    if assets_dir is None or not path.startswith(ASSETS_PREFIX):
        return False
    rel = path[len(ASSETS_PREFIX) :]
    if not rel or "\x00" in rel or "\\" in rel:
        return False
    if any(seg in ("", ".", "..") for seg in rel.split("/")):
        return False
    try:
        root = assets_dir.resolve()
        target = (root / rel).resolve()
        return target.is_relative_to(root) and target.is_file()
    except (OSError, ValueError):
        return False


def classify(
    method: str, path: str, accept: str | None, *, assets_dir: Path | None
) -> Kind:
    if path in OPEN_PATHS:
        return "open"
    if is_helper(method, path):
        return "helper"
    if method in ("GET", "HEAD") and is_static_asset(path, assets_dir):
        return "open"
    if method in ("GET", "HEAD") and not is_api(path) and wants_html(accept):
        return "page"
    return "guarded"
