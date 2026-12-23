# S905 plan: Save, delete and bring back my data

| | |
|---|---|
| Spec | `specs/905-export-and-delete/specification.md`, rev 1 |
| Spec issue | #403 |

## In plain words

The server gets one address with three acts: read a copy, delete everything, bring a copy back. All three follow one list that names every table; a new table missing from it fails the tests. The Menu gets one new item, "Your data".

Biggest risk: a delete is final. It needs a typed word, is all or nothing, and the screen offers a copy first. Undo of the code: revert the pull requests.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | `records/my_data/kinds.py` maps each table name to `mine`, `game`, `sign_in` or `not_created` (`storm_drills`: a model with no migration). A test compares it with `Base.metadata`, both ways | A list per act | AC3 | 8 |
| 2 | The acts walk `Base.metadata.sorted_tables` (parents first; reversed for delete), `mine` and `game` only | One function per table | A new column needs no edit | 8 |
| 3 | Copy shape `mr-market-copy-v1`: `{format, made_at, left_out, tables: {name: [row]}}`, a row being `{column: value}`, one row per line, sorted by primary key. Numbers as plain-notation text, ids as text, days ISO, times ISO UTC, unknown null | CSV per table; a database dump | One readable file; text keeps every digit | 1, 2 |
| 4 | Pure `copy_values.py` turns one value to text and back by column type. A column type it does not know raises, and a test runs it over every column | `str()` | AC2, AC9: nothing is guessed | 2, 8 |
| 5 | Pure `copy_reader.py`: bytes to rows or one refusal code. Accepts `mine` and `game` tables only. Checks format, fields, required values, types, text length, digits (`Numeric` must hold it exactly), `NaN`, repeated JSON names, repeated keys (primary and unique), links between rows; a missing table is empty, a missing nullable field null. Snapshots must pass `FrameV1`, prices `clean_price`, rates `clean_rate` | Let the database refuse | The database rounds silently, and its messages hold values | 2, 5 |
| 6 | Copy is read in one transaction (`REPEATABLE READ` on Postgres) and built in memory before the first byte is sent | Stream it | A failure is then an error, not a short file. 30 made-up towers make about 6.4 MB of snapshots a year (measured) | 2 |
| 7 | Delete is one transaction. Delete, bring back and S404's upload first take one Postgres advisory lock (`store.py`; nothing on SQLite). A job's linked row at that moment rolls the delete back: try again | Lock all tables | Two of them at once could leave two accounts | 8 |
| 8 | Bring back: refuse if any `mine` table has a row; delete `game` rows; insert parents first; one transaction | Merge | AC7. `confirm=true` because `game` rows go; picking the file is the screen's yes | 8 |
| 9 | Body is `application/octet-stream`, read in memory, 64 MB cap (some years for 30 towers, by decision 6) | Multipart | As S404 decision 1: a cross-site form cannot send it. Past the cap a copy still saves | 9 |
| 10 | Pure `limit_rule.py` over times kept in server memory. A slot is taken at the check and given back only on a refusal by code, never on `failed` | A table | One owner, one server | 9 |
| 11 | The three acts catch every failure, roll back and log its type only; answers hold a code | The 500 handler | AC12: a database message holds row values | 9 |
| 12 | The browser fetches the copy, checks for 200, then saves it as a blob; the name comes from the answer's header | A plain link | AC16: a link would save an error as a file. | 2 |
| 13 | After a delete or bring back, closing the panel reloads the page. A delete first removes browser storage keys starting `mm.` | Clear each store | Whys, drafts and town live in memory; a reload misses none | 9 |
| 14 | The Menu list lives in `UploadHoldings.tsx`, or in `OwnerMenu.tsx` once S108-T3 is on `main`; the item goes where the list then is. `YourDataPanel.tsx` covers what is open, as S104's form does, with its keys and Esc rules | Wait for S108-T3 | Neither blocks the other | 8 |
| 15 | S403 rev 2, in T3's PR: S403-AC4 retired; its replacement names S905's delete and bring back as the only exception. The tests move there. S403's scan cannot see a table-wide delete, so it gains: only `store.py` deletes by table, only `api/my_data.py` calls it | Do it here | CI refuses a retired ID a test still names | 11 |

T1 adds `specs/decisions.md` rows: every new table gets a kind; typing DELETE is player rule 11's one exception.

## Data

