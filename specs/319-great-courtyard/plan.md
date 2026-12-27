# S319 plan: The great courtyard

| | |
|---|---|
| Spec | `specs/319-great-courtyard/specification.md`, rev 1 |
| Spec issue | #560 (decision #563) |

## In plain words

The courtyard is a new place, fetched only by a computer with your real town. Your towers, Mr Market, the bell and the
people are today's own, put in new spots, so they say the same there. You get it in two steps: first walls,
castle, towers and helpers, all working; then river, fields, trees and houses. The biggest risk is speed on your computer:
only your check can tell. The way back is one switch that sends computers to the small yard.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Pure `world/placeChoice.ts` picks waiting, yard or courtyard from tier, answer, code and switch. Asked again after an upload | Choose once | A real town can arrive mid-visit | 8 |
| 2 | `WorldPage.tsx` (265 of 300 lines on `main`) first gives its canvas to `WorldCanvas.tsx`, its choice to `useTownPlace.ts` | | Room | 8 |
| 3 | Positions become data: type `TownSpots` in `engine/place/townSpots.ts` (arrival, cart, bell, market, stalls, library, people, towers). `yardPlan` and `courtyardPlan` each fill one. Every reader of `yardPlan` in `world/` takes it as an argument; constants (`BELL_SHAPE`, `MARKET`, `LIBRARY`, `HOME`, `PEOPLE`) become functions of it. `places/courtyard` imports no other place; `world/` adds people's ids and words | Copies | One truth | 2, 8 |
| 4 | Towers and marks draw inside one group of scale 2, given positions divided by 2. Footprints and solids are doubled in the layout; reach stays 2 m from the edge | Doubled numbers in each file | As the land's keep does; every mark doubles untouched | 2 |
| 5 | The land's keep stays 1.5 times the yard's tower: S103-AC14 holds, unrevised. | Three times | Its view is tested at 1.5; lands are shut in the live build | |
| 6 | The mover knows only square-on boxes. It gains a turned box (29 wall pieces), a disc (trunks, rocks, corner towers) and one outer edge (radius 104). River, fields and lane are drawn only | A physics engine | Same circle, same step | 8 |
| 7 | Cart, bell and people stand as in the yard, moved 26 m south: all within 15 m. The hall takes AC6's place, stalls with it. The bookcase turns a quarter, so its box stays square | New places | Known to fit | |
| 8 | The sun's shadow box (48 m, 1024) follows the hero in whole shadow dots, its lamp 60 m off; the yard's stays fixed | A larger box | Sharp, steady, clears the castle | |
| 9 | Far plane 320 m here, 200 m in the yard: from radius 104 the far mountains end about 280 m away. Flat ground layers use depth offsets, not height | One value | Nothing cut, no flicker | |
| 10 | Switch: `COURTYARD_OPEN` in `world/courtyardOpen.ts` | A server setting | One line | |

"Yard" in S103-AC2 and S110-AC2 means the courtyard on a computer with the real town. Both hold, unrevised.

## Data

none.

## API contracts

none.

## Frontend and 3D

Aladdin paths start at `frontend/`, checked at 7ced1af.

