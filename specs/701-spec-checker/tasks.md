# S701 tasks: The spec checker runs in CI on every PR

Spec: `specs/701-spec-checker/specification.md`, rev 1. Plan: `specs/701-spec-checker/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`S701-ACn: ...`. A box is ticked in the task's own PR. Only T3 edits `ci.yml`.

- [x] S701-T1 The checker's core: changed files, budget, criteria, leftovers, folders, failure lines (S701-AC1, S701-AC2, S701-AC3, S701-AC6, S701-AC7) · after: none · 3 h · engine-builder · #149
  - `scripts/check_specs.py` (plan decisions 1 to 6, 8), `scripts/tests/test_check_specs.py`; exit 2 on a missing base (S701-AC9's script half).
- [x] S701-T2 Sections, filled tables and task coverage (S701-AC4, S701-AC5) · after: T1 · 2.5 h · engine-builder · #150
  - Section and table parsing, task lines and the AC coverage table (plan decision 7).
- [x] S701-T3 The size report and the CI step (S701-AC8, S701-AC9) · after: T2 · 2 h · engine-builder · #151
  - `--summary` table (plan decision 9); one step in the hygiene job after the coverage check; the config test in
    `scripts/tests/test_ci_config.py`; one line in the Definition of Ready (`docs/handbook/07-process/workflow.md`) naming the script.
  - The whole-repo test (plan, test plan's last line) runs here.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S701-AC1 | T1 | unit |
| S701-AC2 | T1 | unit |
| S701-AC3 | T1 | unit |
| S701-AC4 | T2 | unit |
| S701-AC5 | T2 | unit |
| S701-AC6 | T1 | unit |
| S701-AC7 | T1 | unit |
| S701-AC8 | T3 | unit |
| S701-AC9 | T1, T3 | unit |

## Found while building

None yet.
