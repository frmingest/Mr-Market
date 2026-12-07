"""S301-AC6 and S301-AC8: the script budget (500 KB gzip, all of dist/assets/*.js) and the bundle grep in CI."""

from __future__ import annotations

import gzip
import os
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SCRIPT = ROOT / "scripts" / "check_bundle_size.py"
CI = ROOT / ".github" / "workflows" / "ci.yml"
HOSTS = ROOT / "docs" / "compliance" / "allowed-hosts.txt"


def make_dist(files: dict[str, bytes]) -> Path:
    dist = Path(tempfile.mkdtemp()) / "dist"
    (dist / "assets").mkdir(parents=True)
    for name, data in files.items():
        (dist / "assets" / name).write_bytes(data)
    return dist


def run(dist: Path, *extra: str) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, str(SCRIPT), str(dist), *extra], capture_output=True, text=True)


def noise(n: int) -> bytes:
    """Bytes gzip cannot shrink, so the compressed size is close to n."""
    return os.urandom(n)


class BundleSize(unittest.TestCase):
    def test_s301_ac6_small_bundle_passes_and_prints_the_number(self) -> None:
        r = run(make_dist({"a.js": b"console.log(1);" * 100}))
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertRegex(r.stdout, r"JavaScript gzip: \d+\.\d kB \(budget 500 kB\)")

    def test_s301_ac6_sums_every_js_file_not_only_the_first(self) -> None:
        # Two chunks of 300 KB each pass alone and fail together.
        one = run(make_dist({"a.js": noise(300 * 1024)}))
        two = run(make_dist({"a.js": noise(300 * 1024), "b.js": noise(300 * 1024)}))
        self.assertEqual(one.returncode, 0, one.stdout)
        self.assertEqual(two.returncode, 1, two.stdout)
        self.assertIn("over the 500 kB budget", two.stdout + two.stderr)

    def test_s301_ac6_ignores_files_that_are_not_scripts(self) -> None:
        r = run(make_dist({"a.js": b"x", "big.css": noise(600 * 1024), "m.map": noise(600 * 1024)}))
        self.assertEqual(r.returncode, 0, r.stdout)

    def test_s301_ac6_no_script_at_all_fails(self) -> None:
        # An empty or missing dist must never read as "within budget".
        r = run(make_dist({"a.css": b"x"}))
        self.assertEqual(r.returncode, 1)
        self.assertIn("no script", (r.stdout + r.stderr).lower())
        r2 = run(Path(tempfile.mkdtemp()) / "missing")
        self.assertEqual(r2.returncode, 1)

    def test_s301_ac6_size_is_the_sum_of_the_concatenated_scripts(self) -> None:
        a, b = b"alpha" * 5000, b"beta" * 5000
        r = run(make_dist({"a.js": a, "b.js": b}))
        want = len(gzip.compress(a + b, 9)) / 1024
        got = float(re.search(r"gzip: ([\d.]+) kB", r.stdout).group(1))
        self.assertAlmostEqual(got, want, delta=0.3)

    def test_s301_ac6_writes_the_summary_file(self) -> None:
        summary = Path(tempfile.mkdtemp()) / "s.md"
        run(make_dist({"a.js": b"x"}), "--summary", str(summary))
        self.assertIn("JavaScript gzip:", summary.read_text())


class CiAndHosts(unittest.TestCase):
    def setUp(self) -> None:
        self.ci = CI.read_text(encoding="utf-8")

    def test_s301_ac6_old_80_kb_step_is_gone_and_the_script_runs(self) -> None:
        self.assertNotIn("80 kB", self.ci)
        self.assertNotRegex(self.ci, r"\(k <= 80\)")
        self.assertIn("scripts/check_bundle_size.py", self.ci)

    def test_s301_ac8_bundle_grep_fails_on_mmfail_as_well_as_mm(self) -> None:
        self.assertIn("scripts/check_test_hook.py dist", self.ci, "the bundle test-hook step is missing")
        src = (ROOT / "scripts" / "check_test_hook.py").read_text(encoding="utf-8")
        self.assertIn("__mm", src)
        self.assertIn("mmFail", src)

    def test_s301_ac8_the_two_library_hosts_have_reasons_with_the_error_text(self) -> None:
        lines = {ln.split("#")[0].strip(): ln for ln in HOSTS.read_text().splitlines() if ln.strip() and not ln.startswith("#")}
        self.assertIn("is not part of the THREE namespace", lines["docs.pmnd.rs"])
        self.assertIn("does not support ResizeObserver out of the box", lines["github.com"])


if __name__ == "__main__":
    unittest.main()
