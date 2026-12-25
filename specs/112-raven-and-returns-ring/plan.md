# S112 plan: A raven and a returns ring on the towers

| | |
|---|---|
| Spec | `specs/112-raven-and-returns-ring/specification.md`, rev 2 |
| Spec issue | #511 |

## In plain words

The server reads the yearly report figures it already stores and answers two things for each tower: when its newest report
came out, and how many of five years earned a good return. The yard draws a raven and a ring from that, all in one draw. The practice
town gets made-up marks, so you see them at once. Your own need the weekend report job on Railway. Undo: revert the pull request.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Pure `engine/world_rules/returns_record_v1.py`, its numbers in `engine/tables/returns_record_v1.py`: 5 years, tiers 5, 3, 0. The hurdle is imported from `worth_v1.HURDLE_RATE` | A second 10% | One hurdle (D-020). Definition from the economy handbook, 4.3b | 1, 3 |
| 2 | With P = `operating_profit - living_stock_gains`, B = `profit_before_tax`, T = `income_tax` (a refund counts as 0) and M = hurdle times `total_equity + borrowings - cash`: a year is not good when P < M, whatever the tax. Else, with B above 0, it is good when `P * (B - T) >= M * B`. Else (B zero or less, or a tax line missing) its tax is unclear and the record unknown. Exact decimals, no division, no rounding | One assumed rate, 25% | Oil pays about 78% and fish farms far over 25%; Aladdin's own metric uses the filed rate. A year on the line is judged exactly (AC3) | 1, 2 |
| 2b | The report reader gives two more lines, `profit_before_tax` (`ProfitLossBeforeTax`) and `income_tax` (`IncomeTaxExpenseContinuingOperations`, kept only if their difference is the continuing profit within printed rounding, so a wrong sign is left out), from a new small rule file, `tax_lines_v1.py`, called beside `statement_lines`, which is not edited. `READER_VERSION` becomes `ifrs_lines_v1+tax_lines_v1`, so the weekend job reads each company's newest four reports once more. Tax lines alone never make a report cover a year | Fill sectors and guess a rate from them | No sector is stored for a real company today. `filing_lines` takes any line name: no migration | 3, 8 |
| 3 | `total_equity`, not `ordinary_equity`: operating profit includes the part that belongs to minority owners, so their money counts too. Leases printed apart from loans are not stored, so the card says so. Year-end figures: a mean needs a sixth year | Mean capital | Five years is all four reports hold | 1 |
| 4 | Years follow S503's `filed_years` choice, read for all held companies at once by a batched reader; a test proves both agree. The 15-day naming rule is repeated, with an agreement test; `worth_for_v1` is not edited | Calendar year | One naming of years; S503's file has made stored results | 3 |
| 5 | Unknown reasons are a closed list of words, checked in this order: fund; no report; too old; newest year unclear; class not known; bank (the report's own `bank_or_insurer`, or `is_financial_sector` of a stored sector); fewer than five years; a year missing or claimed twice; two currencies; a figure missing (living stock too); no money in the business; tax unclear. The first that fits is said | One word "unknown" | AC4 says which | 2 |
| 6 | A raven's rule is pure too, `report_is_new(published_on, today)`: 0 to 30 days, both turned into Oslo days first (a stored time without a zone is UTC), tested at 23:30 UTC. "Newest report read" is the newest filing whose outcome is read | A stored "seen" mark | No table, no chore | 2, 8 |
| 7 | One read-only route, `GET /api/marks`. Not fields in the world answer | Extend `WorldStateV1` | The world answer feeds the frozen nightly frame (S110 decision 1) | 3 |
| 8 | In sample mode it answers from `world/fixtures/sample_marks_v1.json`, made up, for the sample town's own tower ids, judged on its own fixed day; tests check that ids match, that every kind of ring is there, and that each tier is what the rule gives its good years | Compute from sample reports | The sample town's file is frozen and holds no filed years | 3, 9 |
| 9 | `world/markParts.ts` (pure) gives the parts: a raven of 3 boxes and 6 flat pieces on the south-west battlement, away from S104's flag; square rings, as the keeps are: from the tower's centre, wide is water 0.93 to 1.26 m and a pale bank to 1.36, narrow water 1.15 to 1.27; a brown rimmed ditch 0.95 to 1.32; unknown four posts, a dash before and behind. All stay inside the 1.4 m half pitch | A model | No file | 8 |
| 10 | `world/TowerMarks.tsx` merges every part into one mesh with colours in the vertices, rebuilt only when the marks change | Instanced by kind | One draw instead of up to five | 8 |
| 11 | The card and the Plain view take extra lines from pure `world/markLines.ts`. `TowerCard` and `TownPlain` each gain a `marks` prop; the details sit behind "How is this counted?" | A new panel | He reads it where he reads the wall | 8 |

## Data

No new table or migration. It reads `filings`, `filing_lines`, `financial_facts` and `companies`; the weekend job stores two more lines for each year (decision 2b).

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/marks` | none | 200 `{rules_version: "returns_record_v1", as_of, towers: [{id, report: {published_on, new} or null, returns: {tier, good_years, years, hurdle, reason, year_end}}]}`; held only, name order. `tier` is strong, mixed, thin, unknown or not_applicable; strong, mixed and thin have numbers and a null reason; unknown and not_applicable (`bank` or `fund`) have a reason and null numbers | 500 `{error}`, logged by type only | owner |

`Cache-Control: no-store`. A fixed handful of queries, never one for each company.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `world/markParts.ts`, `world/TowerMarks.tsx`, `YardScene.tsx` | ravens and rings | 1 draw; about 3,000 triangles with 32 ravens and 32 ditches |
| `api/marks.ts`, `world/useMarks.ts`, `world/markLines.ts`, `data/words/marks.ts` | fetch, state, lines | none |
| `hud/TowerCard.tsx`, `plain/TownPlain.tsx` | the lines; the state is wired in S314 decision 8's hook file; `WorldPage.tsx` passes it through `YardHud.tsx` to the card, `PlainPage.tsx` and `YardPlain.tsx` to the Plain view, and `PlaceScene.tsx` to the yard | none |

## Dependencies

- S407 and S503 are merged. S314 before T3: both edit `YardScene.tsx`, and it makes the hook file. S407-T8 on Railway before real marks appear.
- New libraries, services: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S112-AC1 | unit, API | `test_s112_ac1_...` | days 0, 30, 31, tomorrow; a refused report |
| S112-AC2 | unit, e2e | "S112-AC2: the raven's one line" | practice marks |
| S112-AC3 | unit | `test_s112_ac3_...` | 0 to 5 good years; the spec's line at 200 and 199.99; tax of 78%, a refund, a wrong sign, a loss before tax; fish gains |
| S112-AC4 | unit | `test_s112_ac4_...` | one case for each reason; a financial sector with a False flag |
| S112-AC5 | unit, headless 3D | "S112-AC5: four shapes, none touching" | every tier, neighbours |
| S112-AC6 | unit, e2e | "S112-AC6: the ring says its number" | practice marks |
| S112-AC7 | unit | `test_s112_ac7_...` | imports of the mood, size, wall, worth and card rules |
| S112-AC8 | API | `test_s112_ac8_...` | no session; sample; real with sockets blocked |
| S112-AC9 | unit, e2e | "S112-AC9: no answer: posts, no raven" | route refused |
| S112-AC10 | e2e | "S112-AC10: under the caps with every mark" | fullest yards |
| S112-AC13 | unit, e2e | "S112-AC13: the card on a phone" | 390 x 844; 844 x 390 |
| S112-AC12 | manual | look-and-judge | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `economy-checker` (the returns rule), `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Revert the pull request. Nothing is stored.

## Risks and open questions

- Many companies will show posts at first: a fifth year comes only from the oldest report's own year before. It
  fills in with time.
- Phone draws: with S314 and S111 the fullest yard in a storm may reach 45. Each PR measures it.
- Freeze lines for the three rule files go in the PR body for Faiz to add, as in S503.
- An older report keeps no tax lines, so a year taken from it is "tax unclear" if tax could decide it.
- The next weekend run is as long as the very first.
