# S303 tasks: The yard's look: a KayKit hero, a horizon, plants and a stall

Spec: `specs/303-yard-look/specification.md`, rev 1. Plan: `specs/303-yard-look/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`S303-ACn: ...`. A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [ ] S303-T1 Model files and the loader (S303-AC9; setup for AC1 to AC8) · after: none · 3 h · world-builder · #N
  - `git mv` from `reuse-parts/frontend/src/engine/assets/`: `glbJson.ts`, `modelFit.ts`, `staticBatchLogic.ts`, `StaticBatch.tsx`, `NodeClone.tsx` and their tests (plan decision 3); `modelFiles.ts` registry with the five `?url` imports (decision 1); `CREDITS.md` rows for the files present; `town-palette.png` deleted (decision 11); hook key `models()` (decision 10).
  - Tests: credits row, licence text, size limit and no compression per registry file; only the registry imports `public/models`; `publicDir` is off; the hook's seven keys.
- [ ] S303-T2 The hero walks the yard (S303-AC1, S303-AC2, S303-AC8 scene test) · after: T1 · 4 h · world-builder · #N
  - `world/Hero.tsx` (fit, hidden weapons, skinned outline, desktop shadow, phone blob shadow), pure `world/heroClip.ts`, the capsule as the fallback inside a `Suspense` and error boundary (decisions 2, 6, 7).
  - S302 rev 2: AC9 retired; `e2e/scene/towers.spec.ts` becomes S303-AC8 (caps 70 and 45, waits for `models() === "drawn"`) (decision 12).
- [ ] S303-T3 Hills and mountains round the yard (S303-AC3, S303-AC6 unit) · after: T1 · 3 h · world-builder · #N
  - `places/practice-yard/dressing.ts` with the horizon ring and its test (decisions 4, 5); `world/Dressing.tsx` with one `StaticBatch` per file (decision 8).
- [ ] S303-T4 Plants and props along the edges (S303-AC4) · after: T3 · 3 h · world-builder · #N
  - Forest and scenery pieces in the side strips and south corners, solid boxes joined to the walker (decision 9); the clearance tests against the 32-tower rows, spawn and boxes.
- [ ] S303-T5 The stall corner (S303-AC5) · after: T4 · 2 h · world-builder · #N
  - Stall goods in the west strip, shadows on desktop only; the piece-list test (no coin, gold, silver, scales or key; flags blue or yellow).
- [ ] S303-T6 Models never hold the yard back, and the full count (S303-AC6 e2e, S303-AC7, S303-AC8) · after: T2, T5 · 3 h · world-builder · #N
  - e2e: held model files (shapes walk first), a blocked file (shapes stay, no line, no page error), sample and empty towns dressed alike, five model files of 2 MB or less on a cold load; the scene test's measured numbers in the PR.
- [ ] S303-T7 Faiz walks the dressed yard (S303-AC10) · manual, no code PR · after: T6, deploy · #N
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S303-AC1 | T2 | unit, e2e |
| S303-AC2 | T2 | unit, e2e |
| S303-AC3 | T3 | unit |
| S303-AC4 | T4 | unit |
| S303-AC5 | T5 | unit |
| S303-AC6 | T3, T6 | unit, e2e |
| S303-AC7 | T6 | e2e |
| S303-AC8 | T2, T6 | headless 3D |
| S303-AC9 | T1 | unit |
| S303-AC10 | T7 | manual |

## Found while building

- #N: ...
