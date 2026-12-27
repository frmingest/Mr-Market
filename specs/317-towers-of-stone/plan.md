# S317 plan: Towers of stone, brick and wood

| | |
|---|---|
| Spec | `specs/317-towers-of-stone/specification.md`, rev 1 |
| Spec issue | #543 |

## In plain words

The graphics card paints the blocks, bricks and boards straight onto the towers that already stand. So there is nothing
to download and nothing more to draw. The risk is shimmer when you walk, which cannot be judged here: you
judge it on your screen. Undo: revert the pull request.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | The pattern is worked out in the material's own shader program, added with `onBeforeCompile`, as the hero's outline is (`heroPrepare.ts`) | A picture for each wall; blocks as geometry | No file, no draw, no triangle; sharp at any distance | 7 |
| 2 | Pure `world/masonry.ts` holds one row for each `TowerLookToken`: block width and height, joint width, joint shade, how much neighbours differ, upright or not, gaps. It writes the shader's numbers from that table, and has the same rule in TypeScript, so the average shade, the fade and the windows are tested without a graphics card | Numbers typed in the shader | One home, testable | 8 |
| 3 | A test compares the two: a browser runs the shader's own text over a patch of each wall, near and far, and every point must match the TypeScript rule; a company's land then shows it on a real tower | Trust them to agree | A shader cannot be unit tested | 8 |
| 4 | Each tower carries one number, its row in the table, as an instanced attribute on the shaft and crown batches. An unknown word is `wallUnsurveyed`'s row: no pattern, no window. The attribute is rebuilt with the matrices on every answer, on a copy of the geometry owned by the batch | A batch for each wall word | Batches, and so draws, stay as they are | 2, 8 |
| 5 | Positions are metres from the tower's own centre and up from the ground, so blocks have the same size on every tower. A leaning crown uses its own unturned axes | Stretch with the tower | Bricks keep their size on a great tower | 8 |
| 6 | Windows: 0.15 by 0.38 m in a 0.25 by 0.5 m frame, the first centre at 1.5 m, then each 1.15 m, while the frame ends 0.1 m or more under the band. Pure `windowRows(height)` says how many; the shader takes the count from a second attribute. So great has four, medium two, small and unknown size one, tiny none | Fixed windows | The count follows the height alone | 2 |
| 7 | Joints fade by the size of a screen dot on the wall (`fwidth`), to nothing when a joint is under half a dot | Always full strength | Shimmer is worse than no pattern | |
| 8 | The dark frame, slit and joint shades are tokens or shares of the wall colour | Hex in the shader | 3D standard rule 17 | |
| 9 | The land's one tower uses the same `Towers.tsx`, so it needs nothing more. After a lost picture `three` builds the program again | | AC7 | |

## Data

none.

## API contracts

none.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `world/masonry.ts` | the table, the rule, the shader text | none |
| `world/Towers.tsx` | two attributes, the material | 0 draws, 0 triangles |
| `engine/look/gameTokens.ts` | window frame and slit | none |

A trial on 2026-12-26 drew six patterns with windows at unchanged draws. Its cost on a graphics card is not measured.
Before it, the speed check Faiz pasted in the project on 2026-12-26 showed 99.9 frames a second on his computer.

## Dependencies

- Specs or tasks that must merge first: S316, before T3 takes its counts.
- New libraries or services: none. Settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S317-AC1 | unit, headless 3D | "S317-AC1: each wall word has its own pattern" | the table; a patch of each wall; a land |
| S317-AC2 | unit, headless 3D | "S317-AC2: an unread wall is bare" | unread and an unknown word |
| S317-AC3 | unit | "S317-AC3: windows follow the height alone" | the five heights and every wall word |
| S317-AC4 | unit, headless 3D | "S317-AC4: a weak wall looks weak" | average colour over a wall, every pair, against today's smallest difference |
| S317-AC5 | unit | "S317-AC5: joints fade before they shimmer" | the fade over dot sizes |
| S317-AC6 | e2e | "S317-AC6: no draw and no triangle more" | S303's fullest yards, the numbers before written in the test |
| S317-AC7 | unit, e2e | "S317-AC7: a changed word changes the pattern" | two answers; a lost picture on a land |
| S317-AC8 | manual | look-and-judge | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Revert the pull request. Nothing is stored.

## Risks and open questions

- Shimmer and speed on a real card: Faiz's look (AC8). If it is slow, the pattern is dropped past a set distance.
- Phones run it too; phone speed is on the shelf since 2026-12-26 and is not measured.
