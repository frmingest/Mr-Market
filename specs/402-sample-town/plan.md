# S402 plan: The sample town

| | |
|---|---|
| Spec | `specs/402-sample-town/specification.md`, rev 1 |
| Spec issue | #15 |

## In plain words

The sample town is one file of 30 made-up companies: inputs, never answers. The server judges it with the same rules as your real holdings. Sample mode is the server setting login already has, off by default. Production refuses to start with it on.

While it is on, every change request except sign in and sign out is refused, new routes included.

The browser tests' copy of the town is generated from the server's answer. CI fails if the two differ.

You click once, to freeze the town file.

Biggest risk: you cannot walk the town (AC8) until an S301 revision draws it.

Undo: revert the task PRs.

## Decisions

| # | Decision | Options weighed | Why | Rule |
|---|---|---|---|---|
| 1 | `SAMPLE_MODE` is S901's `AuthSettings.sample_mode` (`backend/app/config/auth_settings.py`, default off). `startup_check.py` already refuses it in production. No new setting | A second setting | One switch; S901-AC4 guards it | 9 |
| 2 | `backend/app/world/fixtures/sample_town_v1.json` holds inputs only: companies, quantities, prices, statement lines, worth ranges, the written as-of, a `provenance` field and the "later" reason. No note, no places, no answer. `SampleSource` reads it; S401's build judges it with `judged_on` = the written as-of. Places come from S401's `places_v1`; only the "later" reason is town input | Python literals; a stored answer | Same rules in both modes | 1, 2 |
| 3 | The served note is S401's computed note. The town file has no note. The expected note lives only in the test as `EXPECTED_NOTE_V1`, labelled "expected output; changes when the stale rule changes" | Serve a written note | No served text skips the rules | 2 |
| 4 | Write guard: ASGI `SampleWriteGuard` in `backend/app/world/sample_guard.py`. With sample mode on it refuses every POST, PUT, PATCH and DELETE except S901's exempt list, `/api/auth/login` and `/api/auth/logout`, matched exactly after normalising the path (lower case, doubled slashes collapsed, trailing slash removed). Answer: 403 `{"detail":"This is the sample town: nothing is saved."}`, `no-store`. Order: Starlette runs the last-added middleware outermost, so `main.py` calls `add_middleware(SampleWriteGuard)` before `add_middleware(SessionGate)`. A request passes SecurityHeaders, Timing, SessionGate, then the guard: 401 comes before 403 | Aladdin's per-route call; a list of fact routes | Deny by default | 9 |
| 5 | Statement watcher: S401-T5 builds `backend/tests/statement_watch.py` (writes only). S402-T3, after S401-T5, adds `reads=True`, which fails on any statement naming a `WORLD_TABLES` table as a whole word | A query counter | AC6 says "touches", reads included | 2 |
| 6 | Generated file `fixtures/worlds/sample-town.json` = `{"/world": body}`. `cd backend && python -m scripts.check_fixtures --write` writes it; `--check` compares key by key and names the first difference. `frontend/e2e/support/fixtures.ts` is edited as it is now on `main` (read first): line 103's `MM_WORLD` default `"pips-lemonade"` becomes `"sample-town"`; nothing else changes | Hand copy | One source | 1 |
| 7 | `docs/compliance/made-up-names.txt`: `Name\|TICKER` per line, `#` comments. 30 or more names plus `Pip's Lemonade\|PIP`; tickers `^[A-Z]{2,6}$`. The officer checks tickers against real listings by hand; there is no deny list | A list in code; a deny list | The officer owns it, beside `banned-words.txt` | 9 |
| 8 | The frozen file is `sample_town_v1.json` itself (ET-12), its `provenance` field required by the model. T5 adds the freeze line, after T4 generated the browser file. A later change is `sample_town_v2.json` | Freeze at once; never | The mood cases may need one fix after S501 lands | 3 |
| 9 | One owner of the input models: S402's `sample_town.py`. S401's input reader (S401-T2) imports them | Two model sets | One shape for both modes | 8 |

Proposed `specs/decisions.md` rows: 4 (deny-by-default sample writes), 8.

## Data

