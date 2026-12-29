# S302 tasks: The world's towers drawn, and Practice when the town is made up

Spec: `specs/302-world-towers/specification.md`, rev 5. Plan: `specs/302-world-towers/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`S302-ACn: ...`. A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S302-T1 Tower layout, heights, looks and fog (S302-AC2, S302-AC3, S302-AC4 unit) · after: none · 3 h · world-builder · #120
  - `world/towerLooks.ts`, `world/towerLayout.ts`, `world/nearestTower.ts`, seven tokens in `engine/look/gameTokens.ts` (plan decisions 1 to 3, 5, 8).
  - Tests: heights in order, equal words equal heights, distinct looks, unsurveyed and stale-reason towers are fog at 3 m, rows clear of the north box, colliders, 2 m from the edge, overflow count past 32.
- [x] S302-T2 Fetch the world once, retry once (S302-AC6 unit) · after: none (S401-T6 merged) · 2 h · world-builder · #121
  - `api/world.ts` typed by `types.gen.ts`; pure `world/worldLoad.ts` (pending, ready, failed, signedOut; 10 s timeout; one retry; 401 reloads).
- [x] S302-T3 Towers stand in the yard (S302-AC1, S302-AC6 e2e yard half, S302-AC7) · after: T1, T2, S402-T4 (S401-T5 merged) · 3 h · world-builder · #122
  - `world/Towers.tsx` (instanced, plan decision 4), tower colliders in the mover, hook `towerCount()`, the failed and overflow lines and their words in `data/words/shell.ts`.
  - e2e routes `/api/world` to `fixtures/worlds/sample-town.json` (plan decision 11); real stack for AC7; aborted route for AC6; a 33-tower answer built in the test from the sample town for the overflow line; the 10 s timeout stays unit-only.
- [x] S302-T4 Practice and the reason line (S302-AC5 yard half, S302-AC4 reason line) · after: T3 · 2 h · world-builder · #123
  - `hud/PracticeBadge.tsx`, `world/TowerReason.tsx`, canvas name, words in `data/words/shell.ts` and the snapshot.
- [x] S302-T5 Towers in the Plain view (S302-AC8, S302-AC5 Plain half, S302-AC6 Plain half) · after: T2, T4 · 2 h · world-builder · #124
  - `plain/TownPlain.tsx` and its pure line builder; S301's "Nothing here yet" kept for no towers.
- [x] S302-T6 The scene test counts the sample town (S302-AC9, retired in rev 2; the test now proves S303-AC8) · after: T3 · 1.5 h · world-builder · #125
  - Scene test with the routed sample town, desktop and phone, annotations as S301-T9; the measured numbers in the PR.
- [ ] S302-T7 Faiz walks the sample town (S302-AC10) · manual, no code PR · after: T3 to T6, S402-T2, deploy with sample mode on · #N
  - Faiz's look-and-judge line in `evidence.md`; it also serves S402-AC8.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S302-AC11 | T1, T3 | unit, e2e |
| S302-AC2 | T1 | unit |
| S302-AC3 | T1 | unit |
| S302-AC4 | T1, T4 | unit |
| S302-AC5 | T4, T5 | e2e (desktop, phone, Plain view) |
| S302-AC12 | T2, T3, T5 | unit, e2e |
| S302-AC13 | T3 | e2e |
| S302-AC8 | T5 (retired in rev 5) | e2e |
| S302-AC9 | T6 (retired in rev 2) | headless 3D |
| S302-AC10 | T7 | manual |
| S302-AC14 | T5 | e2e |

## Found while building

- #N: ...
