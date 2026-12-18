# S404 tasks: My holdings as towers

Spec: `specs/404-holdings-and-prices/specification.md`, rev 1. Plan: `specs/404-holdings-and-prices/plan.md`.

## Tasks

T1 to T3 need no broker file. T4 starts only when Faiz's redacted sample arrives; T5 and T6 follow it.

- [ ] S404-T1 The price symbol rule (`yahoo_symbol.py`: Oslo, US, unknown), migration 0004 (`isin`, `price_symbol`, nullable `instrument_type`), data-map row; tests first (S404-AC11 symbol half) · after: none · 3 h
- [ ] S404-T2 The store from already-read rows: one "Broker" account, company match by ISIN then ticker, new snapshot replaces the old one's positions in one transaction, cash or unknown; tests first on made-up rows (S404-AC6 store half, S404-AC11 row half, S404-AC12 store half) · after: T1 · 3 h
- [ ] S404-T3 The HUD item: owner menu, "Upload your holdings file", file picker, answer line from `data/words/upload.ts`, hidden in sample mode; Vitest and Playwright on a mocked API first (S404-AC1 answer-line half, S404-AC13) · after: none · 3 h
- [ ] S404-T4 The broker layout and parser, from Faiz's redacted sample: `format_v1.py` (then its freeze line, Faiz's click), `csv_parser.py`, eight refusal cases first (S404-AC3 parse half) · after: T1, Faiz's sample · 4 h
- [ ] S404-T5 The upload route `POST /api/holdings/file`: in-memory body, 1 MB cap, fingerprint, sample-mode and signed-out refusals, route walk, clean logs; API tests first (S404-AC1, S404-AC2, S404-AC3, S404-AC4, S404-AC5, S404-AC6, S404-AC7, S404-AC8, S404-AC9, S404-AC12) · after: T2, T4 · 4 h
- [ ] S404-T6 [manual] Look and judge: Faiz uploads his real file on the live app and sees his towers; one `evidence.md` line, the file never committed (S404-AC10) · after: T3, T5 · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S404-AC1 | T3, T5 | API, Vitest |
| S404-AC2 | T5 | API |
| S404-AC3 | T4, T5 | unit, API |
| S404-AC4 | T5 | API |
| S404-AC5 | T5 | API |
| S404-AC6 | T2, T5 | unit, API |
| S404-AC7 | T5 | API |
| S404-AC8 | T5 | API |
| S404-AC9 | T5 | unit |
| S404-AC10 | T6 | manual |
| S404-AC11 | T1, T2 | unit |
| S404-AC12 | T2, T5 | unit, API |
| S404-AC13 | T3 | e2e |

## Found while building

- none yet
