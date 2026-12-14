# S305 tasks: Hold Shift to run

Spec: `specs/305-hold-shift-run/specification.md`, rev 1. Plan: `specs/305-hold-shift-run/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S305-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [ ] S305-T1 Hold Shift to run, and the canvas name says so (S305-AC1, S305-AC2, S305-AC3, S305-AC4, S305-AC5) · after: none · 2 h · world-builder · #N
  - `RUN_SPEED`, `topSpeed` in `engine/move/mover.ts`; `run` and the `Shift` key id in `engine/move/input.ts`;
    `topSpeed(keys.run)` in `world/Walker.tsx` (plan decisions 1 to 3).
  - Pace test against `PACE_MAX` (decision 4); `runHintDesktop` words, snapshot, words test, the desktop canvas
    name and its S301-AC7 pattern (decision 5).
  - e2e on desktop: one second of Shift and up covers at least 1.2 times the ground of up alone.
- [ ] S305-T2 Faiz runs round the yard (S305-AC6) · manual, no code PR · after: T1, deploy · 0.25 h · #N
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S305-AC1 | T1 | unit, e2e |
| S305-AC2 | T1 | unit |
| S305-AC3 | T1 | unit |
| S305-AC4 | T1 | unit |
| S305-AC5 | T1 | unit, e2e |
| S305-AC6 | T2 | manual |

## Found while building

- None yet.
