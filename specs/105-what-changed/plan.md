# S105 plan: "What changed?" when Mr Market's mood turns

| | |
|---|---|
| Spec | `specs/105-what-changed/specification.md`, rev 1 |
| Spec issue | #173 |

## In plain words

On each yard visit the browser asks the server: since your last look, did the cart's tower turn Gloomy or Giddy? The server compares two nightly snapshots and knows the right answer. A card asks
"What changed?"; your tap shows one result line. Nothing is sent or saved when you answer or close.

Choices for you: the card asks only about the cart's tower of the day; "your last look" is a date kept in
this browser; a fact foggy on both nights counts as unchanged.

Risk: the card names last night's mood; the cart shows today's. Undo: revert; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | The server judges: a pure `engine/world_rules/what_changed_v1.py`, `judge(last, today)`, takes two frame entries (or `None`). It reads each fact's fog flag, not its word, and passes a fog mood to S501's frozen `counts_as_change` as no mood. It returns `counts`, `right` (`price`, `business` or `fog`) and `changed` | A TypeScript copy | One rule path: the mood rule is frozen Python | 1, 2, 8 |
| 2 | In this order: an entry missing, the wall fog in either (S401 draws such a tower as fog), or the returns record fog in one frame only: `fog`. Then any fact that differs, where fog against known differs and fog in both is equal: `business`; a new statement date is a new report. Else `price` | Fog in both is "Can't tell yet"; business before fog | AC4 first, as written. S403's three unmeasured facts are fog every night; else every card is "Can't tell yet" | 2 |
| 3 | `changed` is the first differing fact: wall, returns record, statement date, thesis flag, analysis date, with its key and new word (null when fog). It is null unless `right` is `business` | List every change | AC3: one result line | 2 |
| 4 | Not frozen yet: nothing stores its result. The spec that first stores a result (S102's Book page) freezes it, or a `v2` | Freeze now | Rule 3 freezes what produced a stored result | 3 |
| 5 | `GET /api/what-changed?since=YYYY-MM-DD` reads the newest frame and the frame for `since`, by exact day, through S403's store. It returns `today` (the newest frame's day) and one card per tower whose change counts. No `since`, or `since` not before `today`: no cards. A `since` with no frame: no cards (no mood to compare). No name, price or amount | A route per tower; two frame calls from the browser | One request per load, three queries or fewer; the browser holds no rule | 1, 8, 9 |
| 6 | The card asks only about the cart's tower of the day (S101's `cartTower`); other towers' cards are ignored | The first counted tower in name order | The card speaks for the figure in view (AC10: the cart stays behind it); S101-AC28's one-tower turn stays | 6 |
| 7 | The last look is one browser storage key, `mm.lastLook`: `{ day, slot }`. On each yard load after a 200, `day` becomes `today`. No key: one request without `since`, no card (AC2) | A server table written each visit | A visit stores nothing on the server (S403-US4); no visit count; one date, overwritten | 6, 9 |
| 8 | The right answer's slot is `(slot + 1) mod 3`; no slot: 0. The other two keep the spec's order. `slot` is written when the card opens, never on close or answer | Random order | AC1: a different slot each card, no seed | 8 |
| 9 | The card is an HTML dialog over the canvas, `hud/WhatChangedCard.tsx`. Focus lands on his line; Escape and "Close" return focus. An answer swaps the buttons for the result line. No animation, sound or confetti. It opens after the world answer | A 3D board | One fixed sentence per state; reduced motion needs no branch (AC6) | 6 |
| 10 | Words live in `data/words/whatChanged.ts`: question, buttons, weekdays, result lines. The weekday is the `since` date's UTC weekday, from a pure function | `Intl` with the browser's locale | Words lint judges every string (AC8); no time-zone guess | 6 |
| 11 | Answering sends nothing: clarification 2 (a dated journal line) is still Faiz's. If he says yes, a spec revision adds its criterion and a task | Build the journal now | No write without a criterion; AC7's log stays empty | 8, 11 |
| 12 | Sample mode: the route answers 404 "No snapshots in sample mode" without a table read, and the browser does not call it when the world answer's mode is `sample` | Practice cards | AC2; practice days are S102 | 2 |

