# S306 tasks: Hold Shift to run

Spec: `specs/306-hold-shift-run/specification.md`, rev 1. Plan: `specs/306-hold-shift-run/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S306-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S306-T1 Hold Shift to run, and the canvas name says so (S306-AC1, S306-AC2, S306-AC3, S306-AC4, S306-AC5) · after: none · 2 h · world-builder · #256
  - `RUN_SPEED`, `topSpeed` in `engine/move/mover.ts`; `run` and the `Shift` key id in `engine/move/input.ts`;
    `topSpeed(keys.run)` in `world/Walker.tsx` (plan decisions 1 to 3).
  - Pace test against `PACE_MAX` (decision 4); `runHintDesktop` words, snapshot, words test, the desktop canvas
    name and its S301-AC7 pattern (decision 5).
  - e2e on desktop: one second of Shift and up covers at least 1.2 times the ground of a walk alone (arrow key, no Shift).
- [ ] S306-T2 Faiz runs round the yard (S306-AC6) · manual, no code PR · after: T1, deploy · 0.25 h · #257
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S306-AC1 | T1 | unit, e2e |
| S306-AC2 | T1 | unit |
| S306-AC3 | T1 | unit |
| S306-AC4 | T1 | unit |
| S306-AC5 | T1 | unit, e2e |
| S306-AC6 | T2 | manual |

## Found while building

- None yet.
