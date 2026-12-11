"""Tests for check_specs.py's size report (S701-T3: S701-AC8) and a run over this repo (S701-AC6).

Split from test_check_specs.py to keep each file under 400 lines (constitution rule 8); it reuses that file's helpers.
"""

from __future__ import annotations

import contextlib
import io
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent)]
from check_specs import check, main
from test_check_specs import FOLDER, NUM, SpecRepo, ac, criterion, full_spec, git, tasks


class SizeReport(SpecRepo):
    # S701-AC8: the size report
    def summary(self, *extra: str) -> tuple[int, str]:
        path = self.root / "summary.md"
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = main(["--root", str(self.root), "--base", "main", "--summary", str(path), *extra])
        return code, path.read_text(encoding="utf-8")

    def test_s701_ac8_the_summary_has_a_row_per_folder(self) -> None:
        other = f"{int(NUM) + 1:03d}"
        self.write(f"specs/{other}-hail/specification.md", full_spec(criterion(1, num=other)).replace(f"S{NUM}:", f"S{other}:"))
        self.write(f"specs/{other}-hail/plan.md", "word " * 12)
        self.write(f"specs/{other}-hail/tasks.md", tasks(f"- [ ] T1 Hail ({ac(1, other)})", f"- [x] T2 More ({ac(1, other)})"))
        code, text = self.summary()
        self.assertEqual(code, 0)
        rows = [r for r in text.splitlines() if r.startswith("| ") and "-" in r.split("|")[1]]
        self.assertEqual([r.split("|")[1].strip() for r in rows], [f"{NUM}-storm-beat", f"{other}-hail"])
        self.assertEqual(rows[1].replace(" ", "").split("|")[3:6], ["12", "2", "0"])
        self.assertEqual(rows[0].replace(" ", "").split("|")[3:5], ["none", "none"])

    def test_s701_ac8_over_budget_and_open_rows_show_and_the_run_exits_0(self) -> None:
        log = ("\n## Clarifications log\n\n| # | Date | Question | Answer | Answered by | Changed |\n|---|---|---|---|---|---|\n"
               "| 1 | | Rain? | Yes | open: Faiz | AC1 |\n| 2 | | Hail? | | | |\n| 3 | | Snow? | No | Faiz | none |\n"
               "| 4 | | | | | AC / story / none |\n")
        text = full_spec(criterion(1)).replace("## Clarifications log\n\n| # | Q | A |\n|---|---|---|\n", "")
        self.write(f"{FOLDER}/specification.md", text + log)
        self.write(f"{FOLDER}/plan.md", "word " * 1501)
        git(self.root, "commit", "-q", "-m", "big")
        git(self.root, "checkout", "-q", "main")
        git(self.root, "merge", "-q", "work")
        git(self.root, "checkout", "-q", "work")  # unchanged against main: only the report sees the size
        code, text = self.summary()
        self.assertEqual(code, 0)
        row = next(r for r in text.splitlines() if r.startswith(f"| {NUM}-"))
        self.assertIn("| 1,501 (over) |", row)
        self.assertTrue(row.endswith("| 2 open |"), row)

    def test_s701_ac8_failures_are_listed_above_the_table(self) -> None:
        self.write(f"{FOLDER}/plan.md", "<!-- x -->\n")
        code, text = self.summary()
        self.assertEqual(code, 1)
        self.assertLess(text.index("holds an HTML comment"), text.index("| Spec | Spec words |"))

    def test_s701_ac6_the_real_repo_passes(self) -> None:
        repo = Path(__file__).resolve().parent.parent.parent
        result = check(repo, "HEAD")
        self.assertEqual(result.failures, [])
        path = self.root / "real.md"
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(main(["--root", str(repo), "--base", "HEAD", "--summary", str(path)]), 0)
        names = sorted(p.name for p in (repo / "specs").iterdir() if p.is_dir() and p.name[:3].isdigit())
        self.assertEqual([n for n in names if f"| {n} |" in path.read_text(encoding="utf-8")], names)



if __name__ == "__main__":
    import unittest

    unittest.main()
