# S110 plan: The library

| | |
|---|---|
| Spec | `specs/110-library/specification.md`, rev 2 |
| Spec issue | #450 |

## In plain words

The server gets two read-only requests: the list of your companies with what is read, and one company's figures. Both
answer from what the weekend report job already stored. The yard gets one building with a shelf, made from plain shapes.

Nothing new is stored and nothing goes out. The biggest limit: until that job has run once on Railway, every place on the
shelf is empty. Undo: revert the pull requests.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Two routes of their own, not fields in the world answer | Extend `WorldStateV1` | The world answer feeds the frozen nightly frame and has a size cap | 3, 8 |
| 2 | Each year's report comes from S407 plan decision 3, as `filing_for_each_year` from S407-T4 (PR #444); its lines are read from `filing_lines` | A rule of our own | One rule for which report speaks for a year (AC4) | 1, 2 |
| 3 | Pure `records/library.py` turns stored rows into a state per company: `read`, `not_read`, `refused`, `not_oslo`, `fund`, `exchange_unknown`. First match wins: any year with one of the nine figures, whose reports count as read; instrument is a fund; the exchange's market unknown; market is US; any other filing: refused; else not read. `too_old`: past `filings_v1`'s 18 months, today passed in. A newer filing that is not read, beside a read one, sets `newer_refused` | In the route | Unit tests cover each state | 2, 8 |
| 4 | A figure with no stored line is sent as null with reason `not_found`. Lines sent, in order: operating profit, interest paid, profit to ordinary holders, equity to ordinary holders, total assets, cash, borrowings, capital spending, shares, by `statement_lines_v1`'s names | Send every line | Nine fit one phone screen | 2 |
| 5 | The browser formats through the one pure module, `frontend/src/data/format.ts`, begun by S109-T5: BigInt on the decimal string, half away from zero; 100 million and more: whole millions; 10 to 100 million: whole for money, one decimal for shares; 1 to 10 million: one decimal; 10 000 to 1 million: two decimals; under 10 000: the whole number, no "million"; under a half: its own digits; zero is "0"; thousands parted by a no-break space | Format on the server | ET-11: one formatter | 1, 8 |
| 6 | The route sends the link only when it is `https`, its host is exactly `newsweb.oslobors.no` and it holds no user part; else null. The page opens it with `rel="noopener noreferrer"` | Trust the stored address | It is outside text (rule 5) | 5, 9 |
| 7 | The building and its shelf are a pure part list (`world/libraryParts.ts`): merged into S109-T4's two shared batches, solid and mist, rebuilt when a fact changes | A pack model | No new draw, no download | 7, 8 |
| 8 | Place in `places/practice-yard/plan.ts`: x 8, z -0.4, its shelf facing the way he comes; tested clear of walls, boxes, path, cart, towers and spawn; grass tufts under it are dropped. Its footprint is its own plan key and joins `walkBoxes`, as S109's do | A new place | In the first view on a desktop, right of the path; a phone's first view is too narrow | 8 |
| 9 | The plate is S109-T4's `world/knockables.ts`; state in `world/useLibrary.ts`; panel `hud/LibraryPanel.tsx` for both views | Own plate | One plate, one key | 8 |

## Data

none: it reads `companies`, `positions`, `filings`, `filing_lines` and `financial_facts`.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/library` | none | 200 `{companies: [{id, name, state, year, too_old, newer_refused}]}`, name order, held only | 404 in the sample town | owner |
| `GET /api/library/{company_id}` | none | 200 `{id, name, newer_refused, published_on, link, years: [{year_end, currency, source, figures: [{line, value, reason}]}]}`, newest four | 404 not held, not read, or sample town | owner |

Values are decimal strings. `Cache-Control: no-store`.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `api/library.ts`, `world/libraryLogic.ts`, `world/useLibrary.ts`, `data/format.ts` | fetch, pure lines, state, formatter | none |
| `hud/LibraryPanel.tsx`, `data/words/library.ts` | panel and words | none |
| `world/libraryParts.ts`, `world/YardBuildings.tsx`, `world/YardScene.tsx` | shapes, drawing, walk box | no new draw, 3,000 triangles |
| `WorldPage.tsx`, `plain/PlainPage.tsx` | edits | none |

Phone draws, estimated: 29 without towers (S313's prototype: 35 less its six tower draws), at most 9 for towers of mixed facts, 2 for
S104's flags and 2 for both buildings: 42, under the cap of 45. T2 measures it with 32 mixed towers, flags and twelve stalls.

## Dependencies

- S407-T4 (PR #444) before T1. S109-T4 before T2.
- S407-T6 and S407-T8 before books appear on the live app.
- New libraries, services, settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S110-AC1 | e2e | "S110-AC1: walk up, look in, walk on"; "S110-AC1: none held, and a failed read" | routed real town |
| S110-AC2 | unit, headless 3D | "S110-AC2: a book, a misty book or a gap per company"; "S110-AC2: full yard under the caps" | 0, 1, 32, 33; both sides of 18 months; no answer |
| S110-AC3 | API, unit | `test_s110_ac3_states[case]`; "S110-AC3: a line per state" | made-up filings |
| S110-AC4 | API, e2e | `test_s110_ac4_restated_year_and_gap`; "S110-AC4: a company's years" | two filings |
| S110-AC5 | unit | "S110-AC5: figures as people read them" | the spec's six, and each edge |
| S110-AC6 | API, e2e | `test_s110_ac6_only_newsweb_links[case]`; "S110-AC6: published and linked" | hostile addresses |
| S110-AC7 | API | `test_s110_ac7_reads_only` | sockets blocked, write watcher |
| S110-AC8 | API, e2e | `test_s110_ac8_closed`; "S110-AC8: no library in practice" | both modes |
| S110-AC9 | unit | "S110-AC9: no grade beside a figure" | words, panel markup |
| S110-AC10 | e2e | "S110-AC10: Plain view, keys and phone" | routed |
| S110-AC11 | manual | `evidence.md` | no names or amounts written |

## Reviewers this plan needs

`constitution-auditor`, `spec-checker`, `economy-checker` (T3: the formatter), `player-checker` (T2 to T4), `truth-checker`.

## Rollback

Revert the task PRs newest first. Nothing stored changes.

## Risks and open questions

- No real report has been read yet, so how many books appear is unknown.
