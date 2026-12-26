# S111 plan: The storm bell

| | |
|---|---|
| Spec | `specs/111-storm-bell/specification.md`, rev 1 |
| Spec issue | #510 |

## In plain words

The server works out each tower's price after a 20, 35 and 50 percent fall, from the prices it already has. The yard gets a
bell made of plain shapes. A storm turns down the light, darkens the sky and lets rain fall; nothing else in the yard
is touched. It works in the practice town too, so you can ring it before your real prices arrive. Undo: revert the pull request.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Pure `engine/world_rules/storm_v1.py`: `storm_price(price, fall)` is price times one less the fall, exact decimals, rounded half to even at two places, four when today's price is under 1 (a 1.20 falls to 0.78). A price of zero or less, or not finite, gives none. Nor does one too small for the places shown: never 0.0000. The falls 0.20, 0.35 and 0.50 stand in `engine/tables/storm_v1.py` | Work it out in the browser | Rule 1: shown money comes from tested server code. Three round falls, chosen in the spec | 1, 3 |
| 2 | One read-only route, `GET /api/storm`, answers all three falls at once, through the same `get_world_source` seam as the world | Fields in the world answer; a route for each fall | The world answer feeds the frozen nightly frame. One answer makes changing the fall instant | 3, 8 |
| 3 | The route builds the world with `build_world` and takes each tower's price fact from it, so a price is fresh here exactly when it is fresh in the world | Read prices again | One rule for "fresh"; practice and real alike | 2 |
| 4 | The five groups come from the wall word already in the world answer, by pure `world/stormLogic.ts`: basalt, granite; brick; timber, rotted; not_applicable; anything else, a new word too, is "Nobody knows" | Group on the server | Mapping a word to a shelf is not a number; unknown is the default | 2, 8 |
| 5 | The names say "Strong walls" and "Weak walls", not who owes: a bank's walls are judged by its own capital, not its debt | "Owes little" | True for banks as well | 2 |
| 6 | The bell is a part list in `world/bellParts.ts`: two posts, a beam and a bell, about 200 triangles, joined to the yard's shared solid batch by `joinShapes`. Place in `plan.ts`: (4.4, 3.0), right of the path behind the cart, footprint 1.2 by 0.8 m, in `dressing.ts`'s clear places so no tuft stands in it | A pack model | No new draw in the real town, one in practice; no file | 8 |
| 7 | The storm's look is data in `world/stormLook.ts`: sky colours, light strengths and a 0 to 1 amount eased over 0.8 s. `Daylight` and `SkyDome` each ease to it when the yard says there is a storm; at 0 they give exactly today's values, which a test compares | A second sky | No new draw; the clear sky cannot drift | 8 |
| 8 | Rain is one instanced batch of 220 thin streaks round the camera, `world/Rain.tsx`, mounted only in a storm, moved by one matrix write a frame, registered with the loop counter. Not mounted under reduced motion | Particles from a texture | One draw, 440 triangles, no file | 8 |
| 9 | State lives in `world/useStorm.ts`: null, open, or one of the falls; asked for at each ring, so no old price shows as fresh. `hud/StormPanel.tsx` uses `useModal`; the hero stands still and the yard is not dimmed, so the rain shows round it; on a phone it takes the lower half | A full-screen panel | The storm must be seen while he reads | 8 |
| 10 | The plate's list from S314 decision 5 takes the bell as one more kind | A key of its own | One plate, one key | 8 |

## Data

none. The unused `storm_drills` model from the starter kit stays unused and uncreated.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/storm` | none | 200 `{rules_version: "storm_v1", as_of, falls: ["0.20","0.35","0.50"], towers: [{id, currency, price, as_of, after: ["64.00","52.00","40.00"], reason}]}`; the first `as_of` is the judged day, each tower's is its price's; an unpriced tower has nulls with its reason; towers in the world's order | 500 `{error}`, logged by type only | owner |

Money is decimal strings; `price` keeps all its stored places, at least two. `Cache-Control: no-store`.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `world/bellParts.ts`, `plan.ts`, `useBuildings.ts` | the bell in the shared batch | 0 draws real, 1 practice; 200 triangles |
| `world/stormLook.ts`, `Daylight.tsx`, `SkyDome.tsx` | darker by an amount | none |
| `world/Rain.tsx` | in a storm only | 1 draw, 440 triangles |
| `hud/StormPanel.tsx`, `hud/storm.css`, `data/words/storm.ts` | panel and words | none |
| `api/storm.ts`, `world/stormLogic.ts`, `world/useStorm.ts` | fetch, groups, state; wired in S314 decision 8's hook file and passed by `WorldPage.tsx` and `PlaceScene.tsx` | none |

## Dependencies

- S314 before T2: the list of things to stand by. It touches the yard's page, so its PR follows S314's.
- New libraries, services, settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S111-AC1 | unit, e2e | "S111-AC1: the bell and its plate" | yard plan; practice town |
| S111-AC2 | unit, e2e | "S111-AC2: he chooses the fall" | practice town |
| S111-AC3 | unit, headless 3D | "S111-AC3: the sky darkens and no tower moves" | tower parts before and in a storm; reduced motion |
| S111-AC4 | unit, e2e | "S111-AC4: five groups by wall" | every wall word and an unheard-of one |
| S111-AC5 | unit, API | `test_s111_ac5_...` | the spec's three prices; old, missing, future, 0, -1 |
| S111-AC6 | e2e | "S111-AC6: the storm ends" | Esc, button |
| S111-AC7 | unit, API | "S111-AC7: no push, no score" | words file, route's fields, no write |
| S111-AC8 | unit | "S111-AC8: it says what it leaves out" | words file |
| S111-AC9 | unit, e2e | "S111-AC9: no prices, still a storm" | route refused; no towers |
| S111-AC10 | e2e | "S111-AC10: under the caps in a storm" | fullest yards |
| S111-AC11 | e2e | "S111-AC11: Plain view, keys and phone" | 390 x 844 |
| S111-AC12 | manual | look-and-judge | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `economy-checker` (the storm price), `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Revert the pull request. Nothing is stored.

## Risks and open questions

- Freeze lines for the two storm files go in the PR body for Faiz to add.
- Phone draws: 45 is the cap, and the rain takes one. T3 measures first; if it does not fit, the rain joins the
  phone only when a draw is freed, and the darker sky stands alone there (a spec revision).
