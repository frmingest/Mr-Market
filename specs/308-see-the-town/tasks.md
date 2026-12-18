# S308 tasks: See the town from the yard

Spec: `specs/308-see-the-town/specification.md`, rev 1. Plan: `specs/308-see-the-town/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S308-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S308-T1 The yard opens looking out over the town (S308-AC1, S308-AC4) · after: none · 3 h · world-builder
  - `startView`, `resetView(v, aspect)`, `frameShare` and their tests (plan decisions 1, 2); `hookBridge.ts` passes the aspect.
  - S304 rev 2 retires AC8 in this PR; every `S304-AC8` name is renamed to S308-AC1 (files in decision 5); S304-AC5's drag test reads its start.
  - e2e: `journeys/view.spec.ts` start view; `scene/towers.spec.ts` caps at arrival, named for AC4.
- [x] S308-T2 Fog haze thins toward its top (S308-AC2) · after: none · 1 h · world-builder
  - `hazeAlpha` and its test; an exported `hazeGeometry` with its test; `Towers.tsx` builds the haze with vertex alpha (decision 3).
- [ ] S308-T3 A broken crown leans (S308-AC3) · after: none · 2 h · world-builder
  - `CROWN_LEAN_DEG`, `crownLean` and their tests; `Towers.tsx` builds the broken crown leaning (decision 4).
- [ ] S308-T4 Faiz looks at the town from the yard (S308-AC5) · manual, no code PR, exempt from the 1 to 4 h rule · after: T1, T2, T3, deploy · 0.25 h
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S308-AC1 | T1 | unit, e2e |
| S308-AC2 | T2 | unit |
| S308-AC3 | T3 | unit |
| S308-AC4 | T1 | unit, e2e |
| S308-AC5 | T4 | manual |

## Found while building

- None yet.
