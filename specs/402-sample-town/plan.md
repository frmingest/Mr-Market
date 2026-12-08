# S402 plan: The sample town

| | |
|---|---|
| Spec | `specs/402-sample-town/specification.md`, rev 1 |
| Spec issue | #15 |

## In plain words

The sample town is one data file of 30 made-up companies. The server judges it with the same rules as your real holdings. Sample mode is the server setting login already has, off by default. Production refuses to start with it on.

While it is on, every change request is refused unless it signs you in or out. A new route is refused without anyone remembering it.

The browser tests' copy of the town is generated from the server's answer. CI fails if the two differ.

You click once, to freeze the town file.

Biggest risk: no spec yet draws towers, so you cannot walk the town (AC8) until one does.

Undo: revert the task PRs. Nothing is stored.

## Decisions

| # | Decision | Options weighed | Why | Rule |
|---|---|---|---|---|
| 1 | `SAMPLE_MODE` is S901's `AuthSettings.sample_mode` (`backend/app/config/auth_settings.py`, default off). `startup_check.py` already refuses it in production. No new setting | A second setting | One switch; S901-AC4 already guards it | 9 |
| 2 | `backend/app/world/fixtures/sample_town_v1.json` holds inputs, never answers. `SampleSource` reads it; S401's build judges it with `judged_on` = the written as-of | Python literals; a stored answer | Same rules in both modes; S401's tests load the same rows | 1, 2 |
| 3 | Places come from the file, checked to be D-001's four. The note is S401's computed note; the file's note text is the expected value, and a test asserts they match | Serve the written note | No served text skips the rules | 2 |
| 4 | Write guard: ASGI `SampleWriteGuard` in `backend/app/world/sample_guard.py`, mounted inside `SessionGate` in `main.py`. With sample mode on, it refuses every POST, PUT, PATCH and DELETE except `/api/auth/login` and `/api/auth/logout`. Answer: 403 `{"detail":"This is the sample town: nothing is saved."}`, `no-store` | Aladdin's per-route call; a list of fact routes | Deny by default; the gate's place gives 401 before 403 | 9 |
| 5 | Statement watcher `backend/tests/statement_watch.py`: S401's write mode plus `reads=True`, which fails on any statement naming a `WORLD_TABLES` table as a whole word | A query counter | AC6 says "touches", reads included | 2 |
| 6 | Generated file `fixtures/worlds/sample-town.json` = `{"/world": body}`. `cd backend && python -m scripts.check_fixtures --write` writes it; `--check` compares key by key and names the first difference. `MM_WORLD`'s default in `frontend/e2e/support/fixtures.ts` becomes `sample-town` | Hand-kept copy | One source; the CI step in `ci.yml` already exists behind a guard | 1 |
| 7 | `docs/compliance/made-up-names.txt`: `Name\|TICKER` per line, `#` comments. 30 or more names plus `Pip's Lemonade\|PIP`; tickers `^[A-Z]{2,6}$` | A list in code | The officer owns it, beside `banned-words.txt` | 9 |
| 8 | The town file is frozen (ET-12) in the task that closes AC4. A change is `sample_town_v2.json` | Freeze at once; never | The mood cases may need one fix before S501 lands | 3 |

Proposed `specs/decisions.md` rows: 4 (deny-by-default writes in sample mode), 8.

## Data

