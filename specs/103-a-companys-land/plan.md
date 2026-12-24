# S103 plan: Walk into a company's land

| | |
|---|---|
| Spec | `specs/103-a-companys-land/specification.md`, rev 2 |
| Spec issue | #428 |

## In plain words

The land is a second scene in the same 3D window. It reuses the yard's tower, cart, plants and sky; only the wall stone and gate are new, so no new model is downloaded. It shows what the game already knows.

Until your yearly reports are read, most stones stand in haze. The door stays shut on the live app until your phone's yard numbers are in.

Biggest risk: a phone may stutter as the scene changes. Undo: revert; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, PX player-experience, 3D 3d-world) |
|---|---|---|---|---|
| 1 | One `Canvas`; `WorldPage` draws `YardScene` or a lazy `world/land/LandScene.tsx` in it, each with its own `Walker`; `CameraRig` is keyed by place. `SkyDome` and `YardGround` dispose their shapes | A second `Canvas` per land | Keeps the start guard and S312's work | 3D 24 |
| 2 | Pure `world/land/placeMove.ts`, from Aladdin's reducer in `reuse-parts/frontend/src/engine/places/areaMachine.ts`, cut to two places: `idle`, `fadingOut` (350 ms), `loading`, `fadingIn` (450 ms); `enter(id)`, `leave`, `ready`, `fail`, `skip`, `gone`. `instant` under reduced or unknown motion. `ready` is the new scene's second frame, inside Suspense. The Plain view moves with `instant` | `useState` | Presses never stack | 3D 25, 31, 32 |
| 3 | `world/land/useLand.ts` holds the move, its timers, and the yard's hero spot, heading and view; it puts them back on `leave`, `fail` and `gone`. A failed answer, or one without the id, is `gone` | Spawn before the tower's door | "Where he stood" is always a free spot | C8 |
| 4 | `places/holding-land/plan.ts`, metres: 32 square, wall 1.2 high; spawn (0, 10); keep (0, -10); stone (-3.6, 0), 1.2 by 0.8; cart (3.6, 1); gate on the south edge (0, 16), two posts 1.4 high, no arch, the drawn wall open between them, so the hero stays in view. A test holds spots over 4 m apart and over 2 m from the spawn, so one plate at most and none at arrival | 40 m, as the yard | Short walks | 3D 30 |
| 5 | The land's start view: tilt 0.2 rad, S310's distance rule. `resetView` takes a start tilt, default unchanged. A pure `inView` test proves AC14 at the three screens: a desktop frame reaches 11.5 m at the keep; the tallest is 9 m, 10.4 m with S104's pole | The yard's 0.45 rad | At 0.45 a great keep's top is cut off | 3D 46 |
| 6 | The keep is `<Towers placed={[tower at 0, 0]}>` in a group scaled 1.5, with S104's and S108's marks in the same group once merged. A `PlacedTower` with 1.5 times the side goes to the unchanged `knockTarget`, so K opens the same card; `knockCard` gets `onCart` false | A new keep mesh | One look per wall word | C2, ET-2 |
| 7 | `world/land/wallStone.ts`, pure (`places/` may not import `world/`): a wall word to `{kind: "ladder", rung}` (0 to 4), `"bare"` or `"haze"`, with parts for `WallStone.tsx`: five courses in the `WALL_LOOKS` colours, crowned by `towerShape`'s battlements, and a plank 0.5 m proud at the rung. `StaticBatch` with `rebuildKey` id and word | A text sign | Shape says it, not colour | 3D 20, 22, 36 |
| 8 | The order sits in `wallStone.ts`; a test reads `WALL_TIERS` from `backend/app/engine/tables/world_rules_v1.py` and fails if they differ | Send the order in the answer | The test catches drift | ET-2 |
| 9 | `MrMarket` takes an optional spot. Look is `knownMood(tower.mood.value)`; words are `slateFor`. `CartSlate` shows only next to the cart; optional `keyed` adds "(K)" and the key on desktop | A new slate | Same words | C2, PX 13 |
| 10 | `hud/SpotPlate.tsx` (stone, gate) and `hud/StoneCard.tsx`; `world/land/landLogic.ts` picks the nearest spot and writes card and Plain lines. K reuses `isKnockKey`. `TowerCard`'s `extra` becomes a list, so Pip has both buttons | One component per spot | One action per spot | PX 12, 13, 15 |
| 11 | Words: `places/holding-land/words.ts`. Wall words come from `knockWords.walls`; the source shows only in the Plain view | A line on the card | A short card | PX 17, 19 |
| 12 | `plain/LandPlain.tsx`; the land id lives only in `useLand`, so both views agree, with 3D or without. `TownPlain` rows gain an id | A route per land | No id in the address | PX 32, C9 |
| 13 | `world/landsOpen.ts`: `YARD_MEASURED = false`; open when it is true or `MODE` is not `production`. A test reads `docs/3d/perf-table.md` and fails if the constant is true while the file or two yard phone runs of 30 or more are missing | A server setting | Checked | 3D 4, C10 |
| 14 | Test hook: `place` becomes a getter; `memory()` gives geometry and texture counts. S301-AC8's key test and `registry.test.ts` change with it | None | Ids, counts | 3D 43, 48 |
| 15 | `world/land/LandGuard.tsx`, an error boundary round the lazy scene, calls `fail`. The line is a `role="status"`, gone at the next move | The start guard | That ends in the Plain view | 3D 26 |
| 16 | `LiveName`'s "said once" memory resets when the place changes | Leave it | Each is an arrival | PX 27 |
| 17 | T4 moves the yard's HUD to `world/YardHud.tsx`; hooks stay in `WorldPage`. On a land `NearWatch`, `TowerReason`, the guide and the day's card are not mounted; `useWhatChanged` keeps its inputs | A longer file | Four specs add lines there | 3D 40 |

