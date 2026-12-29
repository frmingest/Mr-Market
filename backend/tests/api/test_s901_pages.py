"""S901-T4: security headers, pages, static files. Criteria: S901-AC13 (page choice, static escapes), S901-AC9 (headers).

TestClient on https://testserver, SQLite, a fixed clock, a built-looking dist folder in tmp_path.
"""

from __future__ import annotations

import os
from collections.abc import Iterator
from datetime import datetime, timezone
from pathlib import Path

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth.gate import require_owner
from app.main import create_app
from app.models import Base
from app.web.headers import SECURITY_HEADERS
from tests.auth_helpers import make_session, make_settings

NOW = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
COOKIE = "__Host-mm_session"
HTML = {"Accept": "text/html"}
EXPECTED_CSP = (
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; "
    "connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; "
    "object-src 'none'"
)


class Body(BaseModel):
    count: int


@pytest.fixture()
def dist(tmp_path: Path) -> Path:
    d = tmp_path / "dist"
    (d / "assets").mkdir(parents=True)
    (d / "assets" / "app-abc.js").write_text("console.log(1)")
    (d / "assets" / "sub").mkdir()
    (d / "index.html").write_text("<!doctype html><title>WORLD-SHELL</title>")
    (d / "login.html").write_text("<!doctype html><title>REAL-LOGIN</title>")
    (tmp_path / "outside.txt").write_text("outside-secret")
    os.symlink(tmp_path / "outside.txt", d / "assets" / "link.txt")
    return d


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


@pytest.fixture()
def cfg(dist: Path):  # type: ignore[no-untyped-def]
    return make_settings(frontend_dist_dir=str(dist))


@pytest.fixture()
def app(cfg, factory) -> FastAPI:  # type: ignore[no-untyped-def]
    application = create_app(cfg, lambda: NOW, db_factory=factory)

    def boom(_: object = Depends(require_owner)) -> None:
        raise ValueError("secret-detail-4711")

    def post_body(body: Body, _: object = Depends(require_owner)) -> dict[str, int]:
        return {"count": body.count}

    application.add_api_route("/api/_boom", boom, methods=["GET"])
    application.add_api_route("/api/_body", post_body, methods=["POST"])
    return application


@pytest.fixture()
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(
        app, base_url="https://testserver", raise_server_exceptions=False
    ) as c:
        yield c


@pytest.fixture()
def token(cfg, factory) -> str:  # type: ignore[no-untyped-def]
    with factory() as db:
        return make_session(db, cfg, now=NOW)


def _signed(client: TestClient, token: str) -> TestClient:
    client.cookies.set(COOKIE, token)
    return client


def _has_headers(r) -> None:  # type: ignore[no-untyped-def]
    for name, value in SECURITY_HEADERS.items():
        assert r.headers.get(name) == value, name
    assert not [h for h in r.headers if h.lower().startswith("access-control-")]


def test_s901_ac9_header_values_are_the_planned_ones() -> None:
    assert SECURITY_HEADERS["Content-Security-Policy"] == EXPECTED_CSP
    assert SECURITY_HEADERS["X-Content-Type-Options"] == "nosniff"
    assert SECURITY_HEADERS["Referrer-Policy"] == "no-referrer"
    assert SECURITY_HEADERS["Strict-Transport-Security"] == "max-age=31536000"
    assert SECURITY_HEADERS["Cross-Origin-Opener-Policy"] == "same-origin"
    assert SECURITY_HEADERS["Cross-Origin-Resource-Policy"] == "same-origin"
    assert (
        SECURITY_HEADERS["Permissions-Policy"]
        == "camera=(), microphone=(), geolocation=()"
    )
    assert len(SECURITY_HEADERS) == 7


