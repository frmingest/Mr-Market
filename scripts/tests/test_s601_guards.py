"""S601-AC9: the guards bite (changed frozen file, committed throw-away file, test hook in a build)."""

from __future__ import annotations

import hashlib
import importlib.util
import io
import os
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
from check_test_hook import find_hooks  # noqa: E402
from check_throwaway import find_throwaway  # noqa: E402


def load_guard():
    spec = importlib.util.spec_from_file_location("guard_frozen", HERE.parent.parent / ".claude" / "hooks" / "guard_frozen.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class Guards(unittest.TestCase):
    def test_s601_ac9_changed_frozen_file_fails(self) -> None:
        g = load_guard()
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / ".claude").mkdir()
            (Path(d) / "rules_v1.py").write_text("W = 1\n", encoding="utf-8")
            digest = hashlib.sha256(b"W = 1\n").hexdigest()
            (Path(d) / g.LIST).write_text(f"{digest}  rules_v1.py\n", encoding="utf-8")
            g.ROOT = d
            g.top = lambda start: d
            with redirect_stdout(io.StringIO()):
                self.assertEqual(g.check(None), 0)
                (Path(d) / "rules_v1.py").write_text("W = 2\n", encoding="utf-8")
                out = io.StringIO()
                with redirect_stdout(out):
                    code = g.check(None)
            self.assertEqual(code, 1)
            self.assertIn("rules_v1.py", out.getvalue())

    def test_s601_ac9_throwaway_file_fails(self) -> None:
        files = [
            "frontend/e2e/a.tmp.spec.ts",
            "frontend/vitest.config.ts.timestamp-1234-abcdef.mjs",
            "frontend/playtest-out/x.png",
            "frontend/test-results/r.json",
            "frontend/src/ok.ts",
        ]
        self.assertEqual(find_throwaway(files), files[:4])
        self.assertEqual(find_throwaway(["frontend/src/ok.ts", "scripts/x.py"]), [])

    def test_s601_ac9_test_hook_in_bundle_fails(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            assets = Path(d) / "assets"
            assets.mkdir()
            (assets / "clean.js").write_text("console.log(1)", encoding="utf-8")
            self.assertEqual(find_hooks(d), [])
            (assets / "bad.js").write_text("window.__mm={}", encoding="utf-8")
            (assets / "bad2.js").write_text("x('mmFail')", encoding="utf-8")
            self.assertEqual([Path(p).name for p in find_hooks(d)], ["bad.js", "bad2.js"])

    def test_s601_ac9_test_hook_check_fails_on_missing_bundle(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(find_hooks(d), None)


if __name__ == "__main__":
    unittest.main()
