# S302 tasks: The world's towers drawn, and Practice when the town is made up

Spec: `specs/302-world-towers/specification.md`, rev 1. Plan: `specs/302-world-towers/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`S302-ACn: ...`. A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [ ] S302-T1 Tower layout, heights, looks and fog (S302-AC2, S302-AC3, S302-AC4 unit) · after: none · 3 h · world-builder · #N
  - `world/towerLooks.ts`, `world/towerLayout.ts`, `world/nearestTower.ts`, seven tokens in `engine/look/gameTokens.ts` (plan decisions 1 to 3, 5, 8).
  - Tests: heights in order, equal words equal heights, distinct looks, fog at 3 m, rows clear of the north box, colliders, 2 m reach, 33 towers refused.
- [ ] S302-T2 Fetch the world once, retry once (S302-AC6 unit) · after: S401-T6 · 2 h · world-builder · #N
  - `api/world.ts` typed by `types.gen.ts`; pure `world/worldLoad.ts` (loading, ready, failed, signedOut; 10 s timeout; one retry; 401 reloads).
- [ ] S302-T3 Towers in the yard, Practice and the reason line (S302-AC1, S302-AC5, S302-AC6 e2e, S302-AC7) · after: T1, T2, S402-T4 · 4 h · world-builder · #N
  - `world/Towers.tsx` (instanced, plan decision 4), `hud/PracticeBadge.tsx`, `hud/TowerReason.tsx`, hook `towerCount()`, canvas name, words in `data/words/shell.ts` and the snapshot.
  - e2e routes `/api/world` to `fixtures/worlds/sample-town.json` (plan decision 11); real stack for AC7; aborted route for AC6.
- [ ] S302-T4 Towers in the Plain view (S302-AC8, S302-AC5 Plain half) · after: T2, T3 · 2 h · world-builder · #N
  - `plain/TownPlain.tsx` and its pure line builder; S301's "Nothing here yet" kept for no towers.
- [ ] S302-T5 The scene test counts the sample town (S302-AC9) · after: T3 · 1.5 h · world-builder · #N
  - Scene test with the routed sample town, desktop and phone, annotations as S301-T9; the measured numbers in the PR.
- [ ] S302-T6 Faiz walks the sample town (S302-AC10) · after: T3, T4, T5, S402-T2, deploy with sample mode on · 0.5 h · #N
  - Faiz's look-and-judge line in `evidence.md`; it also serves S402-AC8.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S302-AC1 | T3 | e2e |
| S302-AC2 | T1 | unit |
| S302-AC3 | T1 | unit |
| S302-AC4 | T1 | unit |
| S302-AC5 | T3, T4 | e2e (desktop, phone, Plain view) |
| S302-AC6 | T2, T3 | unit, e2e |
| S302-AC7 | T3 | e2e |
| S302-AC8 | T4 | e2e |
| S302-AC9 | T5 | headless 3D |
| S302-AC10 | T6 | manual |

## Found while building

- #N: ...
