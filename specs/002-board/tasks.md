# S002 tasks: The board's labels and sprint milestones live in files

Spec: `specs/002-board/specification.md`, rev 1. Plan: `specs/002-board/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`S002-ACn: ...`. A box is ticked in the task's own PR. Only T1 edits `ci.yml`.

- [x] S002-T1 The label list, the board check in CI and the task form's IDs (S002-AC1, S002-AC6) · after: none · 2.5 h · engine-builder
  - `.github/labels.json`, `scripts/board_rules.py` (label parts), `scripts/check_board.py`, tests; one hygiene step;
    Task form title and ID placeholders without the leading zero; workflow.md's label table lists every label in the file (adds `backlog`, `chore`, `nightly-red`, `accessibility`), the area map and the file's path.
- [x] S002-T2 The plan: labels, milestones from the roadmap, each issue's labels and sprint (S002-AC2, S002-AC3, S002-AC4) · after: T1 · 3 h · engine-builder
  - Pure functions in `scripts/board_rules.py` and their tests; no network.
- [x] S002-T3 Look, then apply over GitHub (S002-AC5) · after: T2 · 2.5 h · engine-builder
  - `scripts/board.py` with the `gh api` transport and a fake in tests; the PR shows the live plan's output.
- [ ] S002-T4 Faiz builds the Project views; the first apply and its evidence (S002-AC7) · after: T3 · 1 h · Faiz and main session
  - The main session posts the dry-run plan; after Faiz says go, it runs the apply once and writes
    `specs/002-board/evidence.md`. Faiz creates the four views and looks.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S002-AC1 | T1 | unit |
| S002-AC2 | T2 | unit |
| S002-AC3 | T2 | unit |
| S002-AC4 | T2 | unit |
| S002-AC5 | T3 | unit |
| S002-AC6 | T1 | unit |
| S002-AC7 | T4 | manual |

## Found while building

- Plan decisions 8 and 11 show a "not placed" line for a Bug or Decision issue with no spec number, and short
  milestone names. AC4 wins: such an issue gets its kind label silently, and lines print the full milestone title.
  The plan wording is fixed at the next S002 revision.
