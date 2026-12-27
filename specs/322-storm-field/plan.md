# S322 plan: The storm field and people who walk

| | |
|---|---|
| Spec | `specs/322-storm-field/specification.md`, rev 1 |
| Spec issue | #565 |

## In plain words

Outside the courtyard you get Aladdin's camp and one long wall, a section for each of your first twelve companies. The
stones are the same as on your towers. At the tent you press K: today's storm panel opens, and the camera moves to show
the wall beside it. A second change brings six people into town; one walks at a time, so the game stays quick.

I moved the tent and its board from Aladdin's spot, because there the panel or the view's edge would hide the board. The
biggest risk is speed: with the courtyard, the business scenes and the lamp, little room is left. Nothing is stored, so
going back is undoing the change.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | The field is pure data in its own frame: x along the wall, z towards town, middle at (-56.7, 54.7), turned 134 degrees | World coordinates | Easy to check; corners end at radius 99, S319's edge is 104 | 8 |
| 2 | A section is one box, 3.4 m wide and 4.4 m high, topped by the tower's battlements for its wall word. S317's `WallBatch` and `masonryOf` draw it inside S319's group of scale 2 | Aladdin's wall pieces; new shapes | Stones match the tower's in kind and size | 2 |
| 3 | A section takes only name, wall word and reason as input, never the fall | Pass the whole answer | It cannot move in a storm | 2 |
| 4 | Names, "?" and board share one painted picture, one draw. `world/plateSheet.ts`, made here or by S320, whichever lands first | A label each | Budget | 8 |
| 5 | The tent is a new kind of knockable. Tent and bell open the same `StormPanel` | A second panel | One storm, one set of words | 6 |
| 6 | Tent at (7, 10), board at (1.5, 9.5) in the field's frame | Aladdin's (20.5, 5) | The panel stays open for the whole storm, so the board must be in view beside it | |
| 7 | The camera eases to one fixed spot and back. Yaw, tilt and distance are never written. The open panel already holds the hero | Turn his own view | His view returns exactly | |
| 8 | Pure `walkTurn.ts` gives the turn: the rain or one walker. The walker's loop ends before the rain's starts | A cap in the loop counter | Three loops hold by design | 1 |
| 9 | New people have no outline and a flat disc for a shadow | Outline, as the hero | Exception to 3D rule 23, asked in the spec; halves their cost | |
| 10 | Two model files, one for each PR | One file | Each PR carries its own | |

## Data

none.

## API contracts

none.

## Frontend and 3D

Aladdin paths start at `frontend/`, checked at 7ced1af.

| Item | Change | From Aladdin |
|---|---|---|
| `places/courtyard/stormField.ts` | frame, sections, camp list, solids | rewrite of `src/game3d/siegePlot.ts`, `siegeFieldLogic.ts`, `campPieces.ts` |
| `world/courtyard/fieldSections.ts`, `places/courtyard/words.ts` | first 12, which board line; the words | |
| `world/courtyard/StormField.tsx` | own lazy file | rewrite of `src/game3d/SiegeField.tsx` |
| `world/plateSheet.ts` | painted sheet | rewrite of `src/game3d/plateTexture.ts`, `PlateSheet.tsx` |
| `engine/camera/fieldView.ts`, `CameraRig.tsx` | storm spot, by screen shape | |
| `world/knockables.ts`, `hud/knockPlateLogic.ts` | tent (K); section, without a key, as S319-T11's closed house; both turned | |
| `world/useReach.ts`, `useNear.ts` | storm open for bell or tent | |
| `places/courtyard/walks.ts`, `world/walkTurn.ts` | routes, workers, turns | rewrite of `src/game3d/townsfolkLogic.ts`, `workersLogic.ts` |
| `world/courtyard/Townsfolk.tsx` | walkers and workers | rewrite of `src/game3d/Workers.tsx` |
| `public/models/storm-field.glb` | engines, tent, banner, rocks, four posed skeletons | `public/models/siege.glb`, `camp.glb`, `Skeleton_Warrior.glb`, `Skeleton_Minion.glb`, `Skeleton_Rogue.glb`, `Skeleton_Mage.glb` |
| `public/models/townsfolk.glb` | three walkers, three posed workers | `public/models/Rogue.glb`, `Barbarian.glb`, `Mage.glb` |

All are CC0: Kenney Castle Kit, KayKit Skeletons and Adventurers. Missing licence texts come along, with rows in `CREDITS.md` and
`docs/compliance/asset-licences.md`. Files pass S319's `import-pack.mjs` and the colour audit. Hand-run scripts sit beside
`scripts/assets/people`. Vertex colours only, no texture.

