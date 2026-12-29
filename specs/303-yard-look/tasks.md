# S303 tasks: The yard's look: a KayKit hero, a horizon, plants and a stall

Spec: `specs/303-yard-look/specification.md`, rev 2. Plan: `specs/303-yard-look/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`S303-ACn: ...`. A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S303-T1 Model files and the loader (S303-AC9; setup for AC1 to AC8) · after: none · 3 h · world-builder · #N
  - `git mv` from `reuse-parts/frontend/src/engine/assets/`: `glbJson.ts`, `modelFit.ts`, `staticBatchLogic.ts`, `StaticBatch.tsx`, `NodeClone.tsx` and their tests (plan decision 3); `modelFiles.ts` registry with the five `?url` imports (decision 1); unused files deleted, `CREDITS.md` and the asset register matched to the folder, colour audit in the PR (decision 11); hook key `models()` (decision 10).
  - Tests: credits row, licence text, size limit and no compression per registry file; every model file is in the registry; only the registry imports `public/models`; `publicDir` is off; the hook's keys are S301's six plus `models`. A real `vite build` shows `dist/assets/*.glb`.
- [x] S303-T2 The hero walks the yard (S303-AC1, S303-AC2, S303-AC8 scene test) · after: T1 · 4 h · world-builder · #156
  - `world/Hero.tsx` (fit, hidden weapons, skinned outline, desktop shadow, phone blob shadow), pure `world/heroClip.ts`, the capsule as the fallback inside a `Suspense` and error boundary (decisions 2, 6, 7).
  - S302 rev 2 in `specs/302-world-towers/` (AC9 retired, a Revisions row, the S302-T6 line); `frontend/e2e/scene/towers.spec.ts` becomes S303-AC8 (caps 70 and 45, waits for `models() === "drawn"`, the hero only at this point) (decision 12).
- [x] S303-T3 Hills and mountains round the yard (S303-AC3, S303-AC6 unit) · after: T1 · 3 h · world-builder · #157
  - `places/practice-yard/dressing.ts` with the horizon ring and its test (decisions 4, 5); `world/Dressing.tsx` with one `StaticBatch` per file (decision 8).
- [x] S303-T4 Plants and props along the edges (S303-AC4) · after: T3 · 3 h · world-builder · #158
  - Forest and scenery pieces in the side strips and south corners, solid boxes joined to the walker (decision 9); the clearance tests against the 32-tower rows, spawn and boxes.
- [x] S303-T5 The stall corner (S303-AC5) · after: T4 · 2 h · world-builder · #159
  - Stall goods in the west strip, shadows on desktop only; the allow-list test (goods only, never coin, bar, scale or key; flags blue or yellow).
- [x] S303-T6 Models never hold the yard back, and the full count (S303-AC6 e2e, S303-AC7, S303-AC8) · after: T2, T5 · 3 h · world-builder · #160
  - e2e: held model files (shapes walk first), a blocked file (shapes stay, no line, no page error), sample and empty towns dressed alike, five model files of 2 MB or less on a cold load; the scene test's measured numbers in the PR.
- [ ] S303-T7 Faiz walks the dressed yard (S303-AC10) · manual, no code PR · after: T6, deploy · 0.5 h · #N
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
| S303-AC12 | T6 | e2e |
| S303-AC8 | T2, T6 | headless 3D |
| S303-AC9 | T1 | unit |
| S303-AC10 | T7 | manual |
| S303-AC11 | S314-T1 (rev 2: replaces AC8) | headless 3D |

## Found while building

- #N: ...
