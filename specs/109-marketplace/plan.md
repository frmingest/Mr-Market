# S109 plan: The marketplace

| | |
|---|---|
| Spec | `specs/109-marketplace/specification.md`, rev 2 |
| Spec issue | #449 |

## In plain words

The server gets a small table of followed companies and three requests: search, follow, stop following. Only a press
of Find or Follow goes out to Yahoo. The yard gets one building and up to twelve small stalls, made from plain shapes.

One choice to know: following asks Yahoo for the last close at once, so the stall is not blank until the next run. Biggest risk: Yahoo may refuse; then nothing is stored.
Undo: revert the pull requests; the table can stay, unread.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Table `followed`: one row per company, pointing at `companies` | A flag on `companies` | The town is built from positions, so a followed company never enters it (AC8) | 2, 8 |
| 2 | Following creates a `companies` row unless one has the same `price_symbol`: name cleaned by `clean_name`, `ticker` and `price_symbol` the symbol, `exchange` "OSLO" or "US", `currency` from the close, `instrument_type` `stock` or `fund`, no ISIN | A second company table | Prices, and later reports, hang on `companies`. T1 checks `yahoo_symbol.market` maps both exchange words, and adds "US" there if not | 2, 8 |
| 3 | An upload matches companies by ISIN or ticker, so it may make a second row for a followed company. Held is therefore judged at read time by equal `price_symbol` | Merge rows on upload | Merging would rewrite S404's store | 2 |
| 4 | `search_companies(text)` sits beside `search_listings` in `providers/yfinance_search.py`: symbol, exchange, kind and name copied, the rest dropped; 8 s timeout, 25 results asked | Extend `search_listings` | S406's job stays unchanged | 5, 7 |
| 5 | Pure `facts/market/company_search.py`: cleans the text, keeps Oslo and US by S406's `clean_symbol` and `US_LISTING_CODES`, kinds `EQUITY`, `ETF` and `MUTUALFUND`, first eight, no symbol twice | In the route | Unit tests on hostile rows | 5, 8 |
| 6 | The server keeps the last search's listings per session in memory for 30 minutes; a follow names only a symbol and must be among them | Trust the browser's name and market | No made-up name is stored | 5, 9 |
| 7 | Limit: 20 searches and 20 follows in ten minutes, in memory, by a pure window rule | A table | One owner, one server | 8 |
| 8 | A follow calls `latest_closes([symbol])` once, off the event loop, then stores company, price (`store_prices`) and follow in one transaction | Wait for the weekday job | AC4. Reads still never fetch: only these two POST routes do | 1, 2 |
| 9 | `prices_daily.read_holdings` adds followed companies whose symbol is not held; currency pairs are built from held ones only | A second job | AC9: one request per symbol | 8 |
| 10 | The building and stalls are pure part lists (`world/marketParts.ts`), merged with colours in the vertices: one draw for everything solid, one for mist, both shared with S110's library and rebuilt when a fact changes | Models from a pack | At most two draws for both buildings, no download | 7, 8 |
| 11 | Places in `places/practice-yard/plan.ts`: hall about x -8, z 1; stalls in two rows of six on its west side. Exact numbers are T4's, tested clear of walls, boxes, path, cart, towers and spawn; grass tufts under them are dropped. Each footprint is its own plan key, like `cart`, and joins `walkBoxes` in `YardScene.tsx` (not `colliders`, which draw as cargo); tested that the hero stops there, within reach | A new place | In the first view, left of the path | 8 |
| 12 | `world/knockables.ts`: nearest of towers and buildings by S302's reach. The plate takes a verb. S110 uses it too | Two plates | One plate, one key (player rule 13) | 8 |
| 13 | State in `world/useMarket.ts`; panel `hud/MarketPanel.tsx`, used by the yard and the Plain view | In `WorldPage.tsx` | It must stay under 300 lines | 8 |

| 14 | The panel shows prices through `frontend/src/data/format.ts`, made in T5: decimal string in, two decimals, half away from zero, no-break thousands; a price under half a cent keeps its digits. S110's figures too | Round on the server | ET-11: one formatter; Yahoo's closes carry float tails | 1 |
| 15 | A held company whose symbol is not found yet (S406) cannot be matched, so it can be followed; its stall goes once the symbol is known. A followed company that becomes held keeps "Stop following" and counts toward twelve | Match by name | A name match can be wrong | 2 |

## Data

