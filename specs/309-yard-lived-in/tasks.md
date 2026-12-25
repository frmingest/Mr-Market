# S309 tasks: A yard that looks lived in

Spec: `specs/309-yard-lived-in/specification.md`, rev 2. Plan: `specs/309-yard-lived-in/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S309-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S309-T1 A sky overhead and a warm sun (S309-AC1) · after: none · 2 h · world-builder
  - `skyLook.ts` and its test; `SkyDome.tsx`; tokens `skyTop`, `skyHorizon`, `sunWarm` in `engine/look/gameTokens.ts`; `YardScene.tsx` draws the dome and tints the sun (decision 1).
- [x] S309-T2 Grass and pebbles on the open ground (S309-AC2) · after: none · 2 h · world-builder
  - `GROUND_SCATTER`, `scatterClear`, `TOWER_ROWS_CLEAR` in `dressing.ts`; `scatter.test.ts`, `world/scatterRows.test.ts` (decision 2).
- [x] S309-T3 The two boxes become cargo piles (S309-AC6, S309-AC4) · after: T1 (both edit `YardScene.tsx`), T2 (both edit `dressing.ts`) · 3 h · world-builder
  - `CARGO` and `cargo.test.ts`; `Dressing.tsx` draws it with the plain-box fallback; `YardScene.tsx` draws only the walls (decision 3).
  - e2e: the props-file failure test; S309-AC4 added to the four-side counts (decision 4).
- [ ] S309-T4 Faiz walks the lived-in yard (S309-AC5) · manual, no code PR, exempt from the 1 to 4 h rule · after: T1, T2, T3, deploy · 0.25 h
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S309-AC1 | T1 | unit |
| S309-AC2 | T2 | unit |
| S309-AC6 | T3 | unit, e2e |
| S309-AC4 | T3 | e2e |
| S309-AC5 | T4 | manual |

## Found while building

- T1: a far zoom on a tall phone puts the camera about 65 m out, so the sky dome stands on the camera (plan decision 1).
- T3: the plain-box fallback is pinned by a unit test on the wiring (`world/cargoFallback.test.ts`), since a headless
  draw count cannot tell a box from a crate.
