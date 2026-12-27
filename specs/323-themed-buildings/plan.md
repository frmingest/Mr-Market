# S323 plan: Each tower shows its business

| | |
|---|---|
| Spec | `specs/323-themed-buildings/specification.md`, rev 1 |
| Spec issue | #582 |

## In plain words

First the words: each tower's card gets a button that names its business, such as "Consumer Staples". Press it to change it. That
needs no courtyard, so work can start now. Then the scenes: once the courtyard and its village are in, nine kinds of small
scene stand beside your towers.

The weekend run asks Yahoo for each company's business. Your pick always wins. Both are kept in their own table, so no
wall, price or size can change. That run is not set up on Railway yet. Until it is, every card says
"Business unknown" and a small "?" stone stands by the tower, unless you pick.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Own table `businesses`, one row for each company | Fill `companies.sector` | S407-AC3 and the returns record read that column; filling it would move facts | 1, 2 |
| 2 | Own routes, not part of `/api/world` | A field in the world answer | The nightly frame stays the same byte for byte | 3 |
| 3 | Yahoo's names go through a fixed table, `engine/tables/businesses_v1.py`, exact match only | Match loosely | Never guessed; received text goes no further | 2, 5 |
| 4 | The lookup is the weekend job's last step, with its own company list, save and catch | First, or inside the reports loop | A rate limit cannot harm the splits. It runs when Newsweb fails, and covers US holdings, which that loop leaves out | |
| 5 | One row holds lookup and pick side by side | Pick overwrites | "Use the looked-up one" has something to go back to | |
| 6 | The server says what is "old": looked up over 400 days ago, never a pick | The browser's clock | Tested | 1 |
| 7 | Scene places are fixed data, proved by a test | Work them out while drawing | A scene never jumps | 8 |
| 8 | Windmill body, desk and scales are our own simple parts; the rest is cut from Aladdin's files | Only Aladdin's | His mill does not cut below 1,117 triangles; his packs hold no scales | |

## Data

Migration 0012, or the next free number, tested up, down, up. Down drops the table and the picks in it.

| Column | Meaning |
|---|---|
| `id`, `company_id` | one row for each company |
| `looked_up`, `source`, `looked_up_on` | all set or all empty |
| `picked`, `picked_on` | both set or both empty |

Values are the twelve names in `engine/sectors.py`. Its kind in S905's `my_data/kinds.py` is `mine`. `copy_reader.py` refuses a copy with another name, or with Diversified Fund as looked up. The copy's format
number stays; an older copy without the table gives no businesses.

## The lookup

`providers/yfinance_business.py` follows `yfinance_search.py`: it never raises, and returns a name, nothing, or a failure's type.
It reads only the `sector` field of yfinance's `Ticker(symbol).info`. One lookup may send up to three small requests, all
with the price symbol only.

`jobs/business_step.py` asks for held companies that have a price symbol, are not a fund, have no pick, and have none stored in the last 365
days. After "too many requests" it stops. Its counts join the run's log line. The exit code does not change.

## API contracts

| Route | Request | Response | Errors |
|---|---|---|---|
| `GET /api/businesses` | | `as_of`; `companies`: `id`, `business` or null, `origin` (`picked`, `looked_up`, null), `on`, `old`, `looked_up` | 401; 404 in sample mode |
| `PUT /api/businesses/{company_id}` | `{"business": name}`, or null for "Use the looked-up one" | 200, the company's row | 401; 403 sample; 404 not held; 413; 422 not one of the twelve; 500 not saved |

## Frontend and 3D

Aladdin paths start at `frontend/` unless said, checked at 7ced1af.

| Item | Change | From Aladdin |
|---|---|---|
| `backend/app/engine/tables/businesses_v1.py` | the table | rewrite of `backend/app/domain/ticker_catalogue.py` (repo root) |
| `api/businesses.ts`, `world/useBusinesses.ts` | read and pick, through `useOwnerPanels` | |
| `hud/BusinessLine.tsx`, `hud/BusinessPanel.tsx` | the button; twelve buttons, a press picks | |
| `data/words/business.ts`, `data/words/marks.ts` | words; "How counted?" | |
| `plain/TownPlain.tsx` | the same button | |
| `places/courtyard/businessPatches.ts` | 32 patches | |
| `world/courtyard/BusinessScenes.tsx` | one batch, rebuilt when a business changes | rewrite of the idea in `src/game3d/holdingPieces.ts` |
| `public/models/business-scenes.glb` | nine scenes | `public/models/holding-windmill.glb`, `holding-watermill.glb`, `holding-mine.glb`, `holding-factory.glb`, `holding-stall.glb`, `holding-farm.glb`, `holding-apothecary.glb`, `holding-fountain.glb` |

