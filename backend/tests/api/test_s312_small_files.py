"""S312-AC1: the game's own files travel compressed; pages and answers with facts do not.

Reuses S901's built-looking dist folder and adds a script and a model with their smaller copies.
"""

# The imported fixtures are named again as test arguments, which is how pytest passes them.
# ruff: noqa: F811

from __future__ import annotations

import gzip
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from tests.api.test_s901_pages import (  # noqa: F401  (pytest fixtures)
    COOKIE,
    HTML,
    NOW,
    app,
    cfg,
    client,
    dist,
    factory,
)
from tests.auth_helpers import make_session

SCRIPT = b"export const yard = 1;\n" * 100
MODEL = b"glTF" + b"\x00" * 500
CACHE = "public, max-age=31536000, immutable"


@pytest.fixture(autouse=True)
def small_copies(dist: Path) -> None:
    assets = dist / "assets"
    (assets / "yard-1.js").write_bytes(SCRIPT)
    (assets / "yard-1.js.br").write_bytes(b"made-up-brotli")
    (assets / "yard-1.js.gz").write_bytes(gzip.compress(SCRIPT))
    (assets / "tree-1.glb").write_bytes(MODEL)
    (assets / "tree-1.glb.gz").write_bytes(gzip.compress(MODEL))


def _get(client: TestClient, path: str, accept: str):  # type: ignore[no-untyped-def]
    return client.get(path, headers={"Accept-Encoding": accept})


def test_s312_ac1_gzip_unpacks_to_the_built_file(client: TestClient) -> None:
    for path, body in (("/assets/yard-1.js", SCRIPT), ("/assets/tree-1.glb", MODEL)):
        small = _get(client, path, "gzip")
        plain = _get(client, path, "identity")
        assert small.headers["content-encoding"] == "gzip"
        assert int(small.headers["content-length"]) < len(body)
        assert small.content == body == plain.content
        assert "content-encoding" not in plain.headers
        assert int(plain.headers["content-length"]) == len(body)
        for r in (small, plain):
            assert r.status_code == 200
            assert r.headers["cache-control"] == CACHE
            assert r.headers["vary"] == "Accept-Encoding"
        assert small.headers["etag"] != plain.headers["etag"]
        assert small.headers["content-type"] == plain.headers["content-type"]
    assert (
        "javascript"
        in _get(client, "/assets/yard-1.js", "gzip").headers["content-type"]
    )


def test_s312_ac1_the_brotli_copy_is_sent_as_built(client: TestClient) -> None:
    plain = _get(client, "/assets/yard-1.js", "identity")
    # Read raw: the made-up copy is not real brotli, so nothing may try to unpack it.
    with client.stream(
        "GET", "/assets/yard-1.js", headers={"Accept-Encoding": "br"}
    ) as small:
        assert b"".join(small.iter_raw()) == b"made-up-brotli"
    assert small.headers["content-encoding"] == "br"
    assert small.headers["content-type"] == plain.headers["content-type"]
    assert small.headers["cache-control"] == CACHE
    assert small.headers["vary"] == "Accept-Encoding"


def test_s312_ac1_brotli_first_and_a_refusal_counts(client: TestClient) -> None:
    def encoding(accept: str, path: str = "/assets/yard-1.js") -> str | None:
        r = client.head(path, headers={"Accept-Encoding": accept})
        return r.headers.get("content-encoding")

    assert encoding("gzip, br") == "br"
    assert encoding("br;q=0, gzip") == "gzip"
    assert encoding("gzip;q=0") is None
    # No brotli copy of the model: the next best. No copy at all: the plain file.
    assert encoding("gzip, br", "/assets/tree-1.glb") == "gzip"
    assert encoding("gzip, br", "/assets/app-abc.js") is None


def test_s312_ac1_pages_and_answers_are_never_compressed(
    client: TestClient, cfg, factory
) -> None:  # type: ignore[no-untyped-def]
    with factory() as db:
        client.cookies.set(COOKIE, make_session(db, cfg, now=NOW))
    accept = {"Accept-Encoding": "gzip, br"}
    for path, headers in (
        ("/", {**HTML, **accept}),
        ("/api/_boom", accept),
        ("/api/auth/session", accept),
    ):
        r = client.get(path, headers=headers)
        assert r.status_code != 401  # signed in, so this is the real answer
        assert "content-encoding" not in r.headers


def test_s312_ac1_no_copy_is_reached_outside_the_folder(
    client: TestClient, dist: Path
) -> None:
    (dist.parent / "outside.txt.gz").write_bytes(b"outside")
    (dist / "assets" / "yard-1.js.br").unlink()
    (dist / "assets" / "yard-1.js.br").symlink_to(dist.parent / "outside.txt.gz")
    r = _get(client, "/assets/yard-1.js", "br, gzip")
    assert r.headers["content-encoding"] == "gzip"
    assert r.content == SCRIPT