**Field, in its own frame.** Wall line at z -10. Catapult (-12, -2), ballista (0, 0), ram (12, -2), all facing the wall.
Skeletons at z 4, x -12, -4, 4 and 12. Banners at the wall's ends. Rocks (-22, 8), (-17, 11.5), (22, 11), (13.5, 11.5).

**Storm camera.** It stands at (-7.1, 21.5), 9 m up, and aims at the wall. In a trial at 1440 x 900, each
section shows at least 9 of 15 test points beside the panel. The board shows too.

**Walkers.** Straight routes in town coordinates, at 1.2 m a second: west lawn (-36, 18) to (-14, 36);
middle (-9, 6) to (9, 6); gate side (-10, 43) to (14, 43).

Workers stand at (22.6, 16.5) by the marketplace, (5, 79) by the Workshop and (7, 99.6) by the Hall of Records. In a trial
against S319's plan all keep 1.2 m or more from solids, doors and reaches. From arrival, all 32 doors, the
tent and twelve sections could be reached, S323's patches included.

A walker is a moving disc in S319's mover. He waits when the hero is within 2 m.

**Loading.** Both files are fetched after the courtyard draws, each behind its own guard. If one fails, sections and tent stand
in plain shapes and the rest, with its solids, is left out.

**Budget.** From trial files and plans; an estimate. Shadows count twice.

- Engines, tent, banners and rocks, with shadows: 7,000. Four skeletons, no shadow: 3,200.
- Twelve sections, with shadows: 2,600. Mist, when no wall is read: 2,000. Board and names: 200.
- Six people: 5,500. **Total: about 20,500.**

About 20 draws. The field's file is about 0.15 MB (trial: 148 kB). The people's is about 0.17 MB, a guess: three posed
people took 62 kB, the walk is not yet measured.

**S319, S322, S323, and the lamp of S408 (#567, spot (8, 33)):**

- Triangles: 158,500 + 20,500 + 13,000 + 3,000 = about 195,000 of 200,000.
- Draws: 55 + 20 + 4 + 3 = about 82 of 150.
- Models: 2.4 + 0.32 + 0.15 = about 2.87 MB of 3, without the lamp's, not known.

If too much, the engines' shadows go first: about 3,500.

## Older criteria that change

| Old | New | Change |
|---|---|---|
| S310-AC13 | S310-AC14 | "always 3 to 11 m from the hero's head" gains "except in S322-AC4's storm view" |
| S310-AC8 | S310-AC15 | the same exception |

S111-AC3, AC6, AC9 and S319's S111-AC13 hold: the bell stays.

## Dependencies

- First: S319-T11 on `main`.
- New libraries, settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S322-AC1 | unit, headless 3D | "S322-AC1: where the field lies" | S319's plan, flood fill; yard requests |
| S322-AC2 | unit | "S322-AC2: a section each" | 1, 12, 13, 40 companies |
| S322-AC3 | unit, headless 3D | "S322-AC3: the wall is the fact" | every wall word, unread, unknown word, fund |
| S322-AC4 | unit, e2e | "S322-AC4: the tent starts the storm" | view points; K, click, close; reduced motion |
| S322-AC5 | unit, headless 3D | "S322-AC5: walls stand" | sections equal at each fall |
| S322-AC6 | unit | "S322-AC6: the camp is scenery" | two answers; colour audit |
| S322-AC7 | unit, headless 3D | "S322-AC7: six people" | plan twice |
| S322-AC8 | unit, e2e | "S322-AC8: one walks at a time" | stepped clock; loop count |
| S322-AC9 | unit | "S322-AC9: nobody in the way" | routes, S319 and S323 plans |
| S322-AC10 | unit, e2e | "S322-AC10: something missing" | none; no prices; blocked files |
| S322-AC11 | headless 3D, e2e | "S322-AC11: budget" | S319-AC12's town, clear and storm |
| S322-AC12 | e2e | "S322-AC12: Plain view, keys, reader" | |
| S322-AC13 | manual | look-and-judge | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Revert the PR. Nothing is stored.

## Risks

- Words in the storm view: panel 28, or 31 with "No prices came"; board 4. At most 35. T4 tests it.
- S319's numbers are estimates; S322-AC11's count decides.
- If the lamp loops, it is a fourth loop and breaks 3D rule 31.
- S320 and S321 change things near routes and workers. The proof test runs again.
- Not planned: a fall for each company.
