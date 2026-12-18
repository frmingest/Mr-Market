# S404 plan: My holdings as towers

| | |
|---|---|
| Spec | `specs/404-holdings-and-prices/specification.md`, rev 1 |
| Spec issue | #302 |

## In plain words

One button in the yard: "Upload your holdings file". The server reads the file in memory, keeps company and quantity per row, and drops the file. Only a fingerprint is kept, so the same file twice is spotted.

Two choices for you. The file layout lives in one small file, written from your redacted sample; until it arrives, only the reading part waits. A new upload replaces the old one, which keeps only its date and fingerprint.

Biggest risk: your broker changes its layout. Then the upload is refused with a plain line, and nothing is stored. Undo: revert the task PRs and run the migration down.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | The file comes as the raw request body (`application/octet-stream`), read in memory with a hard 1 MB cap | Multipart form upload (`python-multipart` is already pinned) | Starlette spools a multipart file to a temp file on disk past its spool size; AC2 says the file is nowhere on disk. A cross-site form cannot send this type without a preflight, and no CORS origin is allowed | 9 |
| 2 | Delimiter, encoding (BOM included), header names, column map, decimal rule ("12,5" is 12.5) and the cash-line rule live in one module, `backend/app/records/imports/format_v1.py`, written from Faiz's sample in T4 and then listed in `.claude/frozen-versions.sha256` (Faiz's click) | Guess the delimiter and decimal mark per file | A guess can read "1.250" as 1.25 or 1250. Anything else is "another broker's layout" (AC3). It decides stored quantities, so rule 3 freezes it; a new layout is `format_v2.py` | 1, 2, 3, 8 |
| 3 | The price symbol rule is one pure function, `backend/app/facts/market/yahoo_symbol.py`: market Oslo gives ticker plus ".OL", market US gives the ticker as is, anything else gives `None`. The import stores the result in `companies.price_symbol`; S405's job reads that column and builds FX symbols with the same module | Each side derives its own symbol | One rule, one home (ET-2). `None` is stored as NULL: unknown (rule 2). `format_v1.py` names the field that gives the market | 2, 8 |
| 4 | A new upload is a new snapshot; in the same transaction the previous snapshot's positions are deleted, its date and hash stay | Keep every snapshot's positions | Log rows 2 and 3. Fewer stored holdings (US2). Companies and prices stay | 9 |
| 5 | A row matches a stored company by ISIN when both have one, else by upper-case ticker; a new company is inserted | Always insert new companies | Prices are per company (AC6) | 2 |
| 6 | The API answers codes and counts; the plain lines live in `frontend/src/data/words/upload.ts` | Sentences in the backend | Words lint judges `data/words/` (rule 6); no cell value reaches a line | 6, 13 |
| 7 | One fixed account named "Broker", created on the first upload | One account per file | AC12. Cash and its currency from the cash line, else NULL and NOK (S405 log 1) | 2 |

Decision 2 matters beyond this spec (every later import format): the main session adds a `specs/decisions.md` row.

## Data

Migration `backend/alembic/versions/0004_holdings_import.py` (revises 0003), up/down/up in CI.

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `companies.isin` | new, `String(12)`, nullable | yes (what Faiz owns) | 0004 |
| `companies.price_symbol` | new, `String(30)`, nullable: NULL is "symbol unknown" | yes | 0004 |
| `companies.instrument_type` | becomes nullable: the file may not carry it; NULL is not a fund | yes | 0004 (down refuses if a NULL exists) |
| `accounts` | one row "Broker"; no number stored | yes | none |
| `position_snapshots`, `positions` | written by the import; old snapshot keeps `taken_at` and `file_hash` only | yes | none |

