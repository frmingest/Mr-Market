# S503 tasks: Worth ranges from filed yearly figures

Spec: `specs/503-worth-ranges/specification.md`, rev 1. Plan: `specs/503-worth-ranges/plan.md`.

## Tasks

Tests first in every task. T1 needs nothing outside this spec; T2 needs S407-T3.

- [x] S503-T1 The worth rule: the `worth_v1` table and steps for most companies and for banks, bank returns, checked by a second route (S503-AC1, S503-AC2, S503-AC3 bank half) · after: none · 4 h
- [x] S503-T2 Owner earnings, share count, certificates and splits from statement lines, and every reason for no range. The PR body gives Faiz the freeze lines for T1's and T2's files and the three reused ones (S503-AC3 certificate half, S503-AC4 unit half, S503-AC5 unit half, S503-AC12 unit half, S503-AC13 words half) · after: T1, S407-T3 · 4 h
- [x] S503-T3 Migration, store and the weekend step after S407's job, with splits read once; register and data-map lines (S503-AC5, S503-AC7, S503-AC8 stored half, S503-AC9, S503-AC12, S503-AC13 log half) · after: T2, S407-T6 · 4 h
- [ ] S503-T4 Ranges in the world answer: reasons, the belief limit, two currencies compared in NOK; freeze line for `compare_worth_v1.py` (S503-AC4, S503-AC6, S503-AC8, S503-AC10) · after: T3, S407-T7 · 4 h
- [ ] S503-T5 NOK rates for the currencies companies report in, in the weekday price job (S503-AC11) · after: T3, S405-T3 · 1 h
- [ ] S503-T6 [manual] Look and judge: Faiz weighs three of his companies at the cart; one `evidence.md` line (S503-AC14) · after: T4, T5, S407-T9 · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S503-AC1 | T1 | unit |
| S503-AC2 | T1 | unit |
| S503-AC3 | T1, T2 | unit |
| S503-AC4 | T2, T4 | unit, API |
| S503-AC5 | T2, T3 | unit, integration |
| S503-AC6 | T4 | unit, API |
| S503-AC7 | T3 | integration |
| S503-AC8 | T3, T4 | integration, API |
| S503-AC9 | T3 | integration |
| S503-AC10 | T4 | API |
| S503-AC11 | T5 | integration |
| S503-AC12 | T2, T3 | unit, integration |
| S503-AC13 | T2, T3 | unit |
| S503-AC14 | T6 | manual |

## Found while building

- none yet
