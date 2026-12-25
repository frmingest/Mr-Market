# S314 plan: People in the yard

| | |
|---|---|
| Spec | `specs/314-people-in-the-yard/specification.md`, rev 2 |
| Spec issue | #508 |

## In plain words

The four figures come from the same free pack as the hero. Each is frozen in a standing pose and made lighter, and all
four go in one small file. So they cost the phone one draw, where moving figures would cost far more. The price is that
they stand still. Talking uses the plate and the K key you already know. Undo: revert the pull request.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | One new file, `people.glb`: the KayKit figures Barbarian, Rogue, Mage and Knight from Aladdin's `frontend/public/models/`, weapons hidden as in Aladdin's `frontend/src/game3d/models3d.ts`, posed on one frame of "Idle", cut to at most 1,900 triangles each, colours baked into the vertices, green and red cloth retinted first. The colour audit learns to read vertex colours, and passes. No texture, skin, clip or outline inside (spec log 4) | Four skinned files | A trial on 2026-12-25 gave one draw, 7,600 triangles, 245 kB (146 kB compressed). Four files would be 950 kB compressed and about 16 draws | 7, 9 |
| 2 | The two scripts that made the file go in `frontend/scripts/assets/people/` with a note on how to run them. They run by hand, never in a build | Keep only the file | The file can be made again; CREDITS.md names them | 9 |
| 3 | Places are data in `places/practice-yard/people.ts`: guard (-1.9, -4.6) and scout (1.9, -4.6) by the path's north end, Oracle (-3.0, 5.3), Partner (-4.9, 5.9), each with a turn and a 0.8 m square footprint. The scatter rule drops tufts there. A unit test checks every clearance in AC2 | Random places | Fixed, tested, seen in the trial picture | 8 |
| 4 | `world/People.tsx` draws them through `NodeClone` and `StaticBatch` behind `ModelGuard`, as the dressing does. A file group `people` joins `MODEL_FILES`; it tells the page when it has drawn, and only then do footprints and plates exist | Always solid | AC5: no invisible obstacle | 2, 8 |
| 5 | An advisor is a new kind, `person`, in `world/knockables.ts`. `useNear` takes a list of extra things to stand by in place of one flag for each building. The plate's words for each kind move into one small table | A second plate | One plate, one key; S111's bell joins the same list | 8 |
| 6 | The lines are words in `data/words/people.ts`. Pure `world/talkLogic.ts` picks the next: index plus one, back to 0 after the last; held in the panel's state only | Random line | Testable; nothing stored | 6, 8 |
| 7 | `hud/TalkPanel.tsx` uses `useModal`, and a polite live region reads each new line. `useLookIn` asks by id (`oracle`, `partner`), not by kind, with a test, as their reaches overlap. The page's `formOpen` keeps the hero still. The Plain view gets the buttons through `PlainBuildings`, whether or not the file has drawn | A speech bubble in 3D | Same behaviour as the other panels, readable on a phone | 8 |
| 8 | `WorldPage.tsx` stands at 298 of its 300 lines, so what is near and what is open moves out to a hook file first, with no change in behaviour | Raise the limit | Rule kept; S111 needs the room too | 8 |

## Data

none.

## API contracts

none.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `public/models/people.glb`, `CREDITS.md`, `docs/compliance/asset-licences.md`, `engine/assets/modelFiles.ts` | new file and its rows; the sixth model, so T1 carries S303 rev 2 (AC8 retired for one with six files, still 2 MB) and its two test files, as S303-T2 did for S302 | 146 kB compressed; first load near 1.12 of 1.25 MB |
| `world/People.tsx`, `places/practice-yard/people.ts` | drawing, places | 1 draw; 4,800 triangles, twice that on a desktop with shadows |
| `world/knockables.ts`, `useNear.ts`, `hud/KnockPlate.tsx`, `hud/TalkPanel.tsx`, `plain/PlainBuildings.tsx` | plate, panel, Plain view | none |

Measured with the trial file, mixed real town: 42 draws desktop, 40 phone; 83,268 and 76,964 triangles. The fullest yard,
measured in T1, passed 100,000 with 1,900 a figure and still with 1,200. So `yardLook.groundLines` also sets the ground's vertices a metre
apart, and half a metre only at the path's edges: 12,800 triangles become under 4,500, with the same tones (S307 decision 5).

## Dependencies

- Specs or tasks that must merge first: none. It touches `WorldPage.tsx`, so it waits its turn behind S103-T6 and S108-T5.
- New libraries or services: none. Settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S314-AC1 | unit, headless 3D | "S314-AC1: four people, the same in both towns" | the plan data; practice and real answers; the start view at desktop and 390 x 844 |
| S314-AC2 | unit | "S314-AC2: nobody is in the way" | yard plan, 32 towers, twelve stalls |
| S314-AC3 | unit, e2e | "S314-AC3: talk, another line, walk on" | practice town |
| S314-AC4 | unit | "S314-AC4: the lines are short and name nobody" | words file, banned words |
| S314-AC5 | unit, e2e | "S314-AC5: no file, no person, no obstacle" | the file's request refused |
| S314-AC6 | e2e | "S314-AC6: under the caps with people" | the fullest yards of S303's caps test; S312-AC2's load test |
| S314-AC7 | e2e | "S314-AC7: Plain view, keys and phone" | 390 x 844 |
| S314-AC8 | manual | look-and-judge | deployed app |

## Reviewers this plan needs

`constitution-auditor` (new asset), `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Revert the pull request. Nothing is stored.

## Risks and open questions

- Four still figures beside a breathing hero may look stiff. Faiz judges it (AC8); a slow turn toward the hero would cost
  three more draws and a spec revision.