## Data

None.

## API contracts

None.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| Land scene | Sky, ground, wall, horizon, about 12 plants and props, Pip's stall; keep, stone, cart, gate, hero | Estimate 35 to 45 draws, not measured; limits 120 and 80 in `perf/budgets.json` |
| Model files | None new; `Dressing` takes its pieces, whose type moves to `engine/assets/` | 0 bytes |
| Registry | `holding-land`, with its Plain view | entry exists |

## Dependencies

- Needs S107, S101, S302, S307. T10 waits for S312-T7 (Faiz's phone numbers).
- S104, S108, S312 and S905 edit the same screens: the second to merge merges `main` in. T5 adds S104's and S108's marks if merged.

## Test plan

| AC | Level | Test name (prefix `S103-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest; e2e | "four phases, second press ignored"; "skip and instant"; "Go in lands"; "Pip has both buttons"; "reduced motion cuts and names" | sample town |
| AC2 | Vitest; e2e | "leave restores spot, heading and view"; "gate and Go out lead home, focus on Knock" | sample town |
| AC14 | Vitest; e2e | "all in view at three screens, for every size"; "the yard's look"; "stall only on Pip's"; "the door opens the same card" | every size and wall |
| AC4 | Vitest; headless 3D | "every wall word, null and an unknown word"; "the order is the server's"; three screenshots | sample town |
| AC5 | Vitest; e2e | "card lines for each wall"; "K, click and tap open it" | sample town |
| AC6 | Vitest; e2e | "the pose is the company's mood"; "no price before the cart"; "K opens the worth panel, walking away closes it"; "the yard unchanged" | sample town |
| AC7 | e2e | "three lands: no request, no storage key" | demo stack |
| AC8 | e2e | "no new model file, inside the budget on both tiers"; "ten visits, memory flat" (nightly) | demo stack |
| AC9 | Vitest; e2e | "fail and gone return to the spot"; "a blocked scene file, or an answer without the company, leads home with the line"; "a lost picture redraws the land" | mocked answer |
| AC10 | Vitest; e2e | "each sample tower's rows hold the card's words"; "no price before Weigh it"; "Its land and back, with WebGL off" | sample town |
| AC15 | Vitest; e2e | "words pass the lint and the caps"; "keyboard only"; "390 x 844 by touch"; "each arrival is said once" | demo stack |
| AC12 | Vitest | "closed until the table has both runs, and closed shows no button" | the table |
| AC13 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `spec-checker`; `player-checker` on T4 to T10.

## Rollback

Revert the task PRs, or set `YARD_MEASURED` to false.

## Risks and open questions

- The lazy scene is fetched when a tower card opens (3D 24).
