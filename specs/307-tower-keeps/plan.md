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
(up to seven). A prototype with the 30-tower sample town counted 33 draws desktop headless, against 70. Undo:
revert the task PR; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `world/towerShape.ts` (pure): `keepParts(look, height)` gives the plinth (1.6 m side, 0.2 m tall), shaft (1.36 m side, from 0.2 m to the band), crown band (1.5 m side, 0.25 m), battlements (0.3 m cubes) and door (0.46 by 0.7 m, south face). The top is the size height exactly; null for fog | Scale a model per tower; a lathe or cylinder tower | Boxes keep the 1.6 m square collider honest and cost a few triangles | C8, 3D 36 |
| 2 | `crownKind(look)`: basalt, granite, brick give `whole` (8 battlements: four corners, four side middles); timber `gapped` (6, east and west middles gone); rotted `broken` (3 corners); not applicable `flat` (none). A fixed table, no seed | Same crown on all; crown height by tier | A second channel for the wall word (3D 20) without a new height that could be read as size | 3D 20, 36 |
| 3 | Smallest keep: tiny (1.5 m) with battlements leaves a 0.75 m shaft; the door is `min(0.7, shaft - 0.05)` so it never meets the band. Measured in the unit test for all four sizes and four crowns | Shrink battlements on small keeps | One rule; every keep the same build | C8 |
| 4 | `world/Towers.tsx` builds each part kind's geometry once (`BoxGeometry` merged with three's own `mergeGeometries`, plinth and door as one piece with vertex colours) and draws one `InstancedMesh` per kind: shafts, bases, a crown mesh per kind in use, haze. Wall colour by `setColorAt`, material white with `vertexColors`. A pure `keepBatches(placed)` in `towerShape.ts` groups towers into these kinds, so the at-most-seven rule is a unit test | One instanced mesh per look per part (up to 24 draws); a shader that offsets crown vertices by height | Fewest draws without a custom shader | 3D 21, 22 |
| 5 | `world/yardLook.ts` (pure): `grassShade(x, z)`, smooth value noise on a fixed integer hash over 4 m cells; `pathShade(x, z, plan)`, 1.6 m wide with a 0.5 m soft edge, from spawn + 2 m north to z = -7.4 (the first row's front is -7.8); `wallStones(plan)`, spaced to land on the corners. `world/YardGround.tsx` paints a 40 by 40 segment plane per vertex (3,200 triangles, one draw) and instances the stones (one draw). The four walls take the new `yardStone` colour; S301's two boxes keep `box` | A texture file; `Math.random` with `?seed` | No file to load, licence or byte budget; the same ground everywhere | 3D 5, 17, 44 |
| 6 | Tokens in `engine/look/gameTokens.ts`: `towerPlinth`, `towerDoor`, `yardStone`, `groundLight`, `groundDark`, `groundPath`. None red or green as a status; the grass tones sit beside S301's `ground`, which stays for the hemisphere light | Inline colours | Rule 17's grep test | 3D 17, 20 |
| 7 | Shadows: every tower part and the wall stones cast and take shadows on desktop only, as S302's towers did; the ground only takes them | Stones as scatter with no shadow | The stones are wall, not scatter (3D 9) | 3D 8, 9 |

## Data and API

None. No table, no endpoint, nothing stored in the browser. The world answer is read as before.

## Frontend and 3D

Draw delta, measured headless with the 30-tower sample town on a prototype: desktop 33 (S304-T6 measured 38 before
on its own sides test; the arrival view differs), triangles about 51,000. Tower draws go from up to seven to up to
seven; the wall stones add one. The phone tier is measured in T1's e2e. Not measured: real GPU frame time.

## Dependencies

- S302, S303, S304 code merged. No `ci.yml` or `.claude/` change.
- New libraries or services: none (`mergeGeometries` ships inside three). Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S307-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest | "a keep's top is the size height for every size and crown"; "every part fits the 1.6 m footprint"; "the door faces south and never meets the band"; "layout boxes are unchanged" | four sizes by six wall words |
| AC2 | Vitest | "basalt, granite and brick have eight battlements, timber six, rotted three, not applicable none"; "battlements sit on the band and inside it" | wall words |
| AC3 | Vitest | "a fog tower has no keep parts and stays the 1.8 m, 3 m haze" | unknown size, unknown wall |
| AC4 | Vitest; e2e | "any town of 0 to 32 towers groups into at most seven batches"; S303-AC8's caps test re-run, plus one named "the 30-tower town's keeps stay under the caps on both tiers" | all-looks town; sample town |
| AC5 | Vitest | "the same point gives the same shade"; "shades stay between 0 and 1 and vary across 4 m"; "the path is 1 at the spawn's line and 0 two metres aside and north of the first row" | yard plan |
| AC6 | Vitest | "stones land on all four corners once and about 1.2 m apart"; "no stone stands off the wall" | yard plan |
| AC7 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor` and `spec-checker` on the spec PR; `player-checker` on each task PR (frontend); no economy
path changes.

## Rollback

Revert the task PR. Nothing is stored.

## Risks and open questions

- Brick (a red-brown) and rotted (dark brown) share a dark door; rotted's broken top is the main tell. AC7 judges it.
- The path may pull the eye to the fog row, which stands nearest the spawn in the sample town. AC7 judges it.
