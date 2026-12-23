# S905 tasks: Save, delete and bring back my data

Spec: `specs/905-export-and-delete/specification.md`, rev 1. Plan: `specs/905-export-and-delete/plan.md`.

## Tasks

- [x] S905-T1 The kinds list, the value rules and the copy writer, with the data-map section and the decisions row; tests first (S905-AC2 unit half, S905-AC3) · after: none · 3 h
- [x] S905-T2 Save a copy: the read, the route, the limit rule, clean logs, route walk (S905-AC1, S905-AC2, S905-AC10 copy part, S905-AC11 copy part, S905-AC12 copy part) · after: T1 · 4 h
- [x] S905-T3 Delete everything on the server, the lock shared with S404's upload, and S403 rev 2 with its tests moved (S905-AC4, S905-AC5, S905-AC10 delete part, S905-AC11 delete part, S905-AC12 delete part) · after: T2 · 3 h
- [x] S905-T4 The copy reader with every refusal, and the kept first-version copy; tests first (S905-AC8 unit half, S905-AC9 unit half) · after: T1 · 4 h
- [x] S905-T5 Bring back a copy on the server: the route, the round trip, and the Postgres step in CI (Faiz's click) (S905-AC1 one-moment test, S905-AC5 bring-back part, S905-AC6, S905-AC7, S905-AC8, S905-AC9, S905-AC10, S905-AC11, S905-AC12) · after: T3, T4 · 4 h
- [ ] S905-T6 "Your data" in the Menu: save a copy and bring one back, with words and screenshots (S905-AC13, S905-AC15, S905-AC16, S905-AC17) · after: T5 · 4 h
- [ ] S905-T7 Delete everything on the screen, last, so a way back is there first (S905-AC14, S905-AC16 and S905-AC17 delete part) · after: T6 · 3 h
- [ ] S905-T8 [manual] Faiz saves a copy from the live app and opens it (S905-AC18) · after: T6 · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S905-AC1 | T2, T5 | API |
| S905-AC2 | T1, T2 | unit, API |
| S905-AC3 | T1 | unit |
| S905-AC4 | T3 | API |
| S905-AC5 | T3, T5 | API |
| S905-AC6 | T5 | API |
| S905-AC7 | T5 | API |
| S905-AC8 | T4, T5 | unit, API |
| S905-AC9 | T4, T5 | unit, API |
| S905-AC10 | T2, T3, T5 | API |
| S905-AC11 | T2, T3, T5 | unit, API |
| S905-AC12 | T2, T3, T5 | API |
| S905-AC13 | T6 | unit, e2e |
| S905-AC14 | T7 | unit, e2e |
| S905-AC15 | T6 | e2e |
| S905-AC16 | T6, T7 | unit, e2e |
| S905-AC17 | T6, T7 | unit, e2e |
| S905-AC18 | T8 | manual |

## Found while building

Nothing yet.
