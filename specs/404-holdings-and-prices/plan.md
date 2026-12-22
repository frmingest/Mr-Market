# S404 plan: My holdings as towers

| | |
|---|---|
| Spec | `specs/404-holdings-and-prices/specification.md`, rev 2 |
| Spec issue | #302 |

## In plain words

One button in the yard: "Upload your holdings file". The server reads the file in memory, keeps company and quantity per row, and drops the file. Only a fingerprint is kept, so the same file twice is spotted.

Two choices for you. The file layout lives in one small file, written from your redacted sample; until it arrives, only the reading part waits. A new upload replaces the old one, which keeps only its date and fingerprint; uploading the old file again brings it back.

Biggest risk: your broker changes its layout. Then the upload is refused with a plain line, and nothing is stored. Undo: revert the task PRs and run the migration down.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | The file is the raw request body (`application/octet-stream`), read in memory, 1 MB cap | Multipart (`python-multipart` is pinned) | Starlette spools multipart files to disk; AC2 says nowhere on disk. A cross-site form cannot send this type without a preflight; no CORS origin is allowed | 9 |
| 2 | Delimiter, encoding (BOM too), headers, column map and cash-line rule live in `backend/app/records/imports/format_v1.py`, written from Faiz's sample in T4, then frozen (Faiz's click) | Guess per file | It decides stored quantities (rule 3); anything else is "another broker's layout" (AC3); a new layout is `format_v2.py` | 1, 3, 8 |
| 3 | Numbers (AC15), pure `read_quantity` in `csv_parser.py`: spaces U+0020 or U+00A0 split the whole part into groups of three after a first group of 1 to 3 digits; at most one comma, the decimal mark; else digits. Any dot: `dot_in_number`, its row; anything else: `not_a_number`. `Decimal` from text, never float | Accept dots | "1.250" means different things in Norway and the US; refusing cannot misread. Another format in the sample revises the spec first (log 5) | 1, 2 |
| 4 | Names (AC14), pure `clean_name` in `records/imports/company_name.py`: drop Unicode categories Cc and Cf (controls, bidi and zero-width marks), fold whitespace, trim, cut to 80 code points; empty: `missing_field`. Stored as data; nothing acts on it, no LLM reads it | Escape HTML on store | Escaping corrupts the fact. The frontend draws names only as React text (`KnockPlate`, `TowerCard`, `CartSlate`); `frontend/src` has no `dangerouslySetInnerHTML` (checked) and a test keeps it so | 2, 5 |
| 5 | Symbol rule, pure `backend/app/facts/market/yahoo_symbol.py`: Oslo gives ticker plus ".OL", US the ticker, else `None` (NULL, unknown). Stored in `companies.price_symbol`; S405 reads it and builds FX symbols here | Each side derives its own | One rule, one home (ET-2) | 2, 8 |
| 6 | Instrument type: the file's value when `format_v1.py` maps it, else NULL, never "stock" | Default "stock" | AC11; NULL is not a fund, so the wall rule wants a statement | 2 |
| 7 | A new upload is a new snapshot; one transaction deletes the previous snapshot's positions, keeping its date and hash. When a snapshot exists the route needs `confirm=true`, else 409 and nothing stored; the screen asks once | Keep all positions; no confirm | AC6, log 6, rule 8; a first upload needs no confirm | 9 |
| 8 | A row matches a company by ISIN when both have one, else upper-case ticker; else inserted | Always insert | Prices are per company (AC6) | 2 |
| 9 | One account "Broker", made on the first upload. Cash and currency from the cash line; none or unreadable: both NULL | Default NOK, or 0 | AC12, rule 2 | 2 |
| 10 | The API answers codes and counts; plain lines live in `frontend/src/data/words/upload.ts` | Backend sentences | Words lint judges `data/words/`; no cell value reaches a line | 6, 13 |

Decision 2 matters beyond this spec (every later import format): the main session adds a `specs/decisions.md` row.

## Data

Migration `backend/alembic/versions/0004_holdings_import.py` (revises 0003), up/down/up in CI. All rows are real data (what Faiz owns), kept until he deletes them; no file, cost, value, account number, date or note.

| Table / field | Change | Migration |
|---|---|---|
| `companies.isin` `String(12)`, `companies.price_symbol` `String(30)` | new, nullable; NULL symbol is unknown | 0004 |
| `companies.instrument_type`, `accounts.currency` | become nullable: NULL is unknown | 0004 (down refuses while a NULL exists) |
| `accounts`, `position_snapshots`, `positions` | one "Broker" row; an old snapshot keeps `taken_at` and `file_hash` only | none |