def test_s901_ac9_headers_200_401_404_405_422_500(
    client: TestClient, token: str
) -> None:
    assert client.get("/health").status_code == 200
    _has_headers(client.get("/health"))
    r401 = client.get("/api/whatever")
    assert r401.status_code == 401
    _has_headers(r401)
    _signed(client, token)
    r404 = client.get("/api/does-not-exist")
    assert r404.status_code == 404
    _has_headers(r404)
    r405 = client.post("/health")
    assert r405.status_code == 405
    _has_headers(r405)
    r422 = client.post("/api/_body", json={"count": "x"})
    assert r422.status_code == 422
    _has_headers(r422)
    r500 = client.get("/api/_boom")
    assert r500.status_code == 500
    _has_headers(r500)
    assert r500.headers["cache-control"] == "no-store"
    assert "secret-detail-4711" not in r500.text


def test_s901_ac9_headers_on_pages_and_assets(client: TestClient, token: str) -> None:
    _has_headers(client.get("/", headers=HTML))  # login screen
    _signed(client, token)
    _has_headers(client.get("/", headers=HTML))  # world shell
    _has_headers(client.get("/assets/app-abc.js"))


def test_s901_ac9_no_cors(client: TestClient) -> None:
    r = client.options(
        "/api/auth/login",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert not [h for h in r.headers if h.lower().startswith("access-control-")]
    r = client.get("/health", headers={"Origin": "https://evil.example"})
    assert not [h for h in r.headers if h.lower().startswith("access-control-")]


def test_s901_ac13_page_choice_login_without_session_world_with_one(
    client: TestClient, token: str
) -> None:
    for path in ("/", "/somewhere/deep"):
        r = client.get(path, headers=HTML)
        assert r.status_code == 200
        assert "REAL-LOGIN" in r.text and "WORLD-SHELL" not in r.text
        assert r.headers["cache-control"] == "no-store"
        assert r.headers["vary"] == "Cookie"
    _signed(client, token)
    for path in ("/", "/somewhere/deep"):
        r = client.get(path, headers=HTML)
        assert r.status_code == 200
        assert "WORLD-SHELL" in r.text and "REAL-LOGIN" not in r.text
        assert r.headers["cache-control"] == "no-store"
        assert r.headers["vary"] == "Cookie"
    # a signed-in non-page request for an unknown path is a plain 404
    assert client.get("/nothing-here").status_code == 404


def test_s901_ac13_missing_build_is_not_a_crash(cfg, factory, tmp_path: Path) -> None:  # type: ignore[no-untyped-def]
    empty = make_settings(frontend_dist_dir=str(tmp_path / "nope"))
    with TestClient(
        create_app(empty, lambda: NOW, db_factory=factory),
        base_url="https://testserver",
    ) as c:
        r = c.get("/", headers=HTML)
        assert r.status_code == 200 and "Sign in" in r.text  # bare fallback login


def test_s901_ac13_static_serves_real_files_without_session(
    client: TestClient,
) -> None:
    r = client.get("/assets/app-abc.js")
    assert r.status_code == 200
    assert r.text == "console.log(1)"
    assert client.head("/assets/app-abc.js").status_code == 200


@pytest.mark.parametrize(
    "path",
    [
        "/assets/../index.html",
        "/assets/%2e%2e/index.html",
        "/assets/%2E%2E/outside.txt",
        "/assets/..%2f..%2foutside.txt",
        "/assets/link.txt",  # symlink out of assets
        "/assets/sub",  # directory
        "/assets/sub/",
        "/assets/",
        "/assets",
        "/assets/nope.js",
        "/assets//app-abc.js",
    ],
)
def test_s901_ac13_static_escapes(client: TestClient, token: str, path: str) -> None:
    r = client.get(path)
    assert r.status_code == 401, path
    assert "outside-secret" not in r.text and "WORLD-SHELL" not in r.text
    # even signed in, the file server never returns what is not inside assets/
    _signed(client, token)
    r = client.get(path)
    assert r.status_code in (401, 404), path
    assert "outside-secret" not in r.text and "WORLD-SHELL" not in r.text


def test_s901_ac9_login_html_source_has_no_inline_style() -> None:
    src = (Path(__file__).resolve().parents[3] / "frontend" / "login.html").read_text()
    assert "<style" not in src.lower()
    assert " style=" not in src.lower()
    assert "<script" not in src.lower() or "src=" in src.lower()