Migration: the next free number when T1 starts; up/down/up in CI.

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `followed` | new: `id`, `company_id` (unique, FK `companies`), `followed_at` | yes: says what he studies; kept until he stops following or deletes all | yes |

T1 names it `mine` in `records/my_data/kinds.py` (S905) and adds it to `docs/compliance/data-map.md`. T2 updates Yahoo's row in the
third-party register and section 3 of the data map: the typed text and followed symbols, from a press as well as the job.
T2 also adds S405 rev 3: S405-AC9 retired, replaced by "only the job, or a press of Find or Follow, calls out", as S405-AC17; tests move.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/market` | none | 200 `{rules_version, as_of, followed: [{id, name, symbol, market, price: {amount, currency, source, as_of, reason}, held}]}`, name order | 404 in the sample town | owner |
| `POST /api/market/search` | `{text}`, 1 KB cap | 200 `{listings: [{name, symbol, market}]}` | 422 `length`; 429 `wait`; 502 `no_answer` | owner |
| `POST /api/market/followed` | `{symbol}` | 201, one item as above | 409 `held`, `followed`, `full`, `search_again`; 422 `no_price`; 429 `wait`; 502 `no_answer` | owner |
| `DELETE /api/market/followed/{id}?confirm=true` | none | 204 | 400 without `confirm`; 404 | owner |

Search is a POST so the typed text stays out of access logs. An old price has `amount` null and a reason, by S501's age limit.
S402's guard refuses sample-town writes. Money is a decimal string.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `api/market.ts`, `world/marketLogic.ts`, `world/useMarket.ts` | fetch (pending, failed, ready), pure lines, state | none |
| `hud/MarketPanel.tsx`, `data/words/market.ts` | panel and words | none |
| `world/marketParts.ts`, `world/YardBuildings.tsx`, `world/YardScene.tsx` | shapes, drawing, walk boxes | at most 2 draws, 4,000 triangles |
| `world/knockables.ts`, `hud/KnockPlate.tsx`, `WorldPage.tsx`, `plain/PlainPage.tsx` | edits | none |

## Dependencies

- S406-T4 (PR #445) first, as T2 and T3 edit its files. S313-T1 before T4, for a true draw count.
- New libraries, services, settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S109-AC1 | e2e | "S109-AC1: walk up, look in, walk on" | routed real town |
| S109-AC2 | API, e2e | `test_s109_ac2_oslo_and_us_only`; "S109-AC2: rows with no price"; "S109-AC2: a failed search says so" | fake search |
| S109-AC3 | API, e2e | `test_s109_ac3_limits_call_nothing`; "S109-AC3: typing sends nothing" | fake clock |
| S109-AC4 | API, e2e | `test_s109_ac4_follow_stores_all_or_nothing`; "S109-AC4: a stall without a reload" | fake closes |
| S109-AC5 | API | `test_s109_ac5_refusals[case]` | stored rows |
| S109-AC6 | API, e2e | `test_s109_ac6_stop_following`; "S109-AC6: the stall goes" | stored rows |
| S109-AC7 | unit, headless 3D | "S109-AC7: one stall each, mist when no fresh price or no answer"; "S109-AC7: under the caps" | 0, 1, 12; 32 mixed towers with flags |
| S109-AC8 | API | `test_s109_ac8_world_unchanged` | the test town |
| S109-AC9 | integration | `test_s109_ac9_weekday_run` | fake source counting calls |
| S109-AC10 | API, unit | `test_s109_ac10_followed_then_held`; "S109-AC10: no stall for a held one" | upload |
| S109-AC11 | unit, e2e | `test_s109_ac11_hostile_rows`; "S109-AC11: markup shows as text" | hostile rows |
| S109-AC12 | API, e2e | `test_s109_ac12_closed_and_quiet`; "S109-AC12: no marketplace in practice" | every outcome |
| S109-AC13 | e2e | "S109-AC13: Plain view, keys and phone" | routed |
| S109-AC15 | API | `test_s109_ac15_follow_presses_are_limited_too` | fake clock |
| S109-AC14 | manual | `evidence.md` | no names written |

No test calls out.

## Reviewers this plan needs

`constitution-auditor`, `spec-checker`, `economy-checker` (T5: the formatter), `player-checker` (T4 to T6), `truth-checker`.

## Rollback

Revert the task PRs newest first. `followed` stays, unread. Prices stay.

## Risks and open questions

- Yahoo's terms for its search are not read (register: unknown). Same standing as S406.
- S104, S108, S110 and S905 edit the same screens: each task merges `main` first.
