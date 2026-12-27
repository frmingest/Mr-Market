# S319 tasks: The great courtyard

Spec: `specs/319-great-courtyard/specification.md`, rev 1. Plan: `specs/319-great-courtyard/plan.md`.

## Tasks

Three PRs, each after the last is merged. **Rule PR:** T1 (Faiz's click for `.claude/`). **Courtyard PR:** T2 to T8,
the first Faiz sees: walls, castle, ground, road, hills, towers, every helper and the bookcase at its final place. The switch
opens in T8, so nothing half-built goes live. **Country and village PR:** T10 and T11. Alone: T9 and T12 (Faiz looks).
Each task writes its failing test first.

- [x] S319-T1 The rule: 3D standard rule 4 lets a computer open a place before a phone is measured, decision row D-078, the roadmap (setup) · after: none · 1 h
- [ ] S319-T2 Make room: canvas and place choice out of the page, every position a parameter; nothing looks different (setup) · after: T1, S317-T3, S318-T3 · 4 h
- [ ] S319-T3 The mover learns turned walls, round trunks and an outer edge (S319-AC3, S319-AC9) · after: T2 · 3 h
- [ ] S319-T4 The courtyard's plan: walls, castle, 32 tower places, helpers' spots, a way to each (S319-AC2, S319-AC4, S319-AC6, S319-AC9) · after: T3 · 4 h
- [ ] S319-T5 Walls, castle, ground, road and hills drawn: licence gate, castle file without flags, plain shapes, far view, shadow that follows (S319-AC2, S319-AC8, S319-AC11) · after: T4 · 4 h
- [ ] S319-T6 Towers twice as large with every mark, and cart, bell, people, marketplace and bookcase in place (S319-AC5, S319-AC6) · after: T5 · 4 h
- [ ] S319-T7 Who gets it: waiting line, failure line, the switch, the speed check's path, the older specs' revisions (S319-AC1, S319-AC11, S319-AC13) · after: T6 · 4 h
- [ ] S319-T8 Browser tests and counts, older real-town tests held in the yard, the switch opened (S319-AC1, S319-AC5, S319-AC6, S319-AC11, S319-AC12) · after: T7 · 4 h
- [ ] S319-T9 [manual] Faiz runs the speed check twice; two rows in the performance table (S319-AC14) · after: T8, deploy · 1 h
- [ ] S319-T10 The country: river, lane, fields, trees and rocks, none on the storm field's ground (#565), with counts (S319-AC3, S319-AC9, S319-AC12) · after: T8 · 4 h
- [ ] S319-T11 The village: seven houses, closed lines, plates, Plain view, keys and reader, with counts (S319-AC7, S319-AC8, S319-AC9, S319-AC12, S319-AC13) · after: T10 · 4 h
- [ ] S319-T12 [manual] Faiz walks from castle to road's end and runs the speed check twice again (S319-AC14, S319-AC15) · after: T11, deploy · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S319-AC1 | T7, T8 | unit, e2e |
| S319-AC2 | T4, T5 | unit, headless 3D |
| S319-AC3 | T3, T10 | unit, headless 3D |
| S319-AC4 | T4 | unit |
| S319-AC5 | T6, T8 | unit, e2e, headless 3D |
| S319-AC6 | T4, T6, T8 | unit, e2e |
| S319-AC7 | T11 | unit, e2e |
| S319-AC8 | T5, T11 | unit |
| S319-AC9 | T3, T4, T10, T11 | unit |
| S319-AC11 | T5, T7, T8 | e2e |
| S319-AC12 | T8, T10, T11 | headless 3D, e2e |
| S319-AC13 | T7, T11 | e2e |
| S319-AC14 | T9, T12 | manual |
| S319-AC15 | T12 | manual |
