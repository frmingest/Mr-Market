# S108 plan: Look back, and the Book of Wisdom

| | |
|---|---|
| Spec | `specs/108-book-of-wisdom/specification.md`, rev 1 |
| Spec issue | #384 |

## In plain words

The server works out which whys are due for a look back and keeps your answers. A cracked seal is drawn on those towers. The Book is a flat panel you open from the Menu. It has two pages. One opens when you get Mr Market's four practice days right in one go. The other opens with your first look back.

One choice to know: the four days are judged in your browser, so the server takes its word that you got them right. You are the only player, and a page buys nothing.

Biggest risk: nobody can see a real seal until six months after the first why, so tests move the clock. Undo: revert the pull requests; your answers stay stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Pure `engine/world_rules/look_back_v1.py`: `add_months(day, n)`, clamped to the month's end, and `due(written_on, today, answered)`, giving `six`, `twelve` or null. The months 6 and 12 live in `engine/tables/look_back_v1.py` | Aladdin's 182 and 365 days (`reuse-parts/backend/app/records/journal.py`) | "Six months later" is a day the owner can name | 1, 8 |
| 2 | Both files freeze in T2, which first stores a seal; the lines are Faiz's click | Leave unfrozen | A stored `seal` comes from them | 3 |
| 3 | `GET /api/whys` items gain `due`; the browser never computes a date, and reads the whys again after a stored answer. The answer also gains `rules_version` and `as_of` (the Oslo day) | A second route | One read; S104's shape is open to a new field, since no stored result uses it | 1 |
| 4 | One row per why and seal. Checks in order: why unknown 404; not current 409 `closed`; the seal answered today: replace; answered earlier 409 `closed`; not due 409 `not_due`; else insert. Today is `oslo_time(now).date()` from the injected clock, for `due` and `answered_on` | A confirm step | Selecting acts (player rule 11), and a slip can be put right | 8 |
| 5 | The insert of the first look back also inserts page `look_back` when absent, in one transaction. The answer says `opened: true` only then | A second call from the browser | AC7, AC8: no half state | 8 |
| 6 | `book_pages` has the page key as its primary key; a repeat keeps the first day. This is D-030's small progress table | One row per event | Once ever; nothing to count | 6 |
| 7 | `PUT /api/book/moods` has no body. Only that path exists; `look_back` cannot be asked for | A key in the path | AC10 | 8 |
| 8 | `places/practice-yard/fourDays.ts` gains pure `cleanRun(picks)`: true only for four right first picks in order. `FourDaysPanel` gets an optional `onFinish(picks)`, called on Thursday's pick; the cheer shows under its result. S102's own use passes none | Judge on the server | Practice values stay out of the server (ET-12) | 1, 8 |
| 9 | The Book passes `onFinish` and shows the Practice badge while the panel is open. S102 rev 2, in this spec PR, says S102-AC6 ("nothing sent") covers the practice town's own way in; its tests stay | Retire S102-AC6 | Its promise and tests do not change there | 11 |
| 10 | The Menu's list moves out of `UploadHoldings.tsx` and into `hud/OwnerMenu.tsx`, holding the upload item and the Book item. It shows whenever the real town is ready, also on the no-3D page, which has no Menu today | A new chip | At most five chips (player rule 15) | 8 |
| 11 | `hud/BookPanel.tsx` draws what pure `hud/bookLogic.ts` returns: `unread`, `failed`, or two titles, then one open page at a time (35-word cap). The moods lesson is S102's three lines; the other is "Judge your reasons by the business, not the price." How they open: "Opens when you get all four days right in one play.", "Opens with your first look back." Cheer: "A new page in your Book." Confirm: "Kept with your why." | A 3D place | S301 plans the Book as a flat panel with no draws | 2 |
| 12 | `hud/LookBack.tsx` opens from the tower card's `why` slot (S104) or the Plain view and covers the card; it mounts outside the yard block. Keys and Esc follow S104 decision 13. The wall now comes from the world answer on screen | A fresh read | One truth on screen | 2 |
| 13 | S104's `whyMarks.ts` gains `seal`; `WhyMarks.tsx` one instanced batch: round wax split by a gap on a paper tag, 1.2 m up the south face, unread towers too. Shape says it, not colour | A HUD badge | A badge would nag | 2, 6 |

## Data

One migration per table, each the next free number; up/down/up in CI. Private, kept until deleted; down drops the table and its rows.

