# S104 plan: Pin your why

| | |
|---|---|
| Spec | `specs/104-pin-your-why/specification.md`, rev 1 |
| Spec issue | #383 |

## In plain words

The server gets one small table for your whys. The browser asks for them once after your towers load. A tower's card shows your why and opens a short form to write one. Poles and flags are drawn on the towers from the same answer.

Two choices to know. A pinned why is never edited; a new one goes on top. The wall is saved with each why, so a later look back works even if the nightly snapshots are not running yet.

Biggest risk: your private words sit in the Railway database as plain text, like your holdings. Undo: revert the pull requests. Removing the table would delete your words, so that step is yours.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Own route `GET /api/whys`, not a field in the world answer | Extend `WorldStateV1` | The world answer feeds the frozen frame and the sample town; private text stays out of both (AC7) | 3, 9 |
| 2 | Append-only `whys`; the newest `written_at` per company is current, ties by id | Edit in place | AC5: a look back must show what was written | 2 |
| 3 | The route builds the world through `RealSource` and `build_world`, finds the tower by company id, and copies its wall fact and `rules_version.world_rules`. No tower: 404 `not_held` | Trust the browser's wall | AC3, AC4 | 1, 2 |
| 4 | "Today" is `oslo_time(now).date()` (`facts/market/oslo_clock.py`); `now` is the app's injected clock | The server's date | Spec: Oslo days | 8 |
| 5 | Pure `records/why_text.py`: line breaks and tabs become a space, other Unicode Cc, Cf and Cs go, spaces fold, trim; then 1 to 280 code points, else a code per line | Reuse `clean_name` (cuts at 80) | Cutting his words would lose them, so it refuses | 2, 5 |
| 6 | Refusals carry a code only; the 422 handler echoes nothing. Both routes catch every exception, roll back and log its type only, as `api/holdings.py` does; else the server's traceback could hold the words. One log line per write. `Cache-Control: no-store` | Log ids | AC7 | 9 |
| 7 | The body is read as JSON, capped at 8 KB before parsing | No cap | Two lines never need more | 9 |
| 8 | The browser asks after a ready `real` world, and again after each stored why or upload. States: `unread`, `failed`, `ready`. Only `ready` draws poles or a pin button | Assume none when unread | AC6: unread is not "no why" (ET-8) | 2 |
| 9 | `world/whyMarks.ts` (pure) turns placed towers and whys into `bare` or `flag` marks from `PlacedTower.height`, `x`, `z`. `world/WhyMarks.tsx` draws two instanced batches, pole and cloth: `noBatch`, no shadow, static. Tokens `whyPole` and `whyFlag` (white, blue or yellow, 3D rule 14) | Merge into `Towers.tsx` | That file holds S307's seven-draw rule; this adds at most two beside it | 2, 8 |
| 10 | The pole starts at the tower's top (S302's size height, or 3 m of haze) and is 0.9 m on every tower. `keepParts` does not change | A pole beside the door | Towers in front would hide a low pole; equal poles keep size order | 2 |
| 11 | `TowerCard` gets a `why` slot (lines and a button) and stays covered while the form is open, as with S102's panel | A second card | One card and one panel at most (player rule 15) | 8 |
| 12 | One `hud/WhyForm.tsx` for the yard and the Plain view. Drafts live in a page-level ref per company, never in browser storage. Both boxes set `spellCheck={false}` and `autoComplete="off"`. It mounts outside the yard block, which the Plain view does not render | Two forms | AC7 to AC9 | 9 |
| 13 | No new key. Walking, knock, Plain view and dev keys already skip text fields. While the form is open the walker, knock and view keys are also off, and Esc reaches only the top panel | Stop propagation | A key on the form's buttons must not walk (AC10) | 8 |
| 14 | State lives in `world/useWhys.ts`, so `WorldPage.tsx` (242 lines) stays under 300 | Grow the page | 3D rule 40 | 8 |
| 15 | The ready lines fill the box: "It owes much more than it did.", "It earns less, year after year.", "I can no longer say how it earns." The box's text is stored as the owner's own | Store a chip id | Nothing later depends on which line it was | 3 |

## Data

Migration: the next free number when the task starts (S407 and S503 add one too); up/down/up in CI. Private data, kept until deleted.

| Table | Fields |
|---|---|
| `whys` | `id`; `company_id` (FK `companies`); `why`, `wrong_if` `String(280)`; `written_on` date; `written_at` UTC; `wall_value`; `wall_reason` (`Text`), `wall_source`, `wall_as_of` nullable; `world_rules` |