## Data

None on the server: no table, field or migration. The browser keeps `mm.lastLook` (`day`, `slot`): one date and a
digit, no holding. `docs/compliance/data-map.md` gains that row in T4.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/what-changed` | `since` (optional, `YYYY-MM-DD`) | 200 `WhatChangedV1`: `today` (date or null when no frame), `since`, `cards` (list of `tower`, `was`, `now`, `right`, `changed` {`fact`, `value`} or null) | 404 "No snapshots in sample mode"; 422 not a date | session |

`Cache-Control: private, no-cache`. The route joins `export_openapi.py`; it writes nothing (S403-AC10's watcher).

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `api/whatChanged.ts` | fetch and shape check; any failure is "no card" | none |
| `world/whatChangedLogic.ts` (+ test) | pure: `cardFor(answer, cartTowerId)`, `slotOrder(slot)`, `resultLine(card, pick)`, `weekday(day)`, last-look read and write through a given storage | none |
| `hud/WhatChangedCard.tsx`, `hud/hud.css` | the dialog; buttons 44 px or more; fits 390 px | none, HTML |
| `world/YardScene.tsx` or `WorldPage.tsx` | mount the card after the world answer | none |
| `data/words/whatChanged.ts` | new words | words lint |
| `engine/testHook/testHook.ts`, `world/hookBridge.ts` | `card(): string` (`none`, `open`, `answered`), no fact | none |

Plain view: the card is HTML text itself. The `/plain` page shows none.

## Dependencies

- Needed first: S501 (on `main`); S403-T1 before T1; S403-T2 and S403-T4 before T2; S101-T3 before T4.
- New libraries or services: none.
- Settings or env vars: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S105-AC1 | unit, e2e | "S105-AC1: the judge counts only S501's six pairs"; "S105-AC1: the right slot moves on"; "S105-AC1: a counted change opens the card with focus on his line" | frame entries; `/api/what-changed` fulfilled |
| S105-AC2 | unit, API, e2e | "S105-AC2: no earlier frame, no counted change or sample mode gives no cards"; "S105-AC2: no card without a counted change" | SQLite frames; sample town |
| S105-AC3 | unit | "S105-AC3: every combination of equal and different facts" | generated pairs |
| S105-AC4 | unit | "S105-AC4: a missing entry, a fog wall or a one-sided returns record is Can't tell yet" (a missing entry never reaches a card: no mood to count) | generated pairs |
| S105-AC5 | unit, e2e | "S105-AC5: no price change in any card string" | pattern test over `whatChanged.ts` |
| S105-AC6 | unit, e2e | "S105-AC6: the judge and card code read no price"; "S105-AC6: answering plays no sound or motion" | source scan of judge, logic, card; audio spy |
| S105-AC7 | e2e | "S105-AC7: closing and answering send nothing" | network log |
| S105-AC8 | unit | "S105-AC8: card words pass the lint and count nothing" | `whatChanged.ts` |
| S105-AC9 | manual | tap counts in `evidence.md` | live, a changed day |
| S105-AC10 | manual | 390 px photo in `evidence.md` | live or demo |
| S105-AC11 | manual | playtester's answer in `evidence.md` | |

## Reviewers this plan needs

`constitution-auditor` (rules 1, 2, 3, 6, 8, 9), `economy-checker` (the judge
decides a right answer), `player-checker` (taps, words, phone, focus), `spec-checker`.

## Rollback

Revert the task PRs. The server stores nothing; a left-over `mm.lastLook` key is ignored.

## Risks and open questions

1. The newest frame is last night's; by day the cart may show another mood than the card's "Now".
2. The last look moves on load: a closed card, or a counted change on another tower, does not come back.
3. When S104 or S505 first measures a fact, fog turns known on every tower; that spec must handle the first night.
4. Clarifications 2 to 4 stay open. This plan follows the recommended answers for 3 and 4 and writes nothing for 2.
