# S311 tasks: Jump with the spacebar

Spec: `specs/311-spacebar-jump/specification.md`, rev 1. Plan: `specs/311-spacebar-jump/plan.md`.

## Tasks

One task is one branch and one PR against `main`. It starts with its failing tests, named `S311-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml`; T1 edits one rule in `.claude/standards/`.

- [x] S311-T1 Space makes the hero jump (S311-AC1, S311-AC2, S311-AC3, S311-AC4, S311-AC5, S311-AC6, S311-AC7) · after: PR #345 · 4 h · world-builder
  - Height in the mover, `fromY` in the drawn pose, `placeMover` and `land` (plan decisions 1, 2, 7); Space in the keys and `ownsSpace` (3, 4).
  - Camera focus, the lifted inner group, the hook's `height()` (5, 6, 8); the canvas name and the words snapshot (9).
  - `Pose` gains `y`: the first hero spot and PR #345's pose tests gain `y: 0`, their other asserts unchanged.
  - 3D standard rule 29 allows the jump, as D-066 says (10).
  - S306 rev 3 retires AC5; its tests move to S311-AC6 (11).
  - e2e `journeys/jump.spec.ts`: Space lifts and lands the hero; Space on a focused button presses it instead; the canvas name on both tiers.
- [ ] S311-T2 Faiz jumps round the yard (S311-AC8) · manual, no code PR, exempt from the 1 to 4 h rule · after: T1, deploy · 0.25 h
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S311-AC1 | T1 | unit |
| S311-AC2 | T1 | unit, e2e |
| S311-AC3 | T1 | unit |
| S311-AC4 | T1 | unit, e2e |
| S311-AC5 | T1 | unit |
| S311-AC6 | T1 | unit, e2e |
| S311-AC7 | T1 | unit |
| S311-AC8 | T2 | manual |

## Found while building

- Open cards let focus fall out on a click on their text, and after an answer in the four days. T1 keeps it in, so AC4 holds.
