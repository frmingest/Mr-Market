# S003 tasks: The merge gate stays as set, and every PR closes the right issue

Spec: `specs/003-merge-gate/specification.md`, rev 2. Plan: `specs/003-merge-gate/plan.md`.

## Tasks

T1 to T4 were one PR each, in this order. Each starts with its failing test, named
`S003-ACn: ...`. A box is ticked in the task's own PR. T2 and T4 edit `ci.yml`: T4 waits for T2.

- [x] S003-T1 The protection check: six parts, each weakening named, unknown never on (S003-AC1, S003-AC2, S003-AC3) · after: none · 2.5 h · engine-builder · #193
  - `scripts/check_protection.py`, `scripts/tests/test_check_protection.py`, the fixture of today's answers (plan decisions 1 to 4).
  - S001 rev 3 in the same PR: S001-AC4 retired, replaced by S003-AC1 to AC4 (spec, Constraints); S001 tasks.md rows for AC4 (retired) and AC5 (evidence exists since 2026-12-06), and the made-up ID in `scripts/tests/test_pr_links.py`, change with it.
- [x] S003-T2 The nightly and by-hand protection job, and its alert (S003-AC4) · after: T1 · 1.5 h · engine-builder · #194
  - The `nightly-protection` job and `nightly-alert`'s `needs` (plan decision 5); config tests in `scripts/tests/test_ci_config.py` (S601-AC15's `needs` test updated) and a PR-run case in `scripts/tests/test_ci_passed.py`. Faiz runs it once by hand after merge.
- [x] S003-T3 The linked-issue check (S003-AC5, S003-AC6, S003-AC7) · after: none · 3 h · engine-builder · #195
  - `scripts/check_linked_issue.py`, `scripts/tests/test_check_linked_issue.py` (plan decisions 6 to 8).
- [x] S003-T4 The PR check runs the issue check and the rev and tick check (S003-AC8, S003-AC9) · after: T2, T3 · 2 h · engine-builder · #196
  - Two steps and `issues: read` in `pr-check` (plan decision 9); `S003-AC9` tests in `scripts/tests/test_pr_links.py`; config tests.
- [x] S003-T5 The PR check judges every task of a feature (S003-AC10) · after: T4 · 2 h · main session · #505
  - `check_pr.py`, `check_linked_issue.py`, `pr_links.py` and their tests (plan decision 11).

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S003-AC1 | T1 | unit |
| S003-AC2 | T1 | unit |
| S003-AC3 | T1 | unit |
| S003-AC4 | T2 | unit |
| S003-AC5 | T3 | unit |
| S003-AC6 | T3 | unit |
| S003-AC7 | T3 | unit |
| S003-AC8 | T4 | unit |
| S003-AC9 | T4 | unit |
| S003-AC10 | T5 | unit |

## Found while building

None yet.
