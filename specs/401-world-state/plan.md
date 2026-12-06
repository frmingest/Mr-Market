# S401 plan: One world state

| | |
|---|---|
| Spec | `specs/401-world-state/specification.md`, rev 1 |
| Spec issue | #14 |

## In plain words

One server address answers with the whole world, built by tested code from stored facts; one tower per company. Wall and size reuse Aladdin's tested rules as v1, compared as exact fractions, never rounded.

Sample mode is one server setting, off by default, as you agreed. Browser types come from a build tool that never ships. You click three times: freezing the rule files, and two CI edits.

Biggest risk: S901, S501 and S402 have no plan yet. Until S501 lands, moods show Masked with the reason, and prices older than 5 days count as unpriced.

Undo: revert the task PRs; one migration down removes the new, empty tables.

## Decisions

| # | Decision | Options weighed | Why | Rule |
|---|---|---|---|---|
| 1 | Edges in `backend/app/engine/tables/world_rules_v1.py` as exact `Decimal`s: size 0.15/0.07/0.03, bank 0.10/0.07/0.05, debt 1/2.5/4, cover 3 | `GameMapping`; a `rules/` package | `*_v1.py` tables live there | 3, 8 |
| 2 | Cross-multiply (`value >= edge * total`) in a `Decimal` context trapping `Inexact`; no float; `size_class` refuses a share above 1 | Divide then compare; Aladdin's percent input | No rounding moves a tower | 1 |
| 3 | Frozen as one rule version: `backend/app/engine/world_rules/wall_v1.py`, `size_v1.py` and `world_rules_v1.py`, three lines in `.claude/frozen-versions.sha256` (T1). A change is new `wall_v2.py`, `size_v2.py`, `world_rules_v2.py`; `rules_version.world_rules` is the table's file stem | Freeze the table only; a typed string | Reason lines shape what Faiz sees | 3 |
| 4 | Build judges against `inputs.judged_on` (today, or S402's as-of); ETag `"w1-"` + 32 hex SHA-256 of the sorted-key body; `Cache-Control: private, no-cache`, `Vary: Cookie` | Clock in the build; hash inputs | Same inputs, same body | 1, 2 |
| 5 | Currency as the spec says: two price currencies make every size unknown; a price off its statement currency leaves that position, so its company, unpriced; mixed statement figures leave the wall unsurveyed | An FX table | No FX rule yet | 2 |
| 6 | `openapi-typescript` (dev only, sends nothing) writes `frontend/src/api/types.gen.ts` from committed `contract/openapi.json`; T5 adds its `docs/compliance/third-party-register.md` row after the Compliance and Security Officer checks the licence | Hand-written types | No runtime bytes | 7 |
| 7 | S401 owns the `get_world_source` seam, real source only; S402 adds `SAMPLE_MODE` (default off) | Session toggle | Faiz, S402 clarification 1 | 9 |
| 8 | Until S501, T2's `backend/app/world/price_age_stub.py` fixes `PRICE_AGE_LIMIT_DAYS = 5` (S501-AC4); T7 replaces it with S501's limit | No limit until S501 | A stale price is never counted as priced | 2 |

Proposed `specs/decisions.md` rows: 2, 4, 5, 6.

## Data

No rows written outside tests. One migration, chained to the head at build time; up, down, up in CI only. Money is `Numeric`. `docs/compliance/data-map.md` changes in T3.

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `companies` (name, ticker, exchange, sector, instrument type, currency), `accounts`, `position_snapshots` (account, taken at, file hash), `positions` (snapshot, company, quantity), `price_points` and `financial_facts` (value, currency, source), `worth_ranges` (low, middle, high, currency, as-of, source, rule version) | new | yes once loaded; prices and filings public; ranges derived | above |

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/world` | cookie; optional `If-None-Match` | 200 `WorldStateV1` + `ETag`; 304, no body, on a matching tag | 401, no body, before any build; never 304 | S901's session dependency |

`WorldStateV1` (`extra="forbid"`): `rules_version` (`world_rules`, `mood`), `as_of` (newest fact, or null), `mode`, `places` (D-001's four, open or later with reason), `towers`, `note`. One tower per company: `id` (company), `name`, `size`, `wall`, `mood`, `worth_range`, `price`. Each fact has `source` and `as_of`, or null values and a `reason`; a validator refuses anything else; a derived fact's as-of is its oldest input. Amounts are decimal strings.

## Logic and files

Files stay under 400 lines. Aladdin at `7ced1af`; sources checked with `ls`.

| File | What | Source |
|---|---|---|
| `backend/app/engine/tables/world_rules_v1.py` | edges; provenance line | Aladdin `backend/app/domain/game_mapping/v1.py` |
| `backend/app/engine/world_rules/wall_v1.py` | ladders, cover drop, currency check, reason lines: two decimals, or three or more until the shown figure leaves an edge it is not on | `reuse-parts/backend/app/engine/world_rules/rules.py`; comparisons and lines rewritten |
| `backend/app/engine/world_rules/size_v1.py` | sums positions per company, then the spec's five steps in order; `size_class` plus reason; note counts unpriced companies, naming stale | rewrite |
| `backend/app/world/` (inputs, build, places_v1, etag, gather, sources, price_age_stub), `api/world.py`, `models/world_facts.py` (`WORLD_TABLES`), migration | S402's file reader, pure build, ETag, `RealSource`, `get_world_source`, route, models | rewrite |
| `backend/app/schemas/world_v1.py` | replaces this repo's 665-line file (unused game schema) | rewrite |
| `backend/app/main.py` | router; `TimingMiddleware` sets headers only; S901 may create it | `backend/app/timing.py` |
| `backend/scripts/export_openapi.py`, `gen:types` | write or check contract and types | rewrite; tool |
| `frontend/eslint.config.js` | `src/world/**`, `src/plain/**`, minus the practice yard: bar `<`, `<=`, `>`, `>=`, `Number()`, `parseFloat` on `amount`, `low`, `middle`, `high`; bar imports matching `(^|/)contract/rules[^/]*$` or `world_rules` | rewrite |
| `backend/scripts/time_world.py` | stdlib GETs; cookie from `WORLD_COOKIE`, never printed; prints count, p50, p95 | rewrite |
| `.github/workflows/ci.yml` | `export_openapi --check`; `gen:types`, `git diff --exit-code`; a reporting timing step | edit |
| `docs/architecture.md` | sections 3, 4, 5, 13; section 7: sample town only when `SAMPLE_MODE` is on | edit |

Not taken: `margins_v1.py`.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `types.gen.ts`, lint | types only | 0 draw calls, 0 runtime bytes, phone tier unchanged |
| `/api/world` | 30 towers | about 6 kB gzip, 6 queries: estimated until T4 measures (limits 150 kB, 15) |

## Dependencies

- S901's session dependency (not stubbed) before T4; S402-T1 (input file) before T2 and T4.
- S402's plan must adopt the names `SAMPLE_MODE` and `get_world_source`.
- S501's mood and price-age limit. Until then the mood stub returns Masked, "Mr Market's mood rule is not built yet", `rules_version.mood` null, and Decision 8's 5-day limit holds; AC3's Asleep cases stay half-proved until T7.
- New library: `openapi-typescript` (dev). Settings: none (`WORLD_COOKIE` is local).

## Test plan

API tests: in-memory SQLite, `get_db` overrides, sockets blocked. The AC5 watcher hooks `before_cursor_execute` and fails only on an `INSERT`, `UPDATE` or `DELETE` naming a `WORLD_TABLES` table.

| AC | Level | Test name (file) |
|---|---|---|
| S401-AC1 | API | `test_s401_ac1_one_answer_holds_every_key` (`backend/tests/integration/test_world_api.py`) |
| S401-AC2 | API, Vitest | `test_s401_ac2_response_matches_schema`, `..._openapi_is_current`; "S401-AC2: types.gen.ts matches the contract" |
| S401-AC3 | unit | `test_s401_ac3_fog_case` x5 (`backend/tests/unit/test_world_build.py`); `..._six_day_price_unpriced`; Asleep ones from T7 |
| S401-AC4 | unit, lint | `test_s401_ac4_same_inputs_same_body_and_etag`; "S401-AC4: lint refuses an amount comparison", "... a rules import", "... allows src/api/types.gen.ts", "... skips the practice yard" (`frontend/src/lint/worldLint.test.ts`) |
| S401-AC5 | API | `test_s401_ac5_no_outside_call_no_world_write_within_budget`, `..._session_write_passes`, `..._world_write_fails`, `..._imports_no_provider` |
| S401-AC6 | API | `test_s401_ac6_same_etag_gives_304_no_body`, `..._changed_fact_new_etag`, `..._changed_rule_version_new_etag` |
| S401-AC7 | unit | `test_s401_ac7_every_fact_sourced_or_unknown_with_reason`, `..._missing_never_zero` |
| S401-AC8 | unit | `test_s401_ac8_empty_town_has_note` |
| S401-AC9 | API | `test_s401_ac9_signed_out_gets_401_never_304` (tag or none); `..._fake_source_also_401` (via `get_world_source`; S402 re-proves with `SAMPLE_MODE`); `..._world_not_on_open_list` |
| S401-AC10 | manual | `time_world.py`, 100+ requests; p95 in `evidence.md`, no cookie or amounts |
| S401-AC11 | unit (`test_wall_rule.py`) | `..._debt_edges`: 1x, 2.5x, 4x and just past, 2.51x, below zero, zero ("cash covers all debt"), EBITDA zero and negative; `..._cover`: 2.9x and 2.996x drop, 3x not, negative drops, never below rotted, basalt never; not stored, no interest keep the tier; `..._bank`: 10/7/5% and just under, assets zero, negative equity; `..._no_sector`; `..._two_currencies`; `..._each_missing_input`; `..._reason_strings`: "net debt is 1.8x EBITDA (brick: up to 2.5x)", "1.004x" (brick), "0.996x" (granite), cover "2.996x", "9.996%" (brick), "6.996%" (timber), "1.04x"; `..._fraction_oracle` (`Fraction`, about 300 cases) |
| S401-AC12 | unit (`test_size_rule.py`) | `..._edges`: 0.15 great, 0.149 and 0.07 medium, 0.03 small, 0.029 tiny; `..._percent_unit_rejected`; `..._unpriced_and_stale_noted` (never tiny); `..._one_tower_per_company`; `..._two_position_company_summed`; `..._one_of_two_positions_unpriced` (company unknown); `..._zero_price_quantity_total`; `..._three_usd_one_eur` (all unknown, "exchange rates come later"); `..._two_of_four_sized`; `..._two_of_five_too_few`; `..._price_not_statement_currency`; `..._fraction_oracle` (thirds); `..._no_float` (AST scan of both rule files) |

## Tasks (for `tasks.md`)

T1 rules, three freeze lines (Faiz clicks; AC11, AC12; 4 h). T2 schema, reader, build, ETag, mood and age stubs (AC3 half, AC4, AC7, AC8; needs T1, S402-T1; 4 h). T3 tables, migration, gather (3 h). T4 route, seam, watcher (AC1, AC5, AC6, AC9; needs S901; 3 h). T5 contract, types, `ci.yml`, register row (Faiz clicks; AC2; 3 h). T6 lint (AC4; 2 h). T7 S501's mood and limit (AC3; 2 h). T8 timing, `ci.yml` (Faiz clicks; AC10; 1.5 h).

## Reviewers this plan needs

`constitution-auditor`; `economy-checker` (rules, build); `player-checker` (`frontend/`).

## Rollback

Revert task PRs newest first; `alembic downgrade -1` drops the seven empty tables. Freeze lines stay; a rule change is new v2 files.

## Risks and open questions

- The practice yard folder is unnamed until S305; T6's ignore follows it.
- The lint sees named fields only.
- `reuse-parts/backend/app/engine/tables/game_mapping_v1.py` is Aladdin's `v2.py`; T1 reads `v1.py`.
