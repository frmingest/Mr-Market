"""S401-AC10 tooling: scripts/time_world.py prints counts and percentiles only, never a cookie or an amount."""

from __future__ import annotations

import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from scripts import time_world

COOKIE = "mm_session=fake-cookie-value"
AMOUNT_BODY = b'{"total_value": 123456789, "holdings": [{"amount": 987654}]}'


def _serve(status: int = 200, server_timing: str | None = None):
    seen: list[str | None] = []

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            seen.append(self.headers.get("Cookie"))
            self.send_response(status)
            if server_timing:
                self.send_header("Server-Timing", server_timing)
            self.send_header("Content-Length", str(len(AMOUNT_BODY)))
            self.end_headers()
            self.wfile.write(AMOUNT_BODY)

        def log_message(self, *args):  # silence
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, seen


def test_s401_ac10_percentile_nearest_rank_exact_values():
    values = [float(n) for n in range(1, 101)]
    assert time_world.percentile(values, 50) == 50.0
    assert time_world.percentile(values, 95) == 95.0
    assert time_world.percentile([7.0], 95) == 7.0
    assert time_world.percentile([0.0, 0.0], 50) == 0.0
    assert time_world.percentile([9.0, 1.0, 5.0], 50) == 5.0


def test_s401_ac10_no_samples_stays_unknown_not_zero():
    assert time_world.percentile([], 95) is None


def test_s401_ac10_server_timing_total_is_read():
    assert (
        time_world.parse_server_timing('total;dur=42, db;dur=7;desc="3 queries"')
        == 42.0
    )
    assert time_world.parse_server_timing(None) is None
    assert time_world.parse_server_timing("db;dur=7") is None
    assert time_world.parse_server_timing("total;dur=abc") is None


def test_s401_ac10_run_sends_cookie_and_output_has_no_cookie_or_amount(
    monkeypatch, capsys
):
    server, seen = _serve(server_timing="total;dur=12")
    monkeypatch.setenv("WORLD_COOKIE", COOKIE)
    url = f"http://127.0.0.1:{server.server_port}"
    code = time_world.main([url, "--requests", "100"])
    server.shutdown()
    out = capsys.readouterr()
    assert code == 0
    assert len(seen) == 100 and set(seen) == {COOKIE}
    text = out.out + out.err
    assert "requests: 100" in text
    assert "p50_ms: 12" in text and "p95_ms: 12" in text
    for secret in (COOKIE, "fake-cookie-value", "123456789", "987654", "amount"):
        assert secret not in text


def test_s401_ac10_error_output_has_no_cookie_or_amount(monkeypatch, capsys):
    server, _ = _serve(status=500)
    monkeypatch.setenv("WORLD_COOKIE", COOKIE)
    code = time_world.main([f"http://127.0.0.1:{server.server_port}", "-n", "5"])
    server.shutdown()
    out = capsys.readouterr()
    text = out.out + out.err
    assert code == 1
    assert "failed: 5" in text
    for secret in (COOKIE, "fake-cookie-value", "123456789", "987654"):
        assert secret not in text


def test_s401_ac10_unreachable_server_hides_cookie(monkeypatch, capsys):
    monkeypatch.setenv("WORLD_COOKIE", COOKIE)
    code = time_world.main(["http://127.0.0.1:9", "-n", "2"])
    captured = capsys.readouterr()
    text = captured.out + captured.err
    assert code == 1
    assert "fake-cookie-value" not in text
    assert "p95_ms: unknown" in text
    assert "source: no good answers 0 of 0" in text


def test_s401_ac10_missing_cookie_is_refused(monkeypatch, capsys):
    monkeypatch.delenv("WORLD_COOKIE", raising=False)
    with pytest.raises(SystemExit) as stop:
        time_world.main(["http://127.0.0.1:9"])
    assert stop.value.code == 2
    assert "WORLD_COOKIE" in capsys.readouterr().err


def test_s401_ac10_source_line_says_server_timing(monkeypatch, capsys):
    server, _ = _serve(server_timing="total;dur=12")
    monkeypatch.setenv("WORLD_COOKIE", COOKIE)
    code = time_world.main([f"http://127.0.0.1:{server.server_port}", "-n", "4"])
    server.shutdown()
    text = capsys.readouterr().out
    assert code == 0
    assert "source: server-timing 4 of 4" in text


def test_s401_ac10_source_line_says_round_trip(monkeypatch, capsys):
    server, _ = _serve()
    monkeypatch.setenv("WORLD_COOKIE", COOKIE)
    code = time_world.main([f"http://127.0.0.1:{server.server_port}", "-n", "4"])
    server.shutdown()
    text = capsys.readouterr().out
    assert code == 0
    assert "source: round trip 0 of 4" in text