None: no table, field or migration. The town file and the name list are made up, in git.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/world` | cookie; optional `If-None-Match` | S401's `WorldStateV1`, `mode` `sample` when on | 401 before any build, never 304 | S901 gate |
| Any POST, PUT, PATCH, DELETE except login, logout | | | sample mode: 403, plain message | gate, then guard |

## Logic and files

All files stay under 400 lines, except the JSON town (about 900 lines of data in one file, as ET-12 asks).

| File | What | Source |
|---|---|---|
| `backend/app/world/sample_town.py` | pydantic models of the file (`extra="forbid"`, amounts as strings); `load_sample_town()`; `SampleSource` | rewrite; idea from Aladdin `backend/app/services/game/demo.py` (made-up inputs through the same build). Aladdin draws real watchlist tickers; D-031 forbids that |
| `backend/app/world/sample_check.py` | pure: names and tickers on the list, ET-13 shape `[A-Z]{2,6}\.[A-Z]{1,2}`, `COIN` on every amount, no NOK, USD, EUR, kr, $ or €, as-of equals the newest fact date; `diff_keys(a, b)` | rewrite |
| `backend/app/world/sample_guard.py` | pure `refuses_write(method, path, sample_mode)` and the middleware | rewrite; idea from Aladdin `backend/app/services/settings/demo_guard.py` |
| `backend/app/world/sources.py` (S401) | `get_world_source` returns `SampleSource` when `cfg.sample_mode` | edit |
| `backend/app/main.py` | mounts the guard inside `SessionGate` | edit |
| `backend/scripts/check_fixtures.py` | thin: AC3 checks, then `--write` or `--check` | rewrite |
| `backend/tests/route_walk.py` | `all_routes(app)`, moved from `test_s901_gate.py`, which imports it | move |
| `docs/architecture.md` section 7 | "Production, toggled in the session" becomes "Any non-production server with `SAMPLE_MODE=true`; production refuses to start (S901-AC4)". Path becomes `backend/app/world/fixtures/sample_town_v1.json`; the check compares `fixtures/worlds/sample-town.json`. Criteria: S402, not S401 | edit |
| `docs/test-strategy.md` lines 86 to 88 | `pips-lemonade.json` becomes `sample-town.json` | edit |

Aladdin paths checked with `ls` at `7ced1af`.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `fixtures/worlds/sample-town.json`, `fixtures.ts` default | Playwright reads it in Node | 0 draw calls, 0 bundle bytes, phone tier unchanged |
| `/api/world` in sample mode | 30 towers | about 6 kB gzip (S401's estimate); S401-AC5's 150 kB and 15-query limits apply |

## Dependencies

- First: S402-T1 needs nothing. Later tasks need S401-T3 (build), S401-T5 (route, seam, watcher) and S401-T8 (S501's moods) for AC4's mood half.
- S401's schema and S501's mood rule must accept `COIN` as a known currency. Otherwise every sample tower is Masked (S501-AC3).
- New libraries: none. Settings: none new.

## Test plan

API tests reuse S901's `TestClient`, SQLite, `make_settings(sample_mode=True)` and `make_session` from `backend/tests/auth_helpers.py`.

| AC | Level | Test name (file) |
|---|---|---|
| S402-AC1 | API | `test_s402_ac1_sample_answer_shape_mode_asof_places`, `..._note_equals_written` (`backend/tests/integration/test_sample_world_api.py`) |
| S402-AC2 | API, unit | `test_s402_ac2_unset_is_real_in_test_dev_production` (production case: a floor-level hash string, parsed only); `..._no_route_turns_it_on` (signed-in walk, then mode still `real`); `..._production_with_sample_refuses_to_start`; `..._only_settings_set_sample_mode` (AST scan of `backend/app`) |
| S402-AC3 | unit | `test_s402_ac3_names_and_tickers_on_list`, `..._list_has_30_plus_pip`, `..._no_exchange_ticker_shape`, `..._every_amount_coin_no_real_currency`, `..._asof_is_newest_fact`, each with a broken copy that fails (`backend/tests/unit/test_sample_town.py`) |
| S402-AC4 | unit | `test_s402_ac4_thirty_towers_pip_half_priced`, `..._every_wall_bank_cover_drop`, `..._every_size_class`, `..._each_fog_case`, `..._place_later_with_reason`, `..._six_moods` (needs S401-T8), `..._stale_from_asof_not_clock` (same body under a clock a year on) (`test_sample_town.py`) |
| S402-AC5 | unit, CI | `test_s402_ac5_generated_file_equals_server_answer`, `..._one_changed_field_fails`, `..._diff_names_the_key` (`backend/tests/unit/test_check_fixtures.py`); CI step `python -m scripts.check_fixtures --check`; S601-T7 removes its skip |
| S402-AC6 | API | `test_s402_ac6_sample_build_touches_no_world_table`; `..._watcher_catches_real_mode_select` proves it bites (`test_sample_world_api.py`) |
| S402-AC7 | API | `test_s402_ac7_fact_writes_401_then_403`: the route walk plus a planted `/api/holdings` per method that would write a world row; signed out 401 `Sign in first`, signed in 403; watcher sees no write; row counts unchanged. `..._login_logout_exempt`; `..._refuses_write_table` (unit, `backend/tests/unit/test_sample_guard.py`) |
| S402-AC8 | manual | Faiz at look-and-judge; `specs/402-sample-town/evidence.md` line: "S402-AC8, date, Faiz: sizes, walls, fog seen; names read as made up" |
| S402-AC9 | API | `test_s402_ac9_signed_out_no_town_never_304`: none, ended, made-up cookie, each with and without the real ETag: 401, `{"detail":"Sign in first"}`, no ETag header, no tower text |

## Tasks (for `tasks.md`)

T1 name list, town file, reader, section 7 fix (AC3; 3 h). T2 sample source, seam, AC4 without moods (AC1, AC2; 3 h; after S401-T5). T3 guard, route-walk helper, read watcher (AC6, AC7, AC9; 3 h; after S401-T5). T4 `check_fixtures`, generated file (AC5; 2 h; after T2). T5 moods, freeze line (AC4; 1.5 h; after S401-T8).

## Reviewers this plan needs

`constitution-auditor`; `economy-checker` (town numbers, AC4 cases); `player-checker` (`frontend/e2e/support/fixtures.ts`). The Compliance and Security Officer reviews `made-up-names.txt` by hand against real brands.

## Rollback

Revert task PRs, newest first. No migration. With `SAMPLE_MODE` unset nothing changes for the owner; the freeze line stays.

## Risks and open questions

- **Spec revision needed.** No spec draws towers from `/api/world` or shows the Practice label for mode `sample`; S301 puts S402's town out of scope. AC8 and ET-12's label wait for that spec.
- **Spec revision possible (S501 or S401).** `COIN` read as an unknown currency makes every tower Masked.
- S401-T8 changes the served moods. It must run `--write`, or `--check` turns CI red.
- Two writers of architecture section 7: S401-T5 and S402-T1. Whichever lands second rebases.
- `PIP` or another made-up ticker may be a real listing somewhere. The officer's hand check is the only guard.
- Today no route writes owner facts; AC7 rests on the planted route until one does.
