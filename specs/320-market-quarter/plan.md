# S320 plan: The Market Quarter

| | |
|---|---|
| Spec | `specs/320-market-quarter/specification.md`, rev 1 |
| Spec issue | #561 |

## In plain words

The Quarter is fetched only when you press "Go in" at the arch. Its lane, goods and house are Aladdin's; the stalls are
your yard's own, twice as large. The step between places, which today knows only your companies' lands, learns to lead
anywhere. The lands stay shut. Stalls leave the courtyard; the marketplace hall stays, so you still follow companies
there. The biggest risk is that the lane feels empty with two stalls: only your walk can tell. One switch puts it all back.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | One shared move, made here because S320 is built before S321. `land/placeMove.ts` becomes `world/move/placeMove.ts`; its state holds a typed key (`land:<id>`, `market-quarter`, later a room), null for the town. Timers, skip and put-back go from `useLand.ts` to `world/move/usePlaceMove.ts` | A second mover | Two could stack fades | 8 |
| 2 | Pure `world/move/doors.ts` says which key may be entered. A land asks `LANDS_OPEN` only; the Quarter asks its switch and that the courtyard shows. | One "places open" flag | No land opens: S103-AC12's test gains a case | |
| 3 | Any move first closes the open panel, so a storm ends (S111-AC6); the Quarter takes none | Storm goes along | AC4 | |
| 4 | Twelve stalls are S109's part list, built once at the origin, doubled, turned a quarter, joined in one mesh. Each is about 2.2 by 1.8 m; Aladdin's 2.6 by 2.2 | Aladdin's stall file | One look for board and mist | 2 |
| 5 | Goods, boardwalk, banners and house are Aladdin's file cut to 14 pieces: no gold, silver or coins | Whole file | AC5; smaller | 7 |
| 6 | Names share one painted sheet, one draw: `world/plateSheet.ts`, made here or by S322, whichever lands first. A pure function cuts long ones | A label each | Budget | |
| 7 | The lane changes only when the panel closes; a hero then inside a stall is first set down beside it | At once | His stall going would shut the panel (AC10) | |
| 8 | He walks inside S319's outer edge, here radius 44 | Aladdin's square | AC4 | |
| 9 | No early fetch, unlike a land | Fetch by the arch | AC3 | |
| 10 | "Where the courtyard shows" means it is the chosen place, with or without WebGL. If the yard stands in (S319-AC11), stalls and words are the yard's | By device | The message stays true | 2 |
| 11 | Switch: `QUARTER_OPEN` in `world/quarterOpen.ts` | A setting | One line | |

## Data

none. `GET /api/market` as today.

## API contracts

none.

## Frontend and 3D

Aladdin paths, all checked at 7ced1af, start at `frontend/src/game3d/` unless said.

| Item | Change | From Aladdin |
|---|---|---|
| `places/market-quarter/plan.ts` | lane, rows, mist gap, banners, house, road back, solids, speed path | `quarterPlan.ts`, without its price order |
| `places/market-quarter/goods.ts` | four sets, picked by company id | `quarterPlan.ts` (`GOODS_SETS`), `streetPlan.ts` (`stableIndex`) |
| `places/market-quarter/words.ts` | words | new |
| `world/quarter/stalls.ts` | S109's `stallsOf`: priced first, then the rest, both by name; cut names; plate lines from S109's `priceParts` | |
| `world/quarter/QuarterScene.tsx` | own lazy file | rewrite of `MarketQuarter.tsx` |
| `world/courtyard/QuarterArch.tsx` | at 29 east, 8 south; two round posts | rewrite of `QuarterArch.tsx` |
| `world/move/PlaceHud.tsx`, `plain/QuarterPlain.tsx` | plates; Plain view | |
| `world/marketParts.ts` | hall and stalls apart | |
| `hud/MarketPanel.tsx` | start on a row; the Follow line for the place shown | |
| `public/models/market-quarter.glb` | cut file | `frontend/public/models/market-quarter.glb`, by a new script after `scripts/pack-holdings.mjs` |
| `places/registry.ts`, `perf/budgets.json` | entry "market-quarter" | |

The file is CC0: KayKit Hexagon, Dungeon, Resource and RPG Tools packs, licence texts already here. It passes S319's
`import-pack.mjs` and gets its `CREDITS.md` and `docs/compliance/asset-licences.md` rows. The colour audit, run on
Aladdin's file, reads 0 or 1 % red for kept pieces, 8 % for the open crate, the limit; no green.

`WorldPage.tsx` stays under 300 lines: S319-T2 empties it first; this adds at most 12, through `PlaceHud`, `useReach` and
`PlaceScene`.

