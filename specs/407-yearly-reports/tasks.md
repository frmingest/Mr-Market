# S407 tasks: Yearly reports give each tower its walls

Spec: `specs/407-yearly-reports/specification.md`, rev 1. Plan: `specs/407-yearly-reports/plan.md`.

## Tasks

Tests first in every task. T1 to T5 need nothing outside this spec.

- [x] S407-T1 Read tagged facts from a report file: contexts, units and numbers, ported and split; group totals, full years and one currency only (S407-AC6) · after: none · 4 h
- [ ] S407-T2 Facts to statement lines: frozen `ifrs_lines_v1.py`, borrowings with the zero proof, bank or insurer class; lease and decommissioning payments stored as 0, "none printed", only when a tagged cash flow statement has no such line and the balance sheet no such debt (rule in `borrowings_v1.py`, tested both ways: a tagged debt with no payment line stays unknown); discontinued profit is stored the same way when a tagged income statement has no such line. The PR body gives Faiz the freeze lines, `borrowings_v1.py` too (S407-AC3 unit half, S407-AC6's negative borrowings, S407-AC7) · after: T1 · 4 h
- [ ] S407-T3 Statement lines to wall lines, newest report wins, newest four, 18-month limit; pure parts only. Freeze lines for `filings_v1.py` and `wall_lines_v1.py` in the PR body (S407-AC13 rule half; pure parts of S407-AC5, S407-AC8, S407-AC9) · after: T2 · 3 h
- [ ] S407-T4 Migration for `filings` and `filing_lines`, the store, and wall lines written with NULL for unknown; data-map rows for both tables (S407-AC5 stored half, S407-AC8) · after: T3 · 4 h
- [ ] S407-T5 Safe fetch: streamed download, size caps, issuer check, hostile files refused (S407-AC12 unit half) · after: T1, T3 · 3 h
- [ ] S407-T6 The `reports-weekly` job, its run record and clean logs; Newsweb's register row and data-map source row (S407-AC1, S407-AC9, S407-AC10, S407-AC11, S407-AC12, S407-AC14, S407-AC15) · after: T4, T5, S404-T5, S405-T3, S406-T4 · 4 h
- [ ] S407-T7 Real walls in the world answer: class and type from the report, reasons for no report and an old one; S401's wall text revised in the same PR (S407-AC2, S407-AC3, S407-AC4, S407-AC5, S407-AC13) · after: T4, S405-T4 · 4 h
- [ ] S407-T8 The schedule: `railway.reports.json`, architecture section 9, the decisions row, Faiz's Railway steps (setup) · after: T6, S403-T5 (#214) · 2 h
- [ ] S407-T9 [manual] Look and judge: Faiz checks one wall against the company's own report after the first weekend run; one `evidence.md` line (S407-AC16) · after: T7, T8, S406-T5 · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S407-AC1 | T6 | integration |
| S407-AC2 | T7 | API |
| S407-AC3 | T2, T7 | unit, API |
| S407-AC4 | T7 | API |
| S407-AC5 | T3, T4, T7 | unit, integration, API |
| S407-AC6 | T1, T2 (negative borrowings) | unit |
| S407-AC7 | T2 | unit |
| S407-AC8 | T3, T4 | unit, integration |
| S407-AC9 | T3, T6 | unit, integration |
| S407-AC10 | T6 | integration |
| S407-AC11 | T6 | integration |
| S407-AC12 | T5, T6 | unit, integration |
| S407-AC13 | T3, T7 | unit |
| S407-AC14 | T6 | unit, integration |
| S407-AC15 | T6 | unit |
| S407-AC16 | T9 | manual |

## Found while building

- none yet
