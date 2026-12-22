# S404 tasks: My holdings as towers

Spec: `specs/404-holdings-and-prices/specification.md`, rev 1. Plan: `specs/404-holdings-and-prices/plan.md`.

## Tasks

T1 to T3 need no broker file. T4 starts only when Faiz's redacted sample arrives. S404-T5 and S405-T3 wait for the broker sample through S404-T4.

- [x] S404-T1 The price symbol rule (`yahoo_symbol.py`: Oslo, US, unknown), migration 0004 (`isin`, `price_symbol`, nullable `instrument_type` and `accounts.currency`), data-map row; tests first (S404-AC11 symbol half) · after: none · 3 h
- [x] S404-T2 The name cleaner (`company_name.py`) and the store from already-read rows: one "Broker" account, cash and currency or both NULL, company match by ISIN then ticker, unknown instrument type NULL, new snapshot replaces the old one's positions in one transaction; tests first on made-up rows (S404-AC6 store half, S404-AC11 row half, S404-AC12 store half, S404-AC14 cleaning half) · after: T1 · 4 h
- [x] S404-T3 The HUD item: owner menu, "Upload your holdings file", file picker, answer line from `data/words/upload.ts`, hidden signed out and in sample mode; names drawn as text only; Vitest and Playwright on a mocked API first (S404-AC1 answer-line half, S404-AC13, S404-AC14 render half) · after: none · 3 h
- [x] S404-T4 The broker layout and parser, from Faiz's redacted sample: `format_v1.py` (then its freeze line, Faiz's click), `csv_parser.py` with the number rule; refusal and number-format cases first (S404-AC3 parse half, S404-AC15) · after: T1, T2, Faiz's sample · 4 h
- [x] S404-T5 The upload route `POST /api/holdings/file`: in-memory body, 1 MB cap, fingerprint, sample-mode and signed-out refusals, route walk, clean logs; API tests first (S404-AC1, S404-AC2, S404-AC3, S404-AC4, S404-AC5, S404-AC6, S404-AC7, S404-AC8, S404-AC9, S404-AC12) · after: T2, T4 · 4 h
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
| S404-AC14 | T2, T3 | unit, Vitest, e2e |
| S404-AC15 | T4 | unit |

## Found while building

- No owner menu existed, so T3 adds a small "Menu" button (tap 1) and the upload item (tap 2).
- The Nordnet file has no ticker column, so `HeldRow.ticker` is now optional: the store matches by ISIN and, with no ticker, keeps the ISIN in `companies.ticker` (NOT NULL) and the price symbol NULL until an ISIN lookup is specified.
- S404-AC7 and AC10 say every first tower is Asleep, "No price yet". With no worth range, S501's `mood_v1` answers Masked, "No worth guess yet". The price and size stay unknown. A spec revision must pick one; T5 changes no rule.
- The plan says sample mode answers 409 `sample_mode`. S402's write guard (S402-AC7) answers 403 first, and stays; the route's own 409 sits behind it.