No table, field or migration. The town file and the name list are made up, in git. `docs/compliance/data-map.md` section 4 gains one line: "Git: made-up name list and sample town file, no real data".

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/world` | cookie; optional `If-None-Match` | S401's `WorldStateV1`, `mode` `sample` when on | 401 before any build, never 304 | S901 gate |
| Any POST, PUT, PATCH, DELETE except login, logout | | | sample mode: 403, plain message | gate, then guard |

## Logic and files

All files stay under 400 lines, except the JSON town (about 900 lines of data in one file, as ET-12 asks).

| File | What | Source |
|---|---|---|
| `backend/app/world/sample_town.py` | the input models (`extra="forbid"`, amounts as strings, `provenance`); `load_sample_town()`; `SampleSource` | rewrite; idea from Aladdin `backend/app/services/game/demo.py`. |
| `backend/app/world/sample_check.py` | pure: names and tickers on the list, ET-13 shape `[A-Z]{2,6}\.[A-Z]{1,2}`, `COIN` on every amount, no NOK, USD, EUR, kr, $ or €, as-of equals the newest fact date; `diff_keys(a, b)` | rewrite |
| `backend/app/world/sample_guard.py` | pure `normalise(path)`, `refuses_write(method, path, sample_mode)`; the middleware | rewrite; idea from Aladdin `backend/app/services/settings/demo_guard.py` |
| `backend/app/world/sources.py` (S401) | `get_world_source` returns `SampleSource` when `cfg.sample_mode` | edit |
| `backend/app/main.py` | adds the guard before `SessionGate` | edit |
| `backend/scripts/check_fixtures.py` | thin: AC3 checks, then `--write` or `--check` | rewrite |
| `backend/tests/route_walk.py` | `all_routes(app)`, moved from `test_s901_gate.py`, which imports it | move |
| `docs/architecture.md` section 7 | "Production, toggled in the session" becomes "Any non-production server with `SAMPLE_MODE=true`; production refuses to start (S901-AC4)". New paths; criteria: S402 | edit |
| `docs/test-strategy.md` lines 86 to 88 | `pips-lemonade.json` becomes `sample-town.json` | edit |

Aladdin paths checked with `ls` at `7ced1af`.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `fixtures/worlds/sample-town.json`, `fixtures.ts` default | Playwright reads it in Node | 0 draw calls, 0 bundle bytes, phone tier unchanged |
| `/api/world` in sample mode | 30 towers | about 6 kB gzip (S401's estimate); S401-AC5's limits apply |

## Dependencies

- S402-T1 needs nothing. Later tasks need S401-T3 (build), S401-T5 (route, seam, write watcher).
- **S501-AC3** needs a follow-up revision that accepts `COIN`, and **S401-T8** must bring S501's moods. Until both land, every sample tower is Masked.
- **S301** needs a follow-up revision: a criterion that draws S401's towers and shows Practice when mode is `sample`.
- New libraries: none. Settings: none new.

## Test plan

API tests reuse S901's `TestClient`, SQLite, `make_settings(sample_mode=True)` and `make_session` from `backend/tests/auth_helpers.py`.

| AC | Level | Test name (file) |
|---|---|---|
| S402-AC1 | API | `test_s402_ac1_sample_answer_shape_mode_asof_places`, `..._note_is_computed` (equals `EXPECTED_NOTE_V1`) (`backend/tests/integration/test_sample_world_api.py`) |
| S402-AC2 | API, unit | `test_s402_ac2_unset_is_real_in_test_dev_production`; `..._no_route_turns_it_on`; `..._production_with_sample_refuses_to_start`; `..._only_settings_set_sample_mode` (AST scan of `backend/app`) |
| S402-AC3 | unit | `test_s402_ac3_names_and_tickers_on_list`, `..._list_has_30_plus_pip`, `..._no_exchange_ticker_shape`, `..._every_amount_coin_no_real_currency`, `..._asof_is_newest_fact`, each with a broken copy that fails (`backend/tests/unit/test_sample_town.py`) |
| S402-AC4 | unit | `test_s402_ac4_thirty_towers_pip_half_priced`, `..._every_wall_bank_cover_drop`, `..._every_size_class`, `..._each_fog_case`, `..._place_later_with_reason`, `..._six_moods` (asserts at least one tower per non-Masked mood, so an all-Masked town fails; after S401-T8), `..._stale_from_asof_not_clock` (`test_sample_town.py`) |
| S402-AC5 | unit, CI | `test_s402_ac5_generated_file_equals_server_answer`, `..._one_changed_field_fails`, `..._diff_names_the_key` (`backend/tests/unit/test_check_fixtures.py`); CI step `python -m scripts.check_fixtures --check`; S601-T7 removes its skip |
| S402-AC6 | API | `test_s402_ac6_sample_build_touches_no_world_table`; `..._watcher_catches_real_mode_select` (`test_sample_world_api.py`) |
| S402-AC7 | API | `test_s402_ac7_fact_writes_401_then_403`: the route walk plus a planted `/api/holdings` per method; signed out 401, signed in 403; no row changed. `..._login_logout_exempt`; `..._login_subpath_refused` (`/api/auth/login/x`); `..._double_slash_refused` (`//api/holdings`); `..._trailing_slash_and_case_refused`; `..._refuses_write_table` (unit, `backend/tests/unit/test_sample_guard.py`) |
| S402-AC8 | manual | Faiz at look-and-judge, after the S301 revision is built; `evidence.md` line |
| S402-AC9 | API | `test_s402_ac9_signed_out_no_town_never_304`: none, ended, made-up cookie, each with and without the real ETag: 401, no ETag header, no tower text |

## Tasks (for `tasks.md`)

T1 name list, town file, input models, data-map line, section 7 fix (AC3; 3 h). T2 sample source, seam, AC4 without moods (AC1, AC2; 3 h; after S401-T5). T3 guard, route-walk helper, `reads=True` watcher (AC6, AC7, AC9; 3 h; after S401-T5). T4 `check_fixtures`, generated file, `fixtures.ts` default (AC5; 2 h; after T2). T5 moods, freeze line (AC4; 1.5 h; after S401-T8, S501-AC3 revision, T4).

## Reviewers this plan needs

`constitution-auditor`; `economy-checker` (town numbers, AC4 cases); `player-checker` (`frontend/e2e/support/fixtures.ts`). The Compliance and Security Officer checks `made-up-names.txt` by hand against real brands and listings.

## Rollback

Revert task PRs, newest first. No migration.

## Risks and open questions

- **AC8 waits for S301.** An S301 criterion (follow-up revision) draws S401's towers and shows Practice when mode is `sample`. AC8 cannot be judged until it is built.
- **COIN.** Until the S501-AC3 revision and S401-T8 land, the six-moods test fails by design.
- **Freeze order.** T5 freezes after T4 generated the browser file. Any town fix in T5 must rerun `--write` first.
- S401-T8 must run `--write`, or `--check` turns CI red.
- If S901's gate treats `//api/holdings` as a page, signed out gets the login page, not 401. That is an S901 finding.
- A made-up ticker may be a real listing; only the officer's hand check guards it.
- Today no route writes owner facts; AC7 rests on the planted route until one does.
