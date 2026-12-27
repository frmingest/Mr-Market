# S320 tasks: The Market Quarter

Spec: `specs/320-market-quarter/specification.md`, rev 1. Plan: `specs/320-market-quarter/plan.md`.

## Tasks

**One PR:** T1 to T10, against `main`. The switch opens in T10, so nothing half-built goes live. Alone: T11 (Faiz looks).
T1 and T2 add new files only. T3 to T10 touch shared screen files, so they run one after the other, after S319's village.
Each task writes its failing test first.

- [ ] S320-T1 The lane's plan: rows, name order, quiet stretch, goods, banners, house, edge, and a way to every stall (S320-AC4, S320-AC5, S320-AC6) · after: S319-T8 · 4 h
- [ ] S320-T2 The market file: cut to 14 pieces without money, licence gate, colour audit, credit rows (S320-AC5, S320-AC14) · after: S319-T8 · 2 h
- [ ] S320-T3 One move for every place, lands still shut; nothing looks different (S320-AC3) · after: T1, S319-T11 · 4 h
- [ ] S320-T4 The Quarter drawn: stalls turned and doubled, names, signs, mist, plain shapes until the file is in (S320-AC4, S320-AC6, S320-AC7, S320-AC11, S320-AC12) · after: T2, T3 · 4 h
- [ ] S320-T5 The arch with its words, and stalls out of the courtyard (S320-AC1, S320-AC2, S320-AC9) · after: T4 · 3 h
- [ ] S320-T6 Go in and out: the fade's name, his spot kept, a storm ended, failure leads home (S320-AC3, S320-AC4, S320-AC12) · after: T5 · 3 h
- [ ] S320-T7 A stall's plate, and the panel from a stall: his row first, the lane changed on closing (S320-AC7, S320-AC10, S320-AC11) · after: T6 · 4 h
- [ ] S320-T8 The Plain view, with and without 3D, keys and reader (S320-AC11, S320-AC13) · after: T7 · 3 h
- [ ] S320-T9 Registry, budget entry, speed path, and the counts from both ends of the lane (S320-AC14) · after: T8 · 3 h
- [ ] S320-T10 Browser tests, the older criteria revised and their tests renamed, the switch opened (S320-AC1, S320-AC3, S320-AC7, S320-AC9, S320-AC10, S320-AC11, S320-AC12, S320-AC13, S320-AC14) · after: T9 · 4 h
- [ ] S320-T11 [manual] Faiz walks the lane with two companies followed and runs the speed check twice; two rows in the performance table (S320-AC15, S320-AC16) · after: T10, deploy · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S320-AC1 | T5, T10 | unit, e2e |
| S320-AC2 | T5 | unit |
| S320-AC3 | T3, T6, T10 | unit, e2e |
| S320-AC4 | T1, T4, T6 | unit, headless 3D |
| S320-AC5 | T1, T2 | unit |
| S320-AC6 | T1, T4 | unit, headless 3D |
| S320-AC7 | T4, T7, T10 | unit, e2e |
| S320-AC9 | T5, T10 | unit, e2e |
| S320-AC10 | T7, T10 | unit, e2e |
| S320-AC11 | T4, T7, T8, T10 | unit, e2e |
| S320-AC12 | T4, T6, T10 | e2e |
| S320-AC13 | T8, T10 | unit, e2e |
| S320-AC14 | T2, T9, T10 | headless 3D, e2e |
| S320-AC15 | T11 | manual |
| S320-AC16 | T11 | manual |
