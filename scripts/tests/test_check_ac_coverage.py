"""Tests for check_ac_coverage.py. Copy next to it (`scripts/tests/`) in the new repo.

Plain unittest so it runs with `python3 -m unittest` before any dependency is installed; pytest collects it too.
This folder IS scanned by the checker (S001-T1), so no made-up AC ID may appear here as a literal: every ID below is
built at run time from NUM, so the scan sees no ID that no spec defines.
"""

from __future__ import annotations

import contextlib
import io
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent)]  # kit: tools/; repo: scripts/tests -> scripts
from check_ac_coverage import check, main  # noqa: E402

NUM = "003"  # the made-up spec number; IDs are built from it, never written out


def ac(n: int, num: str = NUM) -> str:
    return f"S{num}-AC{n}"


SPEC = """# Spec {num}: Storms in the practice yard

## Acceptance criteria
### {ac1}: The storm card opens at the storm beat
- Given a newcomer at the storm beat
- When the beat starts
- Then the storm card is on screen with 0 taps

### {ac2}: Storm beat in two taps
### {ac3} [manual]: The rain reads as rain on a real phone

## Clarifications
A miss at {ac2} keeps the page locked (this mention is not a definition).
"""


def spec_text() -> str:
    return SPEC.format(num=NUM, ac1=ac(1), ac2=ac(2), ac3=ac(3))


def fill(text: str) -> str:
    """Put the made-up IDs into a file body: <AC1> is the first criterion, <OTHER> a spec number that no folder has."""
    for n in range(1, 10):
        text = text.replace(f"<AC{n}>", ac(n))
    for n in range(1, 10):
        text = text.replace(f"<ac{n}>", ac(n).lower().replace("-", "_"))
    return text.replace("<OTHER>", f"S{int(NUM) + 1:03d}")


