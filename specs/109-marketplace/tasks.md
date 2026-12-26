# S109 tasks: The marketplace

Spec: `specs/109-marketplace/specification.md`, rev 3. Plan: `specs/109-marketplace/plan.md`.

## Tasks

- [x] S109-T1 The `followed` table, its store and kinds row, `GET /api/market` and stop following; the decision row for #451 and the roadmap line (S109-AC6 API half, S109-AC8, S109-AC10 API half, S109-AC12 for these routes) · after: S406-T4 · 4 h
- [x] S109-T2 Search and follow on the server, with limits, hostile rows, the register and data-map rows and S405 rev 3 (S109-AC2 API half, S109-AC3 API half, S109-AC4 API half, S109-AC5, S109-AC11 unit half, S109-AC12, S109-AC15) · after: T1 · 4 h
- [x] S109-T3 Followed companies in the weekday price job (S109-AC9) · after: T1 · 2 h
- [x] S109-T4 The hall, the stalls and the shared plate in the yard (S109-AC1 the building and its plate, S109-AC7, S109-AC10 unit half, S109-AC12 yard half) · after: T1, S313-T1 · 4 h
- [x] S109-T5 The panel and the price formatter: find, follow, stop following, a failed search (S109-AC1, S109-AC2, S109-AC3, S109-AC4, S109-AC6, S109-AC11 e2e halves) · after: T2, T4 · 4 h
- [x] S109-T6 Plain view, keys and phone (S109-AC13) · after: T5 · 3 h
- [ ] S109-T7 [manual] Faiz follows two companies; one `evidence.md` line, no names (S109-AC14) · after: T3, T6 · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S109-AC1 | T4, T5 | e2e |
| S109-AC2 | T2, T5 | API, e2e |
| S109-AC3 | T2, T5 | API, e2e |
| S109-AC4 | T2, T5 | API, e2e |
| S109-AC5 | T2 | API |
| S109-AC6 | T1, T5 | API, e2e |
| S109-AC7 | T4 | unit, headless 3D |
| S109-AC8 | T1 | API |
| S109-AC9 | T3 | integration |
| S109-AC10 | T1, T4 | API, unit |
| S109-AC11 | T2, T5 | unit, e2e |
| S109-AC12 | T1, T2, T4 | API, e2e |
| S109-AC13 | T6 | e2e |
| S109-AC14 | T7 | manual |
| S109-AC15 | T2 | API |
| S109-AC16 | rev 3, by bug fix | unit, e2e |

## Found while building

- none yet
