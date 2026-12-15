# S307 tasks: Towers that look like towers

Spec: `specs/307-tower-keeps/specification.md`, rev 1. Plan: `specs/307-tower-keeps/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S307-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S307-T1 Known towers become keeps (S307-AC1, S307-AC2, S307-AC3, S307-AC4) · after: none · 3 h · world-builder · #269
  - `world/towerShape.ts` and its test: `keepParts`, `crownKind`, `merlons`, `keepBatches` (plan decisions 1 to 4); tower parts' shadows (decision 7).
  - `world/Towers.tsx` draws the part kinds instanced; tokens `towerPlinth`, `towerDoor` (decision 6).
  - e2e in `e2e/scene/towers.spec.ts`: the 30-tower town under the caps on both tiers, named for AC4.
- [x] S307-T2 Grass patches, a path and stones on the wall (S307-AC5, S307-AC6) · after: T1 · 2 h · world-builder · #270
  - `world/yardLook.ts` and its test; `world/YardGround.tsx`; `YardScene.tsx` uses it and colours the walls
    `yardStone`; tokens `yardStone`, `groundLight`, `groundDark`, `groundPath` (decisions 5 to 7).
- [ ] S307-T3 Faiz walks among the keeps (S307-AC7) · manual, no code PR, exempt from the 1 to 4 h rule · after: T2, deploy · 0.25 h · #271
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S307-AC1 | T1 | unit |
| S307-AC2 | T1 | unit |
| S307-AC3 | T1 | unit |
| S307-AC4 | T1 | unit, e2e |
| S307-AC5 | T2 | unit |
| S307-AC6 | T2 | unit |
| S307-AC7 | T3 | manual |

## Found while building

- None yet.
