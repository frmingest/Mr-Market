# S401 plan: One world state

| | |
|---|---|
| Spec | `specs/401-world-state/specification.md`, rev 1 |
| Spec issue | #14 |

## In plain words

One server address answers with the whole world, built by tested code from stored facts. Wall and size reuse Aladdin's tested rules, compared as exact fractions. Each company gets one tower, however many accounts hold it. A reason line never shows a number on an edge it is not on. A repeat visit with nothing changed gets a tiny reply.

Sample mode is one server setting, off by default, as you agreed. You click three times: freezing the rule files, and two CI edits.

Biggest risk: S901, S501 and S402 have no plan yet. Until S501 lands, every mood shows Masked, with the reason.

Undo: revert the task PRs; one migration down removes the empty tables.

## Decisions

| # | Decision | Options weighed | Why | Rule |
|---|---|---|---|---|
| 1 | Edges in `backend/app/engine/tables/world_rules_v1.py` as exact `Decimal`s: size 0.15/0.07/0.03, bank 0.10/0.07/0.05, debt 1/2.5/4, cover 3; price age 5 days (S501-AC4), read by T7's mood too | `GameMapping`; a `rules/` package | `*_v1.py` tables live there | 3, 8 |
| 2 | Cross-multiply (`value * 1 >= edge * total`) in a `Decimal` context trapping `Inexact`; no float; `size_class` refuses a share above 1 | Divide, then compare; percent input | No rounding crosses an edge; a percent makes 0.15 tiny | 1 |
| 3 | `wall_v1.py`, `size_v1.py` and the table are one rule version: three lines in `.claude/frozen-versions.sha256` (T1); a change is new `_v2` files; `rules_version.world_rules` is the table's stem | Freeze the table only; a typed string | Reason lines shape what Faiz sees | 3 |
| 4 | Build judges on `inputs.judged_on` (today, or S402's as-of); ETag `"w1-"` + 32 hex SHA-256 of the sorted-key body; `Cache-Control: private, no-cache`, `Vary: Cookie` | Clock in build; hash inputs | Same inputs, same body | 1, 2 |
| 5 | Size runs the spec's five steps in its order: the two-currency check comes before the statement-currency filter; the half floor counts companies, and exactly half is sized. Statement figures in two currencies leave the wall unsurveyed | An FX table; filter first | No FX rule yet; one order, one answer | 2 |
| 6 | `openapi-typescript` (dev only, sends nothing; licence checked before T5's PR) writes `frontend/src/api/types.gen.ts` from committed `contract/openapi.json` | Hand-written types | No runtime bytes | 7 |
| 7 | S401 owns the `get_world_source` seam, real source only; S402 adds `SAMPLE_MODE` (default off) | Session toggle | Faiz, S402 clarification 1 | 9 |
| 8 | One tower per company: `gather` groups positions by company and sums priced values; tower `id` is the company's | Tower per position | Size is per company (D-021); no twin towers | 1 |
| 9 | Reason lines: one decimal, half up; if that equals an edge the value is not on, add decimals until it differs (1.04x, 0.996x) | Two decimals; "just over" | Two decimals show 0.996x as 1.00x | 1, 2 |

Proposed `specs/decisions.md` rows: 2, 4, 5, 6, 8, 9.

## Data

No rows written outside tests. One migration, chained to the head at build time (`0000_baseline` or S901's); up, down, up in CI only. Money is `Numeric`. `docs/compliance/data-map.md` changes in T3.

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `companies` (name, ticker, exchange, sector, instrument type, currency), `accounts`, `position_snapshots` (account, taken at, file hash), `positions` (snapshot, company, quantity), `price_points`, `financial_facts` (value, currency, source), `worth_ranges` (low, middle, high, currency, as-of, source, rule version) | new | once loaded; prices, filings public | above |

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/world` | cookie; optional `If-None-Match` | 200 `WorldStateV1` + `ETag`; 304, no body, on a matching tag | 401, no body, before any build; never 304 | S901's session dependency |

`WorldStateV1` (`extra="forbid"`): `rules_version` (`world_rules`, `mood`), `as_of`, `mode`, `places` (D-001's four), `towers`, `note`. Tower: `id` (company), `name`, `size`, `wall`, `mood`, `worth_range`, `price`. Each fact has `source` and `as_of`, or nulls and a `reason`; a validator refuses anything else. A derived fact's as-of is its oldest input. Amounts are decimal strings.

## Logic and files

Files stay under 400 lines. Aladdin at `7ced1af`; paths checked with `ls`.

| File | What | Source |
|---|---|---|
| `backend/app/engine/tables/world_rules_v1.py` | edges; provenance line | Aladdin `backend/app/domain/game_mapping/v1.py` |
| `backend/app/engine/world_rules/wall_v1.py` | ladders, cover drop, currency check, reason lines (decision 9) | `reuse-parts/backend/app/engine/world_rules/rules.py`, comparisons rewritten |
| `backend/app/engine/world_rules/size_v1.py` | the five steps (decision 5), shares, `size_class`, reason | rewrite |
| `backend/app/world/` (inputs, build, places_v1, etag, gather, sources), `api/world.py`, `models/world_facts.py` (`WORLD_TABLES`), migration | S402's file reader, pure build, ETag, `RealSource`, `get_world_source`, route, models | rewrite |
| `backend/app/schemas/world_v1.py` | replaces the 665-line Aladdin game schema there, imported by nothing | rewrite |
| `backend/app/main.py` | router; `TimingMiddleware` sets headers only | `backend/app/timing.py` |
| `backend/scripts/export_openapi.py`, `gen:types` | write or check contract, types | rewrite; tool |
| `frontend/eslint.config.js` | `src/world/**`, `src/plain/**`, not the practice yard: bar comparisons, `Number()`, `parseFloat` on `amount`, `low`, `middle`, `high`; bar imports matching `(^|/)contract/rules[^/]*$` or `world_rules` | rewrite |
| `backend/scripts/time_world.py` | stdlib GETs; cookie from `WORLD_COOKIE`, never printed; prints count, p50, p95 | rewrite |
| `docs/compliance/third-party-register.md` | T5: `openapi-typescript` row, same PR as the dependency | edit |
| `.github/workflows/ci.yml` | `export_openapi --check`; `gen:types`, `git diff --exit-code`; timing step that only reports | edit |
| `docs/architecture.md` | sections 3, 4, 5, 13; section 7: sample town only under `SAMPLE_MODE` | edit |

Not taken: `margins_v1.py`.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `types.gen.ts`, lint | types only | none |
| `/api/world` | 30 towers | about 6 kB gzip, 6 queries, estimated until T4 (limits 150 kB, 15); p95 300 ms target (AC10) |

## Dependencies

- S901's session (not stubbed) before T4; S402-T1 (input file) before T2 and T4.
- S501's mood. Until T7 a stub returns Masked, "Mr Market's mood rule is not built yet", `rules_version.mood` null; AC3's Asleep cases wait for T7.
- New library: `openapi-typescript` (dev). Settings: none.

## Test plan

API tests: in-memory SQLite, `get_db` overrides (Aladdin `backend/tests/integration/conftest.py`), sockets blocked. The AC5 watcher hooks `before_cursor_execute` and fails on a write to a `WORLD_TABLES` name; S901's session table is not one.

| AC | Level | Test name (file) |
|---|---|---|
| S401-AC1 | API | `test_s401_ac1_one_answer_holds_every_key`, `..._one_tower_per_company` (`backend/tests/integration/test_world_api.py`) |
| S401-AC2 | API, Vitest | `test_s401_ac2_response_matches_schema`, `..._openapi_is_current`; "S401-AC2: types.gen.ts is current" |
| S401-AC3 | unit | `test_s401_ac3_fog_case` x5 (`backend/tests/unit/test_world_build.py`); Asleep from T7 |
| S401-AC4 | unit, lint | `test_s401_ac4_same_inputs_same_body_and_etag`; "S401-AC4: lint refuses an amount comparison", "... a rules import", "... allows types.gen.ts", "... skips the practice yard" (`worldLint.test.ts`) |
| S401-AC5 | API | `test_s401_ac5_no_outside_call_no_world_write_within_budget`, `..._session_write_passes`, `..._world_write_fails`, `..._no_provider` |
| S401-AC6 | API | `test_s401_ac6_same_etag_gives_304_no_body`, `..._changed_fact_new_etag`, `..._changed_rule_version_new_etag` |
| S401-AC7 | unit | `test_s401_ac7_every_fact_sourced_or_unknown_with_reason`, `..._missing_never_zero` |
| S401-AC8 | unit | `test_s401_ac8_empty_town_has_note` |
| S401-AC9 | API | `test_s401_ac9_signed_out_gets_401_never_304` (tag or none); `..._fake_source_also_401` (via `get_world_source`); `..._world_not_on_open_list` |
| S401-AC10 | manual | `time_world.py`, 100+ requests; p95 in `evidence.md`, no cookie |
| S401-AC11 | unit (`test_wall_rule.py`) | `..._debt_edges` (1x, 2.5x, 4x, just past, 2.51x, below zero, zero, EBITDA zero and negative); `..._cover` (2.9x drops, 3x not, negative drops, floor rotted, basalt never; not stored, no interest keep the tier); `..._bank` (10/7/5% and just under, assets zero or negative, negative equity); `..._no_sector`; `..._two_currencies_in_statement`; `..._each_missing_input`; `..._reason_strings` ("net debt is 1.8x EBITDA (brick: up to 2.5x)", 1.04x, 2.54x, 2.96x, 9.99%); `..._near_edge_decimals` (1.004x, 0.996x, 2.996x, 9.996%, 6.996%; exactly 1x shows 1.0x); `..._fraction_oracle` (`Fraction`, about 300 cases) |
| S401-AC12 | unit (`test_size_rule.py`) | `..._edges`: 0.15 great, 0.149 and 0.07 medium, 0.03 small, 0.029 tiny; `..._percent_unit_rejected`; `..._unpriced_and_stale_noted`; `..._two_position_company` (one tower, summed); `..._zero_price_quantity_total`; `..._two_price_currencies`; `..._price_not_statement_currency`; `..._currency_check_before_statement_filter` (three USD and one EUR on a USD statement: all unknown; one USD, one EUR, two unpriced: same); `..._fund_checked_on_price_currency_only`; `..._two_of_four_companies_sized`; `..._two_of_five_too_few`; `..._floor_counts_companies`; `..._stale_past_five_days`; `..._fraction_oracle` (thirds); `..._no_float` (AST scan of `wall_v1.py` and `size_v1.py`) |

## Tasks (for `tasks.md`)

T1 rules, freeze lines (Faiz clicks; AC11, AC12; 4 h). T2 schema, reader, build, ETag, mood stub (AC3 half, AC4, AC7, AC8; needs T1, S402-T1; 4 h). T3 tables, migration, gather (3 h). T4 route, seam, watcher (AC1, AC5, AC6, AC9; needs S901; 3 h). T5 contract, types, register row, `ci.yml` (Faiz clicks; AC2; 3 h). T6 lint (AC4; 2 h). T7 S501's mood, reading decision 1's age limit (AC3; 2 h). T8 timing, `ci.yml` (Faiz clicks; AC10; 1.5 h).

## Reviewers this plan needs

`constitution-auditor`; `economy-checker` (rules, build); `player-checker` (`frontend/`).

## Rollback

Revert task PRs newest first; `alembic downgrade -1` drops the seven empty tables. Freeze lines stay.

## Risks and open questions

- The practice yard folder is unnamed until S305; T6's ignore follows it.
- The lint sees named fields only.
- `reuse-parts/.../game_mapping_v1.py` is Aladdin's `v2.py`; T1 reads `v1.py`.