Down drops the table and the words in it; the PR says so. T1 changes `docs/compliance/data-map.md`: the "notes, thesis, journal text" row names this table and S104, and says export and delete (S905) must cover it. T2's PR gives Faiz the freeze lines for `wall_v1.py`, `world_rules_v1.py` and `world_rules_v2.py`, since a wall is now stored with a why (rule 3). T1 also adds a `specs/decisions.md` row: S104 is the need D-043 asks for.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/whys` | none | 200 `{whys: [{id, company, why, wrong_if, written_on, wall_then: Fact, world_rules}]}`: the current why of each company held now | 404 in sample mode, no table read | owner |
| `POST /api/whys` | `{company, why, wrong_if}` | 201, one item as above | 404 `not_held`; 413; 422 `why_empty`, `why_long`, `wrong_if_empty`, `wrong_if_long` | owner |

S402's guard refuses the write in sample mode with 403. Both routes join `export_openapi.py`, so the client types regenerate.

## Files

| File | Kind | Lines |
|---|---|---|
| `backend/app/models/whys.py`, migration | table | 80 |
| `backend/app/records/why_text.py` | pure | 50 |
| `backend/app/records/whys.py` | store | 120 |
| `backend/app/schemas/whys_v1.py`, `backend/app/api/whys.py` | shapes, routes | 180 |
| `frontend/src/api/whys.ts`, `world/whysLogic.ts`, `world/useWhys.ts` | fetch, pure lines, state | 250 |
| `frontend/src/hud/WhyForm.tsx`, `data/words/why.ts` | form, words | 200 |
| `frontend/src/world/whyMarks.ts`, `world/WhyMarks.tsx` | pure marks, drawing | 150 |
| `world/WorldPage.tsx`, `hud/TowerCard.tsx`, `plain/PlainPage.tsx`, `plain/TownPlain.tsx`, `world/townPlainLogic.ts` | edits: a Plain row carries its tower id, why line and button | 90 |

Budget: at most two draws and about 1,000 triangles for 32 towers. S309's prototype counted 38 desktop and 37 phone draws, under caps of 70 and 45. No asset.

## Dependencies

- On `main` already: S107, S404-T5, S405-T4. Nothing waits on S407 or S503.
- New libraries, services, settings: none.

## Test plan

| AC | Level | Test name |
|---|---|---|
| S104-AC1 | unit, e2e | "S104-AC1: card lines with and without a why"; "S104-AC1: the practice town asks for no whys" |
| S104-AC2 | unit, e2e | "S104-AC2: a ready line fills the box"; "S104-AC2: pin in two taps and the flag is up" |
| S104-AC3 | unit, API | `test_s104_ac3_text_rule[case]`; `test_s104_ac3_refusals_store_nothing[case]`; route walk |
| S104-AC4 | API | `test_s104_ac4_wall_of_that_moment`; `test_s104_ac4_no_wall_kept_with_reason` (unsurveyed, fund) |
| S104-AC5 | API | `test_s104_ac5_new_why_keeps_old`; `test_s104_ac5_whys_outlive_uploads` |
| S104-AC6 | unit, headless 3D | "S104-AC6: marks per tower, none while unread"; "S104-AC6: under the caps with 32 poles" |
| S104-AC7 | API, unit, e2e | `test_s104_ac7_text_never_logged_or_echoed` (every outcome, a failed commit, a bad stored row); "S104-AC7: markup shows as text"; "S104-AC7: nothing in storage, address or hook" |
| S104-AC8 | e2e | "S104-AC8: a failed save keeps the text" |
| S104-AC9 | unit, e2e | "S104-AC9: Plain view lines"; "S104-AC9: pin from the Plain view" |
| S104-AC10 | e2e | "S104-AC10: typing moves nothing"; "S104-AC10: focus and phone fit" |
| S104-AC11 | unit | "S104-AC11: no banned word, count or colour alone" |
| S104-AC12 | manual | `evidence.md` |

The demo stack runs the sample town, so e2e fulfils `/api/world` and `/api/whys`, as S404's upload tests do. Test words, towers and screenshots are made up; `evidence.md` names no company. T3 counts fixed words per screen against player rule 20; his own text is not counted.

## Reviewers this plan needs

`constitution-auditor`, `spec-checker`, `player-checker` (T3 to T5), `truth-checker`.

## Rollback

Revert the task PRs newest first; leave the table in place, unread.

## Risks and open questions

- A changed ISIN makes a new company (S404), so whys stay with the old one.
- Until S407 most real towers are fog, so a pole on haze is the common look.