No table or field changes; no migration. T1 rewrites `docs/compliance/data-map.md` section 5 to say what each act covers, that sign-in records stay, and that the host's backups are "UNKNOWN - owner: Faiz".

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/my-data` | none | 200, the copy; `Content-Disposition: attachment` with the name | 404 in sample mode, no table read; 429 `too_many`; 500 `failed` | owner |
| `DELETE /api/my-data` | query `confirm=true` | 200 `{outcome: "deleted"}` | 409 `confirm_needed`; 429; 500 `failed` | owner |
| `POST /api/my-data` | raw bytes, `application/octet-stream`; query `confirm=true` | 200 `{outcome: "restored", made_at}` | 409 `not_empty`, `confirm_needed`; 413 `too_big`; 415 `not_a_file`; 422 `empty`, `not_a_copy`, `broken_copy`; 429; 500 `failed` | owner |

`Cache-Control: no-store`. S402's guard answers sample-mode writes with 403. The route walk covers all three; like S404's upload they stay out of `contract/openapi.json`. Limit, then `not_empty`, are judged before the body is read.

## Files

| File | Kind | Lines |
|---|---|---|
| `backend/app/records/my_data/kinds.py`, `copy_values.py`, `limit_rule.py` | pure | 160 |
| `backend/app/records/my_data/copy_writer.py`, `copy_reader.py` | pure | 300 |
| `backend/app/records/my_data/store.py` | read, delete, insert | 140 |
| `backend/app/api/my_data.py` | routes | 200 |
| `backend/tests/fixtures/copy_v1.json` | made-up copy (AC9) | data |
| `frontend/src/api/myData.ts`, `hud/yourDataLogic.ts`, `data/words/yourData.ts` | calls, pure lines, words | 220 |
| `frontend/src/hud/YourDataPanel.tsx`; edits to the Menu, `WorldPage.tsx` | panel | 220 |

## Frontend and 3D

DOM only: no draw, no asset. Three steps: choices, delete, result, with words counted for each.

## Dependencies

- On `main` already: S401, S402, S403, S404, S901. S104, S108, S407, S503 need not wait: the later one names its tables.
- New libraries, services, settings: none.
- Faiz's click: a step in CI's Postgres job (T5): `requirements-dev.txt`, then the Postgres tests on the migrated schema.

## Test plan

Rows are made up. A helper fills every table in the metadata, so new tables need no edit.

| AC | Level | Test name |
|---|---|---|
| S905-AC1 | API | `test_s905_ac1_copy_holds_every_row`; `test_s905_ac1_empty_town_copy`; `test_s905_ac1_no_sign_in_record`; `test_s905_ac1_one_moment` (Postgres) |
| S905-AC2 | unit, API | `test_s905_ac2_value_there_and_back[type]`; `test_s905_ac2_unknown_is_null_not_zero` |
| S905-AC3 | unit | `test_s905_ac3_every_table_has_a_kind`; `test_s905_ac3_every_column_type_is_known` |
| S905-AC4 | API | `test_s905_ac4_nothing_left_but_sign_in` |
| S905-AC5 | API | `test_s905_ac5_no_confirm_no_delete`; `test_s905_ac5_failure_changes_nothing` |
| S905-AC6 | API | `test_s905_ac6_there_and_back`; again on Postgres |
| S905-AC7 | API | `test_s905_ac7_refused_when_not_empty[table]`; `test_s905_ac7_game_records_are_replaced` |
| S905-AC8 | unit, API | `test_s905_ac8_bad_copy_refused[case]`; `test_s905_ac8_nothing_stored` |
| S905-AC9 | unit, API | `test_s905_ac9_first_version_copy_restores`; `test_s905_ac9_missing_optional_is_unknown` |
| S905-AC10 | API | `test_s905_ac10_closed_signed_out`; `test_s905_ac10_off_in_sample_mode`; route walk |
| S905-AC11 | unit, API | `test_s905_ac11_limit_rule[case]`; `test_s905_ac11_refused_before_reading` |
| S905-AC12 | API | `test_s905_ac12_logs_and_errors_hold_no_data[outcome]` |
| S905-AC13 | unit, e2e | "S905-AC13: the item shows in the real town only"; "S905-AC13: a copy in three taps" |
| S905-AC14 | unit, e2e | "S905-AC14: the button waits for DELETE"; "S905-AC14: deleted, marks cleared, empty town" |
| S905-AC15 | e2e | "S905-AC15: a copy comes back" |
| S905-AC16 | unit, e2e | "S905-AC16: a line for every answer"; "S905-AC16: a failed copy saves no file" |
| S905-AC17 | unit, e2e | "S905-AC17: words"; "S905-AC17: focus, Esc, phone fit" |
| S905-AC18 | manual | `evidence.md`, with no company named |

The demo stack runs the sample town, so e2e fulfils `/api/world` and `/api/my-data`, as S404's do. The Postgres test refuses any address that is not localhost.

## Reviewers this plan needs

`constitution-auditor`, `spec-checker`, `player-checker` (T6, T7), `truth-checker`.

## Rollback

Revert the task PRs newest first. Saved copies stay readable.

## Risks and open questions

- A job running through a delete can still store a snapshot (company ids and moods), rates or its run after it. A second delete removes them.
- Railway backups may hold deleted rows; schedule unknown.
- Renaming, dropping or requiring a column breaks old copies: AC9's kept copy fails, and that spec adds a rule.
