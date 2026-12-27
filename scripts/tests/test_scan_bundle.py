"""Tests for scan_bundle.py (plain unittest). Secret-shaped strings are built in pieces so gitleaks stays quiet."""

import contextlib
import io
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent)]  # kit: tools/; repo: scripts/tests -> scripts
from scan_bundle import BUILT_IN_HOSTS, CREDENTIAL_NAMES, load_hosts, main, scan_text  # noqa: E402

A = set(BUILT_IN_HOSTS)


class Bundle(unittest.TestCase):
    def test_clean(self):
        self.assertEqual(scan_text('x="http://www.w3.org/2000/svg";fetch("/api/health")', A, []), [])

    def test_api_key(self):
        key = "AI" + "za" + "a" * 35
        self.assertEqual(scan_text(f'k="{key}"', A, []), ["secret-shaped string: Google API key"])

    def test_database_url(self):
        url = "postgres" + "://user:pw@db.internal/x"
        self.assertIn("secret-shaped string: database URL with password", scan_text(url, A, []))

    def test_forbidden_name(self):
        self.assertEqual(scan_text("process.env.SESSION_SECRET", A, ["SESSION_SECRET"]), ["forbidden name: SESSION_SECRET"])

    def test_third_party_host(self):
        self.assertEqual(scan_text('src="https://fonts.googleapis.com/css"', A, []), ["third-party host: fonts.googleapis.com"])

    def test_allowed_host_and_subdomain(self):
        self.assertEqual(scan_text("https://cdn.example.org/a", {"example.org"}, []), [])

    def test_allow_file_needs_a_reason(self):
        hosts, missing = load_hosts("a.example  # docs link\nb.example\n# note\n")
        self.assertEqual(hosts, {"a.example", "b.example"})
        self.assertEqual(missing, ["b.example"])


def fake_hash() -> str:
    """A scrypt-shaped string from low-entropy parts, built at runtime so gitleaks stays quiet."""
    return "$".join(["scrypt", "16384", "8", "1", "ab" * 16, "cd" * 32])


def scan_dir(files: dict[str, str], env: dict[str, str]) -> tuple[int, str]:
    """Run main() on a temp dist; env replaces E2E_OWNER_PASSPHRASE. Returns (exit code, stdout)."""
    out = io.StringIO()
    old = os.environ.pop("E2E_OWNER_PASSPHRASE", None)
    os.environ.update(env)
    try:
        with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(out):
            for name, body in files.items():
                (Path(d) / name).write_text(body, encoding="utf-8")
            code = main([d, "--allow-hosts", os.devnull])
    finally:
        os.environ.pop("E2E_OWNER_PASSPHRASE", None)
        if old is not None:
            os.environ["E2E_OWNER_PASSPHRASE"] = old
    return code, out.getvalue()


class Credentials(unittest.TestCase):
    def test_s901_ac8_scrypt_hash_shape(self):
        self.assertIn("secret-shaped string: scrypt hash", scan_text(f'h="{fake_hash()}"', A, []))

    def test_s901_ac8_vite_secret_name_any_case(self):
        for name in ("VITE_API_KEY", "vite_session_secret", "Vite_Auth_Token", "VITE_OWNER_PASS"):
            self.assertIn("credential build-time variable", " ".join(scan_text(f"import.meta.env.{name}", A, [])), name)
        self.assertEqual(scan_text("import.meta.env.VITE_APP_TITLE", A, []), [])

    def test_s901_ac8_each_credential_setting_name(self):
        self.assertEqual(
            set(CREDENTIAL_NAMES),
            {"OWNER_PASSPHRASE", "OWNER_PASSPHRASE_HASH", "SESSION_SECRET", "DATABASE_URL", "TEST_OWNER_PASSPHRASE", "E2E_OWNER_PASSPHRASE", "GENIE_HELPER_KEY"},
        )
        for name in CREDENTIAL_NAMES:
            self.assertIn(f"forbidden name: {name}", scan_text(f"x={name}", A, CREDENTIAL_NAMES), name)

    def test_s408_ac11_the_browser_holds_no_helper_key_name(self):
        code, out = scan_dir({"a.js": "const k='GENIE_HELPER_KEY'"}, {})
        self.assertEqual(code, 1)
        self.assertIn("forbidden name: GENIE_HELPER_KEY", out)

    def test_s901_ac8_passphrase_value_found_never_printed(self):
        value = "plain-fake-value"
        self.assertEqual(scan_text(f'x="{value}"', A, [], passphrase=value), ["the E2E owner passphrase value"])
        code, out = scan_dir({"version.json": f'{{"v":"{value}"}}'}, {"E2E_OWNER_PASSPHRASE": value})
        self.assertEqual(code, 1)
        self.assertIn("version.json", out)
        self.assertNotIn(value, out)

    def test_s901_ac8_absent_value_prints_skipped(self):
        for env in ({}, {"E2E_OWNER_PASSPHRASE": ""}):
            code, out = scan_dir({"a.js": "x=1"}, env)
            self.assertEqual(code, 0)
            self.assertIn("skipped", out)
            self.assertNotIn("pass", out.replace("passphrase", ""))

    def test_s901_ac8_scans_every_suffix(self):
        for name in ("login.html", "version.json", "app.js.map", "notes.xyz", "noext"):
            code, out = scan_dir({name: f'h="{fake_hash()}"'}, {})
            self.assertEqual(code, 1, name)
            self.assertIn(name, out)
            self.assertNotIn(fake_hash(), out)


if __name__ == "__main__":
    unittest.main()