| Item | Change | From Aladdin |
|---|---|---|
| `places/courtyard/plan.ts` | walls, castle (25 m north, where Aladdin's model stands), 32 tower places, spots | `src/game3d/layout.ts`; rings from `src/game3d/outdoorPlan.ts`; sizes from `src/game3d/keepModelsLogic.ts` |
| `places/courtyard/country.ts` | road, lane, river, four fields | `src/game3d/countrysideLogic.ts`, without its Siege Field |
| `places/courtyard/trees.ts` | trees, rocks, hills, mountains, plants | `src/game3d/horizonPieces.ts`, `src/game3d/meadowPlantsLogic.ts` |
| `places/courtyard/village.ts`, `words.ts` | seven houses, their lines | `src/game3d/townPlan.ts`; words new |
| `world/courtyard/CourtyardScene.tsx` | own lazy file, as `LandScene.tsx` | rewrite of `src/game3d/Courtyard.tsx`, `Countryside.tsx`, `Village.tsx` |
| `public/models/keep.glb` | castle, corner towers | `public/models/keep.glb`, flags cut |
| `public/models/village.glb` | five of 13 buildings, colours in vertices | `public/models/town-buildings.glb`, flags cut |
| `scripts/assets/import-pack.mjs` | 3D rule 10's licence gate, missing here | `../scripts/import-pack.mjs` |
| `places/registry.ts` | entry "courtyard" | |

Both are CC0: the Hexagon licence text is here, `LICENSE-KayKit-Medieval-Builder.txt` comes along. Each gets
its `CREDITS.md` and `docs/compliance/asset-licences.md` rows. The colour audit of both originals reads 0 % red and green.
Aladdin's castles and corner towers fly small flags: a pack script cuts them (AC8).

**Budget.** From GLB headers and Aladdin's plans; shadows count twice. An estimate, not a scene count.

| Part | Triangles |
|---|---|
| Yard's fullest cap (100,000, heaviest cart included) less its scenery | 50,000 |
| Castle 5,659, four corner towers 9,672, walls 348, with shadows | 31,400 |
| Hills, mountains, trees 24,200; plants 21,400 | 45,600 |
| Seven houses 13,492, with shadows | 27,000 |
| Ground, river, fields, props | 4,500 |
| **Total of 200,000** | **about 158,500** |

Draws: 42 in the fullest yard (S314's count), about 10 more, one for rain: about 55 of 150. One batch per file.
Models: 1.91 MB in the first step, about 2.4 in the second, without the yard's stall file. Script: 353.8 kB of 500 today,
about 10 more.

## Older criteria that change for computers

Each is the old text with this change, made in the first visible PR.

| Old | New | Change |
|---|---|---|
| S201-AC1 | S201-AC27 | it opens S319-AC1's place |
| S301-AC7, AC11 | S301-AC14, AC15 | the Plain view shows S319-AC1's name |
| S301-AC1 | S301-AC13 | the root opens the place S319-AC1 names, and its name shows |
| S302-AC1, AC7 | S302-AC11, AC13 | "the yard" becomes "the yard or the courtyard" |
| S302-AC6 | S302-AC12 | while pending, a phone walks the yard; a computer shows S319-AC1's line |
| S303-AC7 | S303-AC12 | shapes draw at once when the place's code is there |
| S309-AC7 (S318's) | S309-AC8 | the same sky and sun over yard and courtyard |
| S111-AC1 | S111-AC13 | one fixed place in the yard, one in the courtyard |
| S312-AC7 | S312-AC10 | one fixed path for each place |
| S314-AC1, AC2 | S314-AC9, AC10 | fixed places in each; clear of that place's plan |

Elsewhere, what older criteria say of controls, cards, panels, guide, sound and light in the yard holds in the courtyard too.
Yard sizes, positions, scenery and caps stay the small yard's; S319-AC12 caps the courtyard.

## Dependencies

- First: S317 (PR #559), then S318: both change `Towers.tsx` or `Daylight.tsx`. No stacking.
- New libraries, settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S319-AC1 | unit, e2e | "S319-AC1: who gets the courtyard" | tier, answer, code, switch; requests recorded |
| S319-AC2 | unit, headless 3D | "S319-AC2: Aladdin's walls" | plan; view with 4 towers |
| S319-AC3 | unit, headless 3D | "S319-AC3: country outside" | plan twice; walks to the edge |
| S319-AC4 | unit | "S319-AC4: where towers stand" | 1, 18, 32, 40 |
| S319-AC5 | unit, e2e, headless 3D | "S319-AC5: every fact as before" | one answer, with unknown and stale, in both; S318's pairs |
| S319-AC6 | unit, e2e | "S319-AC6: helpers come along" | distances; each opened |
| S319-AC7 | unit, e2e | "S319-AC7: the village" | seven houses |
| S319-AC8 | unit | "S319-AC8: scenery is no fact" | files; two answers |
| S319-AC9 | unit | "S319-AC9: nothing in the way" | flood fill, 32 towers, twelve stalls |
| S319-AC11 | e2e | "S319-AC11: failure never shuts him out" | held, blocked files and code |
| S319-AC12 | headless 3D, e2e | "S319-AC12: budget" | fullest town, clear and storm |
| S319-AC13 | e2e | "S319-AC13: Plain view, keys, reader" | |
| S319-AC14, AC15 | manual | look-and-judge | deployed app |

Fifteen test files serve a made-up "real" town: they add
`?place=yard`, read in test builds only. New courtyard tests serve that town without it, as live. `?at=x,z`, also test builds only, starts the hero near a thing.

CI's browser step stops at 8 minutes and is nearly full; PR #559 brings ten shards. New tests share page loads,
aiming for 5 minutes in all. A shard past 7 minutes means one more shard, with Faiz's click.

## Reviewers this plan needs

`constitution-auditor`, `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Set `COURTYARD_OPEN` to false: computers open the yard; T7 tests it. Nothing is stored.

## Risks

- Towers 27 and 28 leave their ring's radius (AC4): at 29 m their doubled rings would touch their neighbours' (S112-AC5).
- The south opening is Aladdin's: about 31 m wide, not a narrow gate.
- Tall solids are named for the camera (`engine/camera/cameraClear.ts`, S310-AC13), S321's rooms too.
