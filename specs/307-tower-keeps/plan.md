# S307 plan: Towers that look like towers

| | |
|---|---|
| Spec | `specs/307-tower-keeps/specification.md`, rev 1 |
| Spec issue | #265 |

## In plain words

A new pure module says how a keep is built from a tower's look and height: plinth, shaft, crown band, battlements
and door, in metres. `Towers.tsx` draws every part kind as one instanced mesh across all towers, with the wall colour
on each instance. A second pure module paints the ground and places the wall-top stones; one small component draws
them. No model file, no library, no word.

Biggest risk: draws. Today towers take one draw per wall look (up to seven with haze); keeps take one per part kind
(up to seven). A throwaway prototype (local only, not in git) counted 33 draws desktop headless with the 30-tower
sample town, against 70; T1's PR measures it for real. Undo:
revert the task PR; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `world/towerShape.ts` (pure): `keepParts(look, height)` gives the plinth (1.6 m side, 0.2 m tall), shaft (1.36 m side, from 0.2 m to the band), crown band (1.5 m side, 0.25 m), battlements (0.3 m cubes) and door (0.46 by 0.7 m, south face). The highest point is the size height for every crown: battlement tops for whole, gapped and broken, the band's top for flat (its shaft is 0.3 m longer). Null for fog | Scale a model per tower; a lathe or cylinder tower | Boxes keep the 1.6 m square collider honest and cost a few triangles | C8, 3D 36 |
| 2 | `crownKind(look)`: basalt, granite, brick give `whole` (8 battlements: four corners, four side middles); timber `gapped` (6, east and west middles gone); rotted `broken` (3 corners: north-west, south-east, south-west); not applicable `flat` (none). A fixed table, no seed | Same crown on all; crown height by tier | A second channel for the wall word (3D 20) without a new height that could be read as size | 3D 20, 36 |
| 3 | Smallest keep: tiny (1.5 m) with battlements leaves a 0.75 m shaft; the door is `min(0.7, shaft - 0.05)` so it never meets the band. Measured in the unit test for all four sizes and four crowns | Shrink battlements on small keeps | One rule; every keep the same build | C8 |
| 4 | `world/Towers.tsx` builds each part kind's geometry once (`BoxGeometry` merged with three's own `mergeGeometries`, plinth and door as one piece with vertex colours) and draws one `InstancedMesh` per kind: shafts (scaled in height per instance), bases, one crown mesh (band plus battlements) per crown kind in use, flat included, and haze: at most 7. Crowns and bases only move, never scale. Wall colour by `setColorAt`, material white with `vertexColors`. A pure `keepBatches(placed)` in `towerShape.ts` groups towers into these kinds, so the at-most-seven rule is a unit test. Rebuild (3D 22): each batch is keyed by kind and count and its matrices and colours are reset whenever the answer changes, so a changed wall word moves the tower to its new crown batch and colour | One instanced mesh per look per part (up to 24 draws); a shader that offsets crown vertices by height | Fewest draws without a custom shader | 3D 21, 22 |
| 5 | `world/yardLook.ts` (pure): `grassShade(x, z)`, smooth value noise on a fixed integer hash over 4 m cells; `pathShade(x, z, plan)`, 1.6 m wide with a 0.5 m soft edge, from 2 m south of the spawn north to z = -7.4 (the first row's front is -7.8); `wallStones(plan)`, spaced to land on the corners. `world/YardGround.tsx` paints the 40 m plane at two vertices a metre, 80 by 80 segments, per vertex (12,800 triangles, one draw), so the path's edge reads clean and instances the stones (one draw). The four walls take the new `yardStone` colour; S301's two boxes keep `box` | A texture file; `Math.random` with `?seed` | No file to load, licence or byte budget; the same ground everywhere | 3D 5, 17, 44 |
| 6 | Tokens in `engine/look/gameTokens.ts`: `towerPlinth`, `towerDoor`, `yardStone`, `groundLight`, `groundDark`, `groundPath`. None red or green as a status; the grass tones sit beside S301's `ground`, which stays for the hemisphere light | Inline colours | Rule 17's grep test | 3D 17, 20 |
| 7 | Shadows: every tower part casts and takes shadows on desktop only, as S302's towers did. The wall stones and the ground only take them | Stones cast too | About 140 small pieces; no headless shadow cost exists (3D 3, 9) | 3D 8, 9 |

## Data and API

None. No table, no endpoint, nothing stored in the browser. The world answer is read as before.

## Frontend and 3D

Draw delta: tower draws stay at most seven (one per wall look before, one per part kind now); the wall stones add
one. The throwaway prototype counted 33 desktop draws and about 51,000 triangles headless, before the finer ground
(+9,600 triangles). T1's e2e measures both tiers. Not measurable headless: real GPU frame time and shadow cost.

## Dependencies

- S302, S303, S304 code merged. No `ci.yml` or `.claude/` change.
- New libraries or services: none (`mergeGeometries` ships inside three). Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S307-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest | "a keep's top is the size height for every size and crown"; "every part fits the 1.6 m footprint"; "the door faces south and never meets the band"; "layout boxes are unchanged" | four sizes by six wall words |
| AC2 | Vitest | "basalt, granite and brick have eight battlements, timber six, rotted three, not applicable none"; "battlements sit on the band and inside it" | wall words |
| AC3 | Vitest | "a fog tower has no keep parts and stays the 1.8 m, 3 m haze" | unknown size, unknown wall |
| AC4 | Vitest; e2e | "any town of 0 to 32 towers groups into at most seven batches"; "a tower whose wall word changes moves to the new crown batch"; S303-AC8's caps test re-run, plus one named "the 30-tower town's keeps stay under the caps on both tiers" | all-looks town; sample town |
| AC5 | Vitest | "the same point gives the same shade"; "shades stay between 0 and 1, and differ between 4 m cells"; "the path is 1 on the spawn's line from 2 m south of it to z = -7.4, and 0 two metres aside and north of -7.4" | yard plan |
| AC6 | Vitest | "stones land on all four corners once and 1.0 to 1.4 m apart"; "no stone stands off the wall" | yard plan |
| AC7 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor` and `spec-checker` on the spec PR; `player-checker` on each task PR (frontend); no economy
path changes.

## Rollback

Revert the task PR. Nothing is stored.

## Risks and open questions

- Brick (a red-brown) and rotted (dark brown) share a dark door; rotted's broken top is the main tell. AC7 judges it.
- The path may pull the eye to the fog row, which stands nearest the spawn in the sample town. AC7 judges it.