class AcCoverage(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / "specs" / "_templates").mkdir(parents=True)
        self.spec = self.root / "specs" / "003-storms"
        self.spec.mkdir()
        (self.root / "tests").mkdir()

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def write(self, rel: str, text: str) -> None:
        path = self.root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(fill(text), encoding="utf-8")

    def run_check(self, done: bool = False):
        return check(self.root / "specs", [self.root / "tests"], frozenset({NUM}) if done else frozenset())

    def test_s601_ac2_done_spec_with_every_ac_covered_passes(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        self.write("specs/003-storms/evidence.md", "- <AC3> 2027-01-10 Faiz, Pixel 7: rain reads as rain\n")
        self.write("tests/storm.spec.ts", 'test("<AC1> card opens", () => {});\ntest("<AC2> two taps", () => {});\n')
        errors, warnings, _ = self.run_check(done=True)
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])

    def test_pytest_names_with_underscores_count(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        self.write("specs/003-storms/evidence.md", "<AC3> 2027-01-10 Faiz\n")
        self.write("tests/test_storm.py", "def test_<ac1>_card():\n    pass\n\ndef test_<ac2>_taps():\n    pass\n")
        errors, _, _ = self.run_check(done=True)
        self.assertEqual(errors, [])

    def test_s601_ac2_done_spec_missing_a_test_fails(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        self.write("specs/003-storms/evidence.md", "<AC3> 2027-01-10 Faiz\n")
        self.write("tests/storm.spec.ts", 'test("<AC1> card opens", () => {});\n')
        errors, _, _ = self.run_check(done=True)
        self.assertTrue(any(ac(2) in e and "done" in e for e in errors), errors)

    def test_s601_ac2_manual_ac_needs_evidence_not_a_test(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        self.write("tests/storm.spec.ts", 'test("<AC1>", () => {});\ntest("<AC2>", () => {});\n')
        errors, _, _ = self.run_check(done=True)
        self.assertTrue(any(ac(3) in e for e in errors), errors)

    def test_a_comment_does_not_count_as_a_test(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        self.write("specs/003-storms/evidence.md", "<AC3> 2027-01-10 Faiz\n")
        self.write("tests/storm.spec.ts", 'test("<AC1>", () => {});\n// <AC2> to do\n')
        errors, _, _ = self.run_check(done=True)
        self.assertTrue(any(ac(2) in e for e in errors), errors)

    def test_s601_ac3_without_done_a_gap_is_only_listed(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        errors, _, rows = self.run_check()
        self.assertEqual(errors, [])
        self.assertTrue(any(ac(1) in r for r in rows), rows)

    def test_a_status_line_is_not_read(self) -> None:
        self.write("specs/003-storms/spec.md", "Status: Done\n" + spec_text())
        errors, _, rows = self.run_check()
        self.assertEqual(errors, [])
        self.assertFalse(any("Status" in r for r in rows), rows)

    def test_s601_ac1_ticked_task_without_its_test_fails(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        self.write("specs/003-storms/tasks.md", "- [x] T1 Storm card (<AC1>)\n- [ ] T2 Two taps (<AC2>)\n")
        errors, _, _ = self.run_check()
        self.assertEqual(len(errors), 1, errors)
        self.assertIn(ac(1), errors[0])

    def test_s601_ac1_unknown_ac_in_a_test_fails(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        self.write("tests/storm.test.ts", 'it("<AC9> a criterion nobody wrote", () => {});\n')
        errors, _, _ = self.run_check()
        self.assertTrue(any(ac(9) in e and "no spec defines it" in e for e in errors), errors)

    def test_s601_ac1_duplicate_and_misnumbered_ids_fail(self) -> None:
        self.write("specs/003-storms/spec.md", "### <AC1>: one\n### <AC1>: again\n### <OTHER>-AC1: wrong folder\n")
        errors, _, _ = self.run_check()
        self.assertTrue(any("defined twice" in e for e in errors), errors)
        self.assertTrue(any("must match the folder" in e for e in errors), errors)

    def test_s601_ac1_retired_criterion_needs_no_test(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text() + "\n### <AC4> (US3): retired in rev 2, replaced by <AC2>\n### <AC5>: Retired plain\n")
        self.write("tests/storm.test.ts", 'it("<AC1> a", () => {});\nit("<AC2> b", () => {});\n')
        errors, _, rows = self.run_check()
        self.assertEqual(errors, [])
        self.assertIn("2 of 2", rows[2])
        self.assertNotIn(ac(4), rows[2])
        self.assertNotIn(ac(5), rows[2])

    def test_s601_ac1_retired_id_in_a_test_fails(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text() + "\n### <AC4> (US3): retired in rev 2, replaced by <AC2>\n")
        self.write("tests/test_storm.py", "def test_<ac4>_old():\n    pass\n")
        errors, _, _ = self.run_check()
        self.assertEqual(len(errors), 1, errors)
        self.assertIn(f"{ac(4)} is retired in spec {NUM} but named in", errors[0])
        self.assertIn("test_storm.py", errors[0])

    def test_s601_ac1_retired_word_later_in_title_is_not_retired(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text() + "\n### <AC4> (US3): The retired storm card\n")
        errors, _, rows = self.run_check(done=True)
        self.assertTrue(any(ac(4) in e for e in errors), errors)

    def test_prose_mention_is_not_a_definition(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        errors, _, rows = self.run_check()
        self.assertEqual(errors, [])
        self.assertIn("0 of 2", rows[-1])  # AC1 and AC2 automated, AC3 manual; the Clarifications line adds nothing

    def test_scripts_tests_is_scanned_by_default(self) -> None:
        """A test in scripts/tests counts without any --tests argument, and no file is exempt (S001-T1)."""
        self.write("specs/003-storms/spec.md", spec_text())
        self.write("specs/003-storms/evidence.md", "<AC3> 2027-01-10 Faiz\n")
        self.write("scripts/tests/test_storm.py", "def test_<ac1>_card():\n    pass\n".replace("<AC1>", ac(1).lower().replace("-", "_")))
        self.write("scripts/tests/test_other.py", "def test_<AC2>_taps():\n    pass\n".replace("<AC2>", ac(2).lower().replace("-", "_")))
        self.write("scripts/tests/test_lost.py", "def test_<AC9>_nobody_wrote_it():\n    pass\n".replace("<AC9>", ac(9).lower().replace("-", "_")))
        here = os.getcwd()
        os.chdir(self.root)
        try:
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                code = main(["--specs", "specs"])
        finally:
            os.chdir(here)
        text = out.getvalue()
        self.assertEqual(code, 1, text)  # the unknown ID in scripts/tests is reported: the folder is read, whole
        self.assertIn(f"{ac(9)} is named in scripts/tests/test_lost.py but no spec defines it", text)
        self.assertNotIn(ac(1) + " has no test", text)
        self.assertIn("2 of 2", text)  # both criteria were found only through scripts/tests

    def test_done_flag_from_the_command_line(self) -> None:
        """/verify passes --done SNNN; a gap then fails, and an unknown spec number is an error."""
        self.write("specs/003-storms/spec.md", spec_text())
        here = os.getcwd()
        os.chdir(self.root)
        try:
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                gap = main(["--specs", "specs", "--tests", "tests", "--done", f"S{NUM}"])
                none = main(["--specs", "specs", "--tests", "tests"])
                unknown = main(["--specs", "specs", "--tests", "tests", "--done", f"S{int(NUM) + 1:03d}"])
        finally:
            os.chdir(here)
        self.assertEqual((gap, none, unknown), (1, 0, 1), out.getvalue())
        self.assertIn("is checked as done", out.getvalue())
        self.assertIn("no spec folder", out.getvalue())

    def test_s601_ac2_done_number_with_no_spec_fails(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        here = os.getcwd()
        os.chdir(self.root)
        try:
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                code = main(["--specs", "specs", "--tests", "tests", "--done", f"S{int(NUM) + 1:03d}"])
        finally:
            os.chdir(here)
        self.assertEqual(code, 1, out.getvalue())
        self.assertIn("no spec folder", out.getvalue())

    def test_s601_ac3_two_specs_two_rows_with_counts(self) -> None:
        self.write("specs/003-storms/spec.md", spec_text())
        self.write("specs/003-storms/evidence.md", "<AC3> 2027-01-10 Faiz\n")
        self.write("tests/storm.spec.ts", 'test("<AC1>", () => {});\n')
        other = f"{int(NUM) + 1:03d}"
        self.write(f"specs/{other}-frost/spec.md", f"### S{other}-AC1: Frost warning\n")
        errors, _, rows = self.run_check()
        self.assertEqual(errors, [])
        data = rows[2:]
        self.assertEqual(len(data), 2, rows)
        self.assertIn("| 003-storms | 1 of 2 | 1 of 1 | " + ac(2) + " |", data[0])
        self.assertIn(f"| {other}-frost | 0 of 1 | 0 of 0 | S{other}-AC1 |", data[1])

    def test_s601_ac3_empty_folder_passes(self) -> None:
        errors, warnings, rows = self.run_check(done=False)
        self.assertEqual((errors, warnings, len(rows)), ([], [], 2), rows)
        (self.spec).rmdir()
        here = os.getcwd()
        os.chdir(self.root)
        try:
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                code = main(["--specs", "specs", "--tests", "tests"])
        finally:
            os.chdir(here)
        self.assertEqual(code, 0, out.getvalue())


if __name__ == "__main__":
    unittest.main()