Kept until Faiz deletes them; no file, cost, value, account number, date or note is stored. `docs/compliance/data-map.md` changes in T1.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `POST /api/holdings/file` | raw bytes, `application/octet-stream`, at most 1,048,576 (reading stops at the cap plus one) | 200 `{"outcome": "stored", "holdings_read": 3, "zero_skipped": 0, "taken_at": ISO}`; 200 `{"outcome": "same_file", "last_upload": ISO}` (SHA-256 of the raw bytes equals the newest snapshot's) | 401 by S901's gate; 409 `{"error": "sample_mode"}`; 413 `{"error": "too_big"}`; 415 wrong content type; 422 `{"error": code, "rows": [n, ...], "field": name?}`, codes `empty`, `unknown_layout`, `missing_field`, `not_a_number`, `negative`, `repeated_ticker` (both rows), `all_zero`, `too_many_rows` (over 500) | S901 session (`require_owner`); `tests/route_walk.py` lists it closed |

Route order: sample mode, size, hash, parse, store; a refusal touches nothing stored. Logs: one line per outcome, counts and error code or type only (AC9).

## Logic and files

| File | Kind | Lines (est.) |
|---|---|---|
| `backend/app/records/imports/format_v1.py` | pure layout constants (T4) | 60 |
| `backend/app/records/imports/csv_parser.py` | pure: bytes to rows or one refusal; stdlib `csv` and `Decimal` | 220 |
| `backend/app/records/imports/positions.py` | store: account, company match, snapshot replace | 160 |
| `backend/app/facts/market/yahoo_symbol.py` | pure symbol rule, shared with S405 | 40 |
| `backend/app/api/holdings.py` | route only | 100 |
| `frontend/src/hud/UploadHoldings.tsx`, `uploadLogic.ts`, `frontend/src/data/words/upload.ts` | owner menu item, file picker, answer line | 120, 60, 40 |

Reuse from Aladdin: the backend reuse manifest (`docs/handbook/04-architecture/backend-reuse-manifest.md`) names `backend/app/services/portfolio_import/csv_parser.py` for `records/imports/csv_parser.py` and `services/portfolio_import/ingestion.py` for `records/imports/positions.py`. Aladdin itself was not readable from this session, so the builder checks each path, then ports it with a provenance line, or rewrites where it keeps cost or account numbers.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| HUD owner menu (tap 1), "Upload your holdings file" (tap 2) opens the system file picker | DOM only, 44 px targets; hidden when `mode` is `sample` | no draw call, no 3D asset, phone tier unchanged |
| Bundle | about 2 KB of own code | no new library |

## Dependencies

- Must merge first: S901, S401, S501 (on `main`). T4 waits for Faiz's redacted sample.
- New libraries or services: none. yfinance 1.7.0 already pinned; stdlib `csv`, `hashlib`.
- Settings or env vars: none new (`SAMPLE_MODE` exists).

## Test plan

Fixtures are made up: PIP, DEMO-1, DEMO-2 (D-009), written as bytes in the T4 layout.

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S404-AC1 | API, Vitest | `test_s404_ac1_upload_becomes_towers`; "S404-AC1: the answer says 3 holdings read" | three-row file, "12,5" |
| S404-AC2 | API | `test_s404_ac2_quantity_only_file_never_kept` (column list, caplog, temp dir listed before and after) | AC1 file |
| S404-AC3 | API, unit | `test_s404_ac3_bad_file_stores_nothing[case]` (eight cases); `test_s404_ac3_refusal_names_row_never_value` | eight made-up files |
| S404-AC4 | API | `test_s404_ac4_same_file_twice`; `test_s404_ac4_a_b_a_three_snapshots` | files A, B |
| S404-AC5 | API | `test_s404_ac5_zero_row_skipped` | PIP 40, DEMO-1 0 |
| S404-AC6 | API | `test_s404_ac6_reupload_replaces_snapshot` | two files |
| S404-AC7 | API | `test_s404_ac7_first_upload_all_asleep` | no price rows |
| S404-AC8 | API | `test_s404_ac8_closed_signed_out`; `test_s404_ac8_off_in_sample_mode`; route walk | none |
| S404-AC9 | unit | `test_s404_ac9_logs_hold_no_holdings` (every outcome) | all files above |
| S404-AC10 | manual | Faiz uploads on the live app; `evidence.md` line | never committed |
| S404-AC11 | unit | `test_s404_ac11_row_to_company`; `test_s404_ac11_symbol_rule` (Oslo, US, unknown) | made-up rows |
| S404-AC12 | API | `test_s404_ac12_one_broker_account_cash_or_unknown` | with and without cash line |
| S404-AC13 | e2e | "S404-AC13: upload is two taps from the yard" (Playwright; CI only) | mocked API |

## Build order (for `/tasks`)

T1 symbol rule, migration 0004, data map. T2 store (AC6, AC11, AC12). T3 HUD item (AC13). T4 layout and parser, after the sample (AC3). T5 route (AC1 to AC9). T6 AC10, Faiz looks.

## Reviewers this plan needs

`constitution-auditor`; `economy-checker` (decimal rule, symbol rule); `player-checker` for T3; `spec-checker`.

## Rollback

Revert the task PRs newest first; `alembic downgrade` to 0003 drops the two columns. Snapshots written meanwhile stay valid S401 rows.

## Risks and open questions

- The sample may be late: T4 blocks AC1 to AC9 at the API level. T1 to T3 do not wait.
- Matching by ticker alone can join two listings of one ticker; the sample's exchange field decides whether T4 adds it to the match.
- The temp-dir check sees the system temp folder only; decision 1 removes the known writer.
- Not done here: prices and FX (S405), showing cash, splits, more accounts, deleting uploads.