`docs/compliance/data-map.md` changes in T1.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `POST /api/holdings/file` | raw bytes, `application/octet-stream`, at most 1,048,576; query `confirm=true` when a snapshot exists (read stops at cap plus one) | 200 `{"outcome": "stored", "holdings_read", "zero_skipped", "taken_at"}`; 200 `{"outcome": "same_file", "last_upload"}` (SHA-256 of raw bytes equals the newest snapshot's) | 401 (S901); 409 `sample_mode`, `confirm_needed`; 413 `too_big`; 415; 422 `{"error", "rows", "field"?}`: `empty`, `unknown_layout`, `missing_field`, `not_a_number`, `dot_in_number`, `negative`, `repeated_ticker` (both rows), `all_zero`, `too_many_rows` | `require_owner`; route walk lists it closed |

Order: sample mode, size, hash, parse, confirm, store (a bad file is refused before any replace question); a refusal touches nothing. One log line per outcome: counts and error code only (AC9).

## Logic and files

| File | Kind | Lines |
|---|---|---|
| `backend/app/records/imports/format_v1.py` | pure layout constants (T4) | 60 |
| `backend/app/records/imports/csv_parser.py` | pure: bytes to rows or one refusal | 220 |
| `backend/app/records/imports/company_name.py` | pure `clean_name` | 30 |
| `backend/app/records/imports/positions.py` | store: account, match, snapshot replace | 160 |
| `backend/app/facts/market/yahoo_symbol.py` | pure symbol rule | 40 |
| `backend/app/api/holdings.py` | route | 100 |
| `frontend/src/hud/UploadHoldings.tsx`, `uploadLogic.ts`, `frontend/src/data/words/upload.ts` | menu item, picker, answer line | 220 |

Reuse: the backend reuse manifest (`docs/handbook/04-architecture/backend-reuse-manifest.md`) names Aladdin's `backend/app/services/portfolio_import/csv_parser.py` and `services/portfolio_import/ingestion.py` for `csv_parser.py` and `positions.py`. Aladdin was not readable here: the builder checks each path, then ports with a provenance line, or rewrites where it keeps cost or account numbers.

## Frontend and 3D

HUD owner menu (tap 1), "Upload your holdings file" (tap 2) opens the system file picker: DOM only, 44 px targets, hidden when signed out or in sample mode. No draw call or 3D asset; phone tier unchanged. About 2 KB of own code, no library.

## Dependencies

- Must merge first: S901, S401, S501 (on `main`). T4 waits for Faiz's redacted sample.
- New libraries or services: none. Stdlib `csv`, `hashlib`, `unicodedata`.
- Settings: none new (`SAMPLE_MODE` exists).

## Test plan

Fixtures are made up: PIP, DEMO-1, DEMO-2 (D-009), bytes in the T4 layout.

| AC | Level | Test name |
|---|---|---|
| S404-AC1 | API, Vitest | `test_s404_ac1_upload_becomes_towers`; "S404-AC1: the answer says 3 holdings read" |
| S404-AC2 | API | `test_s404_ac2_quantity_only_file_never_kept` (columns, caplog, temp dir) |
| S404-AC3 | API, unit | `test_s404_ac3_bad_file_stores_nothing[case]` (eight); `test_s404_ac3_refusal_names_row_never_value` |
| S404-AC4 | API | `test_s404_ac4_same_file_twice`; `test_s404_ac4_a_b_a_three_snapshots` |
| S404-AC5 | API | `test_s404_ac5_zero_row_skipped` |
| S404-AC6 | unit, API | `test_s404_ac6_reupload_replaces_snapshot`; `test_s404_ac6_old_file_again_restores`; `test_s404_ac6_replace_without_confirm_stores_nothing` |
| S404-AC8 | API | `test_s404_ac8_closed_signed_out`; `test_s404_ac8_off_in_sample_mode`; route walk |
| S404-AC9 | unit | `test_s404_ac9_logs_hold_no_holdings` (every outcome) |
| S404-AC11 | unit | `test_s404_ac11_row_to_company`; `test_s404_ac11_symbol_rule`; `test_s404_ac11_unknown_instrument_type_stays_null` (absent, unmapped) |
| S404-AC12 | unit, API | `test_s404_ac12_cash_line_kept`; `test_s404_ac12_no_cash_line_cash_and_currency_null` |
| S404-AC13 | e2e | "S404-AC13: upload is two taps from the yard" (Playwright, CI only) |
| S404-AC14 | unit, Vitest, e2e | `test_s404_ac14_name_cut_and_cleaned` (120 characters, controls, bidi mark, `<b>`, "Ignore earlier rules" kept as text); "S404-AC14: markup in a name renders as text"; "S404-AC14: no dangerouslySetInnerHTML in src"; "S404-AC14: a hostile name shows literally" (Playwright) |
| S404-AC15 | unit | `test_s404_ac15_number_format` ("12,5", "1 250,5" with space and no-break space, "1250"); `test_s404_ac15_dot_refuses_naming_row` ("1.250", "1,250.5"); `test_s404_ac15_bad_grouping_refused` ("12 5", "1,2,3") |
| S404-AC16 | API | `test_s404_ac16_first_upload_unknown_stays_unknown` |
| S404-AC17 | manual | Faiz uploads on the live app; `evidence.md` line; file never committed |

## Reviewers this plan needs

`constitution-auditor`; `economy-checker` (number and symbol rules); `player-checker` for T3; `spec-checker`.

## Rollback

Revert the task PRs newest first; `alembic downgrade` to 0003 (refused while NULLs exist). Snapshots written meanwhile stay valid S401 rows.

## Risks and open questions

- A late sample blocks T4, so T5, S405-T3 and AC1 to AC9 and AC15 wait; T1 to T3 do not.
- Ticker-only matching can join two listings; the sample's exchange field decides whether T4 adds it.
- An 80-code-point cut can split a combining mark; still plain text.
- The temp-dir check sees the system temp folder only; decision 1 removes the known writer.
- Not done here: prices and FX (S405), showing cash, splits, more accounts, deleting uploads.