| Table | Fields |
|---|---|
| `look_backs` | `id`; `why_id` (FK `whys`); `seal` (`six`, `twelve`); `choice` (`stands`, `broke`, `too_soon`); `answered_on` date; `rule_version`; unique (`why_id`, `seal`) |
| `book_pages` | `page` (`moods`, `look_back`) primary key; `opened_on` date |

T1 makes `book_pages`, T2 makes `look_backs`; each adds its row to `docs/compliance/data-map.md`, naming S905 for export and delete. T1 adds the `specs/decisions.md` row for questions 2 and 3, and gives Faiz ET-14's matching wording (his click).

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/whys` | none | S104's, plus `rules_version`, `as_of`, and per item `due`: `six`, `twelve` or null | as S104 | owner |
| `PUT /api/whys/{id}/look-back` | `{seal, choice}` | 200 `{answered_on, opened}` | 404; 409 `not_due`, `closed`; 422 | owner |
| `GET /api/book` | none | 200 `{pages: [{page, opened_on}]}`, always both; `opened_on` null when closed | 404 in sample mode, no table read | owner |
| `PUT /api/book/moods` | none | 200 `{opened_on, opened}` | none of its own | owner |

S402's guard answers sample-mode writes with 403. All join `export_openapi.py`. `Cache-Control: no-store`. Every route catches, rolls back and logs the type only (S104 decision 6).

## Files

| File | Kind | Lines |
|---|---|---|
| `backend/app/engine/tables/look_back_v1.py`, `engine/world_rules/look_back_v1.py` | pure | 90 |
| `backend/app/models/book.py`, migration | tables | 90 |
| `backend/app/records/look_backs.py`, `records/book.py` | store | 160 |
| `backend/app/api/whys.py` (edit), `api/book.py`, schemas | routes | 180 |
| `frontend/src/api/book.ts`, `hud/bookLogic.ts`, `hud/BookPanel.tsx`, `hud/OwnerMenu.tsx`, `data/words/book.ts` | Book | 380 |
| `frontend/src/hud/LookBack.tsx`, `world/lookBackLogic.ts`, `world/whyMarks.ts`, `world/WorldPage.tsx` (edits) | look back | 280 |

Budget effect: one draw, under 2,000 triangles for 32 seals. No asset.

## Dependencies

- S104-T2 before T2; S104-T3 and S104-T5 before T5; S104-T4 before T6. T1, T3 and T4 do not wait on S104.
- New libraries, services, settings: none.

## Test plan

| AC | Level | Test name |
|---|---|---|
| S108-AC1 | unit | `test_s108_ac1_due[case]`: day before, day of and day after both months; 29 February; 31 August; answered; twelve-month only; either side of Oslo midnight |
| S108-AC2 | unit, headless 3D | "S108-AC2: a seal only where due"; "S108-AC2: under the caps with 32 seals" |
| S108-AC3 | unit, e2e | "S108-AC3: then and now lines, unknown stays unknown"; "S108-AC3: no price, mood or worth shows" |
| S108-AC4 | API, e2e | `test_s108_ac4_replace_and_refuse[case]`; "S108-AC4: one tap answers and the seal goes" |
| S108-AC5 | unit, e2e | "S108-AC5: open and closed pages"; "S108-AC5: the Book is two taps away, in both views and with WebGL off"; "S108-AC5: no Book in the practice town" |
| S108-AC6 | unit, e2e | "S108-AC6: one of 81 runs opens the page"; "S108-AC6: a clean run opens it, a miss does not" |
| S108-AC7 | API, e2e | `test_s108_ac7_first_look_back_opens_page`; "S108-AC7: the cheer shows once" |
| S108-AC8 | API | `test_s108_ac8_day_never_changes` |
| S108-AC9 | e2e | "S108-AC9: a failed read lists no page"; "S108-AC9: not saved, try again" |
| S108-AC10 | API | `test_s108_ac10_only_moods_may_be_asked`; route walk |
| S108-AC11 | unit, e2e | "S108-AC11: words"; "S108-AC11: focus, Esc, one announcement, phone fit" |
| S108-AC12 | manual | `evidence.md` |

The demo stack runs the sample town, so e2e fulfils the world, whys and Book routes. Test words are made up. T3 and T5 count fixed words per screen (player rule 20).

## Reviewers this plan needs

`constitution-auditor`, `spec-checker`, `economy-checker` (due days, luck), `player-checker` (T3 to T6), `truth-checker`.

## Rollback

Revert the task PRs newest first; leave the tables in place, unread.

## Risks and open questions

- Two other specs also add migrations; the later PR renumbers its own.
- `OwnerMenu.tsx` touches S404's upload tests; they must pass unchanged.
