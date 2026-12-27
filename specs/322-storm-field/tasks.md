# S322 tasks: The storm field and people who walk

Spec: `specs/322-storm-field/specification.md`, rev 1. Plan: `specs/322-storm-field/plan.md`.

## Tasks

**Field PR:** T1 to T6: the field, its wall and its storm. **People PR:** T8 to T11: six people in town. Each goes against
`main`, never stacked: the People PR starts from `main` once the Field PR is there. Alone: T7 and T12 (Faiz looks).
Each task writes its failing test first.

- [ ] S322-T1 The field's plan: frame, sections, camp list, solids, a way to the tent and every section (S322-AC1, S322-AC2, S322-AC6) · after: S319-T11 · 3 h
- [ ] S322-T2 The camp's file: engines, tent, banner, rocks and four posed skeletons, licence texts, credit rows, colour audit (S322-AC6) · after: S319-T11 · 3 h
- [ ] S322-T3 The field drawn: sections in the tower's stones, mist and "?", names, board, plain shapes when the file fails (S322-AC2, S322-AC3, S322-AC5, S322-AC10) · after: T1, T2 · 4 h
- [ ] S322-T4 Plates for tent and sections, K opens the storm panel, the board's lines in and out of a storm, keys and reader (S322-AC3, S322-AC4, S322-AC5, S322-AC10, S322-AC12) · after: T3 · 4 h
- [ ] S322-T5 The storm camera: there and back, a cut under reduced motion, the shadow over the field (S322-AC4) · after: T4 · 3 h
- [ ] S322-T6 Browser tests, counts from every side, S310's two criteria revised and their tests renamed (S322-AC1, S322-AC3, S322-AC4, S322-AC5, S322-AC10, S322-AC11, S322-AC12) · after: T5 · 4 h
- [ ] S322-T7 [manual] Faiz tries the three falls at the field and runs the speed check twice; two rows in the performance table (S322-AC13) · after: T6, deploy · 1 h
- [ ] S322-T8 Routes, workers and whose turn it is, with the proof that all stand clear (S322-AC7, S322-AC8, S322-AC9) · after: T6 · 3 h
- [ ] S322-T9 The people's file: three walkers with one walk, three posed workers, credit rows, size measured (S322-AC7) · after: T6 · 4 h
- [ ] S322-T10 People drawn, walking and solid; they stop for the hero, the rain and reduced motion (S322-AC7, S322-AC8, S322-AC9, S322-AC10) · after: T8, T9 · 4 h
- [ ] S322-T11 Browser tests: three loops at most, a blocked file, none in the yard, counts again (S322-AC1, S322-AC7, S322-AC8, S322-AC10, S322-AC11) · after: T10 · 3 h
- [ ] S322-T12 [manual] Faiz walks among the people and runs the speed check twice again (S322-AC13) · after: T11, deploy · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S322-AC1 | T1, T6, T11 | unit, headless 3D |
| S322-AC2 | T1, T3 | unit |
| S322-AC3 | T3, T4, T6 | unit, headless 3D |
| S322-AC4 | T4, T5, T6 | unit, e2e |
| S322-AC5 | T3, T4, T6 | unit, headless 3D |
| S322-AC6 | T1, T2 | unit |
| S322-AC7 | T8, T9, T10, T11 | unit, headless 3D |
| S322-AC8 | T8, T10, T11 | unit, e2e |
| S322-AC9 | T8, T10 | unit |
| S322-AC10 | T3, T4, T6, T10, T11 | unit, e2e |
| S322-AC11 | T6, T11 | headless 3D, e2e |
| S322-AC12 | T4, T6 | e2e |
| S322-AC13 | T7, T12 | manual |
