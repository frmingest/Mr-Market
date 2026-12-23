# S103 tasks: Walk into a company's land

Spec: `specs/103-a-companys-land/specification.md`, rev 1. Plan: `specs/103-a-companys-land/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S103-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [ ] S103-T1 The land's plan and the wall stone's rule (unit parts of S103-AC3, S103-AC4) · after: none · 3 h · world-builder
  - `places/holding-land/plan.ts`, `dressing.ts`, `wallStone.ts`; the start tilt and `inView` (decisions 4, 5, 7, 8).
- [ ] S103-T2 The land's words, spots and lines (unit parts of S103-AC5, S103-AC6, S103-AC10, S103-AC11) · after: T1 · 3 h · world-builder
  - `landLogic.ts`, `words.ts`, the words snapshot (decisions 9 to 11).
- [ ] S103-T3 The move between places (unit parts of S103-AC1, S103-AC2, S103-AC9; S103-AC12) · after: none · 3 h · world-builder
  - `placeMove.ts`, `landsOpen.ts`, their tests (decisions 2, 3, 13).
- [ ] S103-T4 Go in, look, come back (S103-AC1, S103-AC2, S103-AC3, S103-AC8) · after: T1, T3 · 4 h · world-builder
  - `useLand.ts`, `LandScene.tsx`, the gate, the fade, "Go in" and "Go out", `YardHud.tsx`, the hook, the registry (decisions 1, 3, 6, 14, 16, 17).
- [ ] S103-T5 The stone and Mr Market on the land (S103-AC4, S103-AC5, S103-AC6, S103-AC7, S103-AC11) · after: T2, T4 · 4 h · world-builder
  - `WallStone.tsx`, `SpotPlate.tsx`, `StoneCard.tsx`, the cart and its slate (decisions 7, 9, 10).
- [ ] S103-T6 The land in the Plain view (S103-AC10) · after: T5 · 3 h · world-builder
  - `LandPlain.tsx`, "Its land" in the list, no 3D (decision 12).
- [ ] S103-T7 A land that cannot be shown (S103-AC9) · after: T4 · 2 h · world-builder
  - `LandGuard.tsx`, the line, the upload case (decision 15).
- [ ] S103-T8 Open the door on the live app (S103-AC12) · after: T5, T6, T7, S312-T7 · 1 h · world-builder
  - `YARD_MEASURED` to true; its test reads the table (decision 13).
- [ ] S103-T9 Faiz walks into three lands (S103-AC13) · manual, no code PR, exempt from the 1 to 4 h rule · after: T8, deploy · 0.25 h
  - Faiz's line in `evidence.md`; the land's row in the performance table.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S103-AC1 | T3, T4 | unit, e2e |
| S103-AC2 | T3, T4 | unit, e2e |
| S103-AC3 | T1, T4 | unit, e2e |
| S103-AC4 | T1, T5 | unit, headless 3D |
| S103-AC5 | T2, T5 | unit, e2e |
| S103-AC6 | T2, T5 | unit, e2e |
| S103-AC7 | T5 | e2e |
| S103-AC8 | T4 | e2e |
| S103-AC9 | T3, T7 | unit, e2e |
| S103-AC10 | T2, T6 | unit, e2e |
| S103-AC11 | T2, T5 | unit, e2e |
| S103-AC12 | T3, T8 | unit |
| S103-AC13 | T9 | manual |
