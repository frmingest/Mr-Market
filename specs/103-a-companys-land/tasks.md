# S103 tasks: Walk into a company's land

Spec: `specs/103-a-companys-land/specification.md`, rev 2. Plan: `specs/103-a-companys-land/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S103-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S103-T1 The land's plan and the wall stone's rule (unit parts of S103-AC14, S103-AC4) · after: none · 3 h · world-builder
  - `places/holding-land/plan.ts`, `dressing.ts` (the stall on Pip's only), `world/land/wallStone.ts`; the start tilt and `inView` (decisions 4, 5, 7, 8).
- [x] S103-T2 The land's words, spots and lines (unit parts of S103-AC5, S103-AC6, S103-AC10, S103-AC11) · after: T1 · 3 h · world-builder
  - `world/land/landLogic.ts`, `places/holding-land/words.ts`, the words snapshot (decisions 9 to 11).
- [x] S103-T3 The move between places (unit parts of S103-AC1, S103-AC2, S103-AC9, S103-AC12) · after: none · 3 h · world-builder
  - `placeMove.ts`, `landsOpen.ts`, their tests (decisions 2, 3, 13).
- [x] S103-T4 The yard's HUD in its own file (setup, no behaviour change) · after: none · 2 h · world-builder
  - `YardHud.tsx`; every existing test stays green (decision 17).
- [x] S103-T5 Go in and come back (S103-AC1, S103-AC2; the keep of S103-AC14; part of S103-AC12) · after: T2, T3, T4 · 4 h · world-builder
  - `useLand.ts`, `LandScene.tsx` with ground, keep and gate, `SpotPlate.tsx` for the gate, the fade, both buttons on Pip's card, "Go in" and "Go out" (absent when closed), quiet yard watchers, the hook, the registry and its test (decisions 1, 3, 6, 10, 14, 16, 17).
- [ ] S103-T6 The stone and Mr Market drawn (S103-AC14, S103-AC4, S103-AC8; the pose of S103-AC6) · after: T5 · 3 h · world-builder
  - `WallStone.tsx`, `MrMarket`'s spot, plants and stall, shapes disposed, draws counted (decisions 1, 7, 9).
  - The yard's horizon round the land; the dressing's solid pieces and the plank join the mover's boxes; the haze stone stays out of the batch.
- [ ] S103-T7 Read the stone, weigh his price (S103-AC5, S103-AC6, S103-AC7, S103-AC11) · after: T6 · 4 h · world-builder
  - `StoneCard.tsx`, the stone's plate, the slate by the cart (decisions 9, 10).
- [ ] S103-T8 The land in the Plain view (S103-AC10; part of S103-AC12) · after: T7 · 3 h · world-builder
  - `LandPlain.tsx`, "Its land" in the list (absent when closed), no 3D (decision 12).
- [ ] S103-T9 A land that cannot be shown (S103-AC9) · after: T6, S312-T4 · 2 h · world-builder
  - `LandGuard.tsx`, the line, a failed answer, a lost picture (decision 15).
- [ ] S103-T10 Open the door on the live app (S103-AC12) · after: T7, T8, T9, S312-T7 · 1 h · world-builder
  - `YARD_MEASURED` to true; its test reads the table (decision 13).
- [ ] S103-T11 Faiz walks into three lands (S103-AC13) · manual, no code PR, exempt from the 1 to 4 h rule · after: T10, deploy · 0.25 h
  - Faiz's line in `evidence.md`; the land's row in the performance table.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S103-AC1 | T3, T5 | unit, e2e |
| S103-AC2 | T3, T5 | unit, e2e |
| S103-AC14 | T1, T5, T6 | unit, e2e |
| S103-AC4 | T1, T6 | unit, headless 3D |
| S103-AC5 | T2, T7 | unit, e2e |
| S103-AC6 | T2, T6, T7 | unit, e2e |
| S103-AC7 | T7 | e2e |
| S103-AC8 | T6 | e2e |
| S103-AC9 | T3, T9 | unit, e2e |
| S103-AC10 | T2, T8 | unit, e2e |
| S103-AC11 | T2, T7 | unit, e2e |
| S103-AC12 | T3, T5, T8, T10 | unit |
| S103-AC13 | T11 | manual |