CC0. Files pass S319's `import-pack.mjs` and the colour audit, with licence texts and rows in `CREDITS.md` and
`docs/compliance/asset-licences.md`. The well's blue water faces are cut out.

**Words on the card.** The button adds two (a third for "old"); "How counted?"
saves two. A card with a returns record stays level, or gains one with "old" or "not read". A bank's or fund's gains two or three. T4 tests it.

**Patches.** Middles in metres from the tower's centre, east then south; the other towers have (3.8, 0) towards the
courtyard's middle, 5, 6, 23 and 24 outwards:

| Towers | West side | East side |
|---|---|---|
| 3, 4 | 3: (-3.8, 0.8) | 4: (3.8, 0.8) |
| 9, 10 | 9: (-3.9, 0.1) | 10: (3.9, 0.1) |
| 21, 22 | 21: (-3.8, 1.1) | 22: (3.8, 1.1) |
| 23, 24 | 0.7 m north | 0.7 m north |
| 25, 26 | 25: (-3.8, 2.3) | 26: (3.8, 2.3) |
| 27, 28 | 28: (-3.8, 1.5) | 27: (3.8, 1.5) |
| 29, 30 | 29: (-4.5, 1.8) | 30: (4.5, 1.8) |

In trials all clear returns squares by 0.08 m, no view hidden. T7 tests it, with arch, village, helpers and
S322's routes.

A patch is solid only when its scene is drawn. No scene casts a shadow.

**Budget.** At most 400 triangles a scene: 32 make 12,800 of 13,000. A trial of all nine kinds gave 106 kB. One draw planned,
four allowed. The file's limit is 0.15 MB.

**S319, S322, S323, and the lamp of S408 (#567):**

- Triangles: 158,500 + 20,500 + 13,000 + 3,000 = about 195,000 of 200,000.
- Draws: 55 + 20 + 4 + 3 = about 82 of 150.
- Models: 2.4 + 0.32 + 0.15 = about 2.87 MB of 3, without the lamp's, not known.

## Older criteria that change

| Old | New | Change |
|---|---|---|
| S407-AC11 | S407-AC17 | "none is looked up" becomes "none is looked up at Newsweb"; Yahoo may be asked for a business |
| S302-AC8 | S302-AC14 | the tower's line gains its business |
| S112-AC6 | S112-AC14 | "How counted?" |
| S112-AC13 | S112-AC15 | "How counted?" |

S905's criteria hold: they cover every kind.

## Dependencies

- Words: none. Scenes: S319-T11 on `main`.
- New libraries, settings: none. One frozen-files line needs Faiz's click.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S323-AC1 | unit, integration | "S323-AC1: looked up at the weekend" | fake source; Oslo and US; 365 and 366 days |
| S323-AC2 | unit, integration | "S323-AC2: never guessed" | the five cases; captured logs |
| S323-AC3 | integration | "S323-AC3: a failed lookup" | one, all, rate limit; Newsweb down |
| S323-AC4 | unit, API | "S323-AC4: no fact moves" | none, then each of the twelve; frame bytes; who imports the table |
| S323-AC5 | API, e2e | "S323-AC5: one pick" | each refusal; a failed save; a pick after a weekend run and an upload |
| S323-AC6 | unit, e2e | "S323-AC6: the card says it" | 400 and 401 days; failed read; words before and after |
| S323-AC7 | unit, e2e | "S323-AC7: nine scenes" | twelve names; unknown, old, waiting, failed; blocked file; yard |
| S323-AC8 | unit | "S323-AC8: no verdict" | two companies; colour audit |
| S323-AC9 | unit, headless 3D | "S323-AC9: tower in sight" | 32 places, nine scenes |
| S323-AC10 | headless 3D, e2e | "S323-AC10: budget" | S319-AC12's town |
| S323-AC12 | unit, e2e | "S323-AC12: Plain view, keys, phone" | |
| S323-AC13 | unit, API | "S323-AC13: copy, delete, bring back" | `copy_v1.json`; a bad name |
| S323-AC14 | look | `constitution-auditor` reads the registers | |
| S323-AC15 | manual | look-and-judge | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `economy-checker`, `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Revert the PR. Undoing the migration loses the picks: save a copy first.

## Risks

- Yahoo may stop giving the field; then businesses stay as they are, or not known.
