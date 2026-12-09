"""S402-T3: the sample write guard's pure rules. Criterion: S402-AC7."""

from __future__ import annotations

import pytest

from app.world.sample_guard import normalise, refuses_write

WRITES = ("POST", "PUT", "PATCH", "DELETE")


def test_s402_ac7_normalise_table() -> None:
    table = {
        "/api/holdings": "/api/holdings",
        "/api/holdings/": "/api/holdings",
        "/API/Holdings": "/api/holdings",
        "//api/holdings": "/api/holdings",
        "/api//holdings///x//": "/api/holdings/x",
        "/api/auth/login/": "/api/auth/login",
        "/": "/",
        "": "/",
        "//": "/",
    }
    for raw, want in table.items():
        assert normalise(raw) == want, raw


def test_s402_ac7_refuses_write_table() -> None:
    exempt = ("/api/auth/login", "/api/auth/logout")
    for method in WRITES:
        for path in ("/api/holdings", "/api/prices/1", "/api/auth/me", "/", "/x"):
            assert refuses_write(method, path, True), (method, path)
            assert not refuses_write(method, path, False), (method, path)
        for path in exempt:
            assert not refuses_write(method, path, True), (method, path)
            assert not refuses_write(method, path, False), (method, path)
        assert not refuses_write(method.lower(), "/api/auth/login", True)
        assert refuses_write(method.lower(), "/api/holdings", True)
        # Plan decision 4: exempt paths match after normalising; the case-sensitive router then 404s or redirects.
        assert not refuses_write(method, "/API/Auth/Login/", True)


def test_s402_ac7_reads_pass_in_sample_mode() -> None:
    for method in ("GET", "HEAD", "OPTIONS"):
        for path in ("/api/world", "/api/holdings", "/api/auth/login"):
            assert not refuses_write(method, path, True), (method, path)


def test_s402_ac7_login_subpath_refused() -> None:
    for path in (
        "/api/auth/login/x",
        "/api/auth/login/../x",
        "/api/auth/logins",
        "/api/auth/logout/x",
        "/api/auth/login%2fx",
    ):
        assert refuses_write("POST", path, True), path


def test_s402_ac7_double_slash_refused() -> None:
    for method in WRITES:
        assert refuses_write(method, "//api/holdings", True)
        assert refuses_write(method, "/api//holdings", True)


def test_s402_ac7_trailing_slash_and_case_refused() -> None:
    for method in WRITES:
        for path in ("/api/holdings/", "/API/HOLDINGS", "/Api/Holdings/"):
            assert refuses_write(method, path, True), (method, path)


@pytest.mark.parametrize("method", ["PROPFIND", "TRACE", "PURGE"])
def test_s402_ac7_unknown_method_refused(method: str) -> None:
    """Deny by default: only the safe reads pass."""
    assert refuses_write(method, "/api/holdings", True)
