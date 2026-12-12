"""S002 board check tests (S002-AC1, S002-AC6). Plain unittest, standard library only."""

from __future__ import annotations

import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent)]
from board_rules import load_labels, script_labels, table_labels
from check_board import check, main

REPO = Path(__file__).resolve().parent.parent.parent
LABELS = [{"name": n, "color": "ededed", "description": "d"} for n in ("spec", "task", "bug", "decision", "backlog", "no-issue")]
FORM = 'name: Task\ntitle: "S000-T1: "\nlabels: ["task", "backlog"]\nbody:\n  - type: input\n    attributes:\n      placeholder: S101-T3\n'
CONFIG = "# A docs-only fix needs no issue: use the `no-issue` label.\nblank_issues_enabled: false\n"
TABLE = ("# Workflow\n\n## Board and labels\n\n| Label | Use |\n|---|---|\n"
         "| `spec`, `task`, `bug`, `decision` | kind |\n| `backlog` | forms |\n| `no-issue` | docs |\n\nViews.\n")
SCRIPT = 'LABEL = "backlog"\nURL = "/issues?labels=spec&state=open"\nquery = f"labels={LABEL}"\n'


def tree(root: Path, labels: list | str = LABELS, form: str = FORM, table: str = TABLE, script: str = SCRIPT,
         config: str = CONFIG) -> Path:
    (root / ".github/ISSUE_TEMPLATE").mkdir(parents=True)
    (root / "scripts").mkdir()
    (root / "docs/handbook/07-process").mkdir(parents=True)
    (root / ".github/labels.json").write_text(labels if isinstance(labels, str) else json.dumps(labels))
    (root / ".github/ISSUE_TEMPLATE/task.yml").write_text(form)
    (root / ".github/ISSUE_TEMPLATE/config.yml").write_text(config)
    (root / "scripts/alert.py").write_text(script)
    (root / "docs/handbook/07-process/workflow.md").write_text(table)
    return root


class LabelList(unittest.TestCase):
    def run_check(self, **kw) -> list[str]:
        with tempfile.TemporaryDirectory() as tmp:
            return [str(p) for p in check(tree(Path(tmp), **kw))]

    def test_s002_ac1_a_clean_tree_passes(self):
        self.assertEqual(self.run_check(), [])

    def test_s002_ac1_a_form_label_missing_from_the_list_fails(self):
        found = self.run_check(form=FORM.replace('"backlog"', '"later"'))
        self.assertEqual(len(found), 1)
        self.assertIn(".github/ISSUE_TEMPLATE/task.yml:3: names label 'later'", found[0])
        self.assertIn("Add 'later' to .github/labels.json", found[0])

    def test_s002_ac1_config_script_and_table_labels_are_checked(self):
        found = self.run_check(config=CONFIG.replace("no-issue", "skip-issue"),
                               script=SCRIPT.replace('"backlog"', '"red"'),
                               table=TABLE.replace("`backlog`", "`backlog`, `area:sky`"))
        joined = "\n".join(found)
        self.assertIn("config.yml:1: names label 'skip-issue'", joined)
        self.assertIn("scripts/alert.py:1: names label 'red'", joined)
        self.assertIn("workflow.md:8: names label 'area:sky'", joined)

    def test_s002_ac1_a_query_built_from_a_name_is_not_a_label(self):
        self.assertEqual(script_labels('q = f"labels={LABEL}"\nLABELS = ".github/labels.json"\n'), [])

    def test_s002_ac1_the_table_must_list_every_label(self):
        found = self.run_check(table=TABLE.replace("| `no-issue` | docs |\n", ""))
        expected = ("docs/handbook/07-process/workflow.md: label table leaves out 'no-issue', which "
                    ".github/labels.json has. Add a row naming 'no-issue' to the table under \"## Board and labels\"")
        self.assertEqual(found, [expected])

    def test_s002_ac1_duplicate_name_fails_case_ignored(self):
        found = self.run_check(labels=LABELS + [{"name": "Spec", "color": "000000", "description": ""}])
        self.assertTrue(any("label 'Spec' is listed twice" in p for p in found), found)

    def test_s002_ac1_bad_colour_fails(self):
        bad = [dict(LABELS[0], color="#1d76db")] + LABELS[1:]
        found = self.run_check(labels=bad)
        self.assertEqual(len(found), 1)
        self.assertIn("colour '#1d76db', not six hex digits", found[0])

    def test_s002_ac1_broken_json_fails_with_its_line(self):
        found = self.run_check(labels='[\n{"name": }\n]')
        self.assertEqual(len(found), 1)
        self.assertTrue(found[0].startswith(".github/labels.json:2: is not valid JSON"), found)

    def test_s002_ac1_missing_table_fails(self):
        found = self.run_check(table="# Workflow\n")
        self.assertIn("has no label table", found[0])

    def test_s002_ac1_table_reads_every_backticked_name_in_the_first_cell_only(self):
        rows = table_labels("## Board and labels\n\n| L | U |\n|---|---|\n| `a`, `b` | uses `c` |\n\n## Next\n| `d` | x |\n")
        self.assertEqual(rows, [(5, "a"), (5, "b")])

    def test_s002_ac1_the_list_reads_its_fields(self):
        labels, problems = load_labels("x", json.dumps([{"name": "spec", "color": "1D76DB", "description": "Kind"}]))
        self.assertEqual(problems, [])
        self.assertEqual((labels[0].name, labels[0].color, labels[0].description), ("spec", "1d76db", "Kind"))

    def test_s002_ac1_failure_prints_and_exits_one(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = tree(Path(tmp), form=FORM.replace('"backlog"', '"later"'))
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                code = main(["--root", str(root)])
        self.assertEqual(code, 1)
        self.assertIn("Board check: 1 problem(s).", out.getvalue())

    def test_s002_ac1_the_repo_as_it_is_passes(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = main(["--root", str(REPO)])
        self.assertEqual(code, 0, out.getvalue())


class Forms(unittest.TestCase):
    def run_check(self, form: str) -> list[str]:
        with tempfile.TemporaryDirectory() as tmp:
            return [str(p) for p in check(tree(Path(tmp), form=form))]

    def test_s002_ac6_a_padded_task_id_fails(self):
        found = self.run_check(FORM.replace("S000-T1", "S000-T01").replace("S101-T3", "S101-T03"))
        self.assertEqual([p.split(":")[1] for p in found], ["2", "7"])
        self.assertIn("leading zero", found[0])

    def test_s002_ac6_each_form_sets_exactly_one_kind_label(self):
        self.assertIn("sets 2 kind labels (task, bug)", self.run_check(FORM.replace('"backlog"', '"bug"'))[0])
        self.assertIn("sets 0 kind labels (none)", self.run_check(FORM.replace('"task", ', ""))[0])

    def test_s002_ac6_the_task_form_uses_unpadded_ids(self):
        text = (REPO / ".github/ISSUE_TEMPLATE/task.yml").read_text(encoding="utf-8")
        self.assertIn('title: "S000-T1: "', text)
        self.assertIn("placeholder: S101-T3", text)

    def test_s002_ac6_the_four_real_forms_each_set_one_kind_label(self):
        forms = sorted(p.name for p in (REPO / ".github/ISSUE_TEMPLATE").glob("*.yml") if p.name != "config.yml")
        self.assertEqual(forms, ["bug.yml", "decision.yml", "spec.yml", "task.yml"])
        self.assertEqual([p for p in check(REPO) if "kind label" in p.what], [])


if __name__ == "__main__":
    unittest.main()
