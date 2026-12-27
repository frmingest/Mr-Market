# S321 tasks: Buildings you walk into

Spec: `specs/321-buildings-you-walk-into/specification.md`, rev 1. Plan: `specs/321-buildings-you-walk-into/plan.md`.

## Tasks

Two PRs against `main`, the second after the first is merged. **Hall of Records PR:** T1 to T8. **Town Hall PR:** T9 to
T11. Each opens its own room in its last task, so nothing half-built goes live. Alone: T12 (Faiz looks).
T2 to T8, then T10 and T11, touch the same screen files, so they run one after the other. Each task writes its failing
test first.

- [ ] S321-T1 The server's read of one company's whys and look backs, owner only, with contract, data map and route list (S321-AC5, S321-AC10) · after: none · 3 h
- [ ] S321-T2 Both rooms' plans, and the camera that stays inside (S321-AC3) · after: S319-T11, S320-T10 · 4 h
- [ ] S321-T3 Doors: which open, in and out at the door, a failure's line; both still shut (S321-AC1, S321-AC2, S321-AC11) · after: T2 · 4 h
- [ ] S321-T4 The Hall of Records drawn: room, shelf of whys, seals, dust sheets (S321-AC3, S321-AC4, S321-AC9) · after: T3 · 4 h
- [ ] S321-T5 The library's bookcase moves in, with its plate and panel (S321-AC6) · after: T4 · 3 h
- [ ] S321-T6 The panel of whys: current, earlier, look backs, S104's and S108's buttons (S321-AC4, S321-AC5, S321-AC9, S321-AC10) · after: T1, T5 · 4 h
- [ ] S321-T7 The Hall of Records in the Plain view, keys and reader (S321-AC13) · after: T6 · 3 h
- [ ] S321-T8 Its registry and budget entry, speed path, counts and browser tests; older criteria revised; the room opened (S321-AC1, S321-AC2, S321-AC5, S321-AC6, S321-AC9, S321-AC11, S321-AC12, S321-AC13) · after: T7 · 4 h
- [ ] S321-T9 The boards' counts, marks and lines as pure code (S321-AC7, S321-AC9, S321-AC10) · after: none · 3 h
- [ ] S321-T10 The Town Hall drawn: five boards, marks, mist, dust sheets, and the panel that names companies (S321-AC3, S321-AC7, S321-AC8, S321-AC9) · after: T8, T9 · 4 h
- [ ] S321-T11 Its Plain view, registry and budget entry, speed path, counts and browser tests; the room opened (S321-AC1, S321-AC2, S321-AC8, S321-AC9, S321-AC11, S321-AC12, S321-AC13) · after: T10 · 4 h
- [ ] S321-T12 [manual] Faiz visits both rooms and runs the speed check twice in each; four rows in the performance table (S321-AC14, S321-AC15) · after: T11, deploy · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S321-AC1 | T3, T8, T11 | unit, e2e |
| S321-AC2 | T3, T8, T11 | unit, e2e |
| S321-AC3 | T2, T4, T10 | unit, headless 3D |
| S321-AC4 | T4, T6 | unit, headless 3D |
| S321-AC5 | T1, T6, T8 | API, unit, e2e |
| S321-AC6 | T5, T8 | unit, e2e |
| S321-AC7 | T9, T10 | unit, headless 3D |
| S321-AC8 | T10, T11 | unit, e2e |
| S321-AC9 | T4, T6, T8, T9, T10, T11 | unit, e2e |
| S321-AC10 | T1, T6, T9 | API, unit |
| S321-AC11 | T3, T8, T11 | e2e |
| S321-AC12 | T8, T11 | headless 3D, e2e |
| S321-AC13 | T7, T8, T11 | unit, e2e |
| S321-AC14 | T12 | manual |
| S321-AC15 | T12 | manual |