**The arch fits.** Its middle is about 12.6 m from the nearest tower place's and 13 m from the hall's. T5 checks all 32.

**Speed path.** S319-T7 gives the check a path for each place. Here: from arrival 10 s north, 10 s back, 5 s north, 5 s
back, which fills its 30 seconds.

**Budget.** From file headers and plans; an estimate. Goods cast no shadow (3D rule 9).

| Part | Triangles |
|---|---|
| Twelve stalls, 156 each | 1,900 |
| Goods, all twelve the heaviest set (2,912) | 35,000 |
| Boardwalk, 30 tiles | 8,200 |
| Banners, house, signs, mist | 2,200 |
| Hero | 4,000 |
| Hills and trees beyond the edge | 10,000 |
| Shadows of stalls, banners, house, hero | 7,700 |
| **Total of 200,000** | **about 69,000** |

Draws: about 30 of 150. Models: hero 0.56 MB, horizon 0.35, market about 0.5 (0.75 uncut): about 1.4 of 3 MB. Script: about 10 kB
more. The courtyard gains two draws and 200 triangles for the arch, and loses the stalls' 1,900.

`budgets.json`: `draws` 150, `triangles` 200000, `bytes` 3145728 on a desktop. The unused phone column repeats
the standard's 100, 100000 and 2097152. S320's test fails above the limit itself, not at 1.5 times it.

## Older criteria that change

Each is the old text with this change, made in the code PR; tests that name an old ID are renamed there.

| Old | New | Change |
|---|---|---|
| S109-AC4 | S109-AC17 | the stall stands in the yard or, where there is a courtyard, in the Quarter, once the panel closes |
| S109-AC7 | S109-AC18 | "when the yard is drawn" becomes "the yard, or the Quarter"; in a courtyard the hall stands alone, in mist with no answer |
| S319-AC9 | S319-AC16 | "twelve stalls" becomes "the arch" |
| S319-AC12 | S319-AC17 | "twelve stalls" becomes "the arch" |

Where a spec names an old ID, read its successor.

## Dependencies

- First: S319-T8 on `main`; before the shared screen files (T3 on), S319-T11 too.
- S321 waits for this PR: it uses the move. If Faiz swaps the order, T3 moves to S321.
- New libraries, settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S320-AC1 | unit, e2e | "S320-AC1: the arch" | 32 towers; yard on each device |
| S320-AC2 | unit | "S320-AC2: what the arch says" | none, one, three, unread |
| S320-AC3 | unit, e2e | "S320-AC3: in and out" | requests recorded; a reload inside |
| S320-AC4 | unit, headless 3D | "S320-AC4: Aladdin's lane" | flood fill, every mix of twelve; storm running |
| S320-AC5 | unit | "S320-AC5: stalls and goods" | each split of 0 to 12; same list, other prices |
| S320-AC6 | unit, headless 3D | "S320-AC6: the quiet stretch" | none, some, all without a price |
| S320-AC7 | unit, e2e | "S320-AC7: what a stall says" | Pip's Lemonade; a 300-letter name |
| S320-AC9 | unit, e2e | "S320-AC9: nothing shows twice" | both places, one list |
| S320-AC10 | unit, e2e | "S320-AC10: following and stopping" | stop at the last stall; a row that moves onto him |
| S320-AC11 | unit, e2e | "S320-AC11: empty, unread" | none, held answer, 500 |
| S320-AC12 | e2e | "S320-AC12: failure leads home" | blocked script, then file |
| S320-AC13 | unit, e2e | "S320-AC13: Plain view, keys, reader" | WebGL off; words counted as S109-AC13 does |
| S320-AC14 | headless 3D, e2e | "S320-AC14: budget" | twelve: priced, not, mixed; ten visits |
| S320-AC15, AC16 | manual | look-and-judge | deployed app |

Tests use S319's made-up real town, `?at=x,z` and, for older stall tests, `?place=yard`. New browser
tests aim for 3 minutes in all; a shard past 7 means one more, with Faiz's click.

## Reviewers this plan needs

`constitution-auditor`, `player-checker`, `economy-checker` (price lines, the count), `spec-checker`,
`truth-checker`.

## Rollback

Set `QUARTER_OPEN` to false: no arch, and the stalls stand in the courtyard again. T10 tests both ways. Nothing is stored.

## Risks

- Moving `useLand` can break S103, though lands are shut in the code. Its tests stay, unchanged but for imports.
- S319 may land with other names than its plan; T1 reads `main` first.
- S322's worker and S323's scenes must clear the arch.
