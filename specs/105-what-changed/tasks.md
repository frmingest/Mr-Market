# S105 tasks: "What changed?" when Mr Market's mood turns

Spec: `specs/105-what-changed/specification.md`, rev 1. Plan: `specs/105-what-changed/plan.md`.

## Tasks

- [x] S105-T1 The judge: `what_changed_v1.judge` on two frame entries, every combination, no price import (S105-AC3, S105-AC4; unit parts of S105-AC1, S105-AC2, S105-AC6) · after: S403-T1 (S501 is on main) · 3 h
- [x] S105-T2 The `GET /api/what-changed` route: two frames by exact day, cards that count, sample mode, closed when signed out, client types (API parts of S105-AC2) · after: T1, S403-T2, S403-T4 · 3 h
- [x] S105-T3 Card logic and words: which card, slot order, result lines, weekday, last look through a given storage, words lint and price pattern test (S105-AC8; unit parts of S105-AC1, S105-AC5) · after: none · 3 h
- [ ] S105-T4 The card in the yard: dialog, focus, answer and close, hook `card()`, data-map row; e2e with a fulfilled route (S105-AC1, S105-AC2, S105-AC5, S105-AC6, S105-AC7) · after: T2, T3, S101-T3 · 4 h
- [ ] S105-T5 Look-and-judge: taps on a changed day, 390 px fit, where the eye goes, into `evidence.md` (S105-AC9, S105-AC10, S105-AC11) · after: T4 and a deploy with two stored nights · 1 h, Faiz and the playtester

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S105-AC1 | T1, T3, T4 | unit, e2e |
| S105-AC2 | T1, T2, T4 | unit, API, e2e |
| S105-AC3 | T1 | unit |
| S105-AC4 | T1 | unit |
| S105-AC5 | T3, T4 | unit, e2e |
| S105-AC6 | T1, T4 | unit, e2e |
| S105-AC7 | T4 | e2e |
| S105-AC8 | T3 | unit |
| S105-AC9 | T5 | manual |
| S105-AC10 | T5 | manual |
| S105-AC11 | T5 | manual |

## Found while building

- T3: S505 (returns record) and S104 (thesis flag) are not written, so their words are not known. Result lines name only the S302 wall words and Strong, Mixed or Thin; any other word gets a plain "not what it was" line, never the raw text.
