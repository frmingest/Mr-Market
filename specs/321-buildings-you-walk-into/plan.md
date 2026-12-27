# S321 plan: Buildings you walk into

| | |
|---|---|
| Spec | `specs/321-buildings-you-walk-into/specification.md`, rev 1 |
| Spec issue | #562 |

## In plain words

Each house gets a room, fetched only when you go in. You get them in two steps: first the Hall of Records, then the Town Hall with its five boards. The server gains one new answer: a company's earlier
whys and your look backs, read only, for you alone. The library's bookcase moves indoors on your computer; your phone
keeps it in the yard. The biggest risk is that a board feels like a report card. One line shuts
either room.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | S320 is built first; rooms use its shared move (`world/move/`) with two more keys. A room opens only where the courtyard is the chosen place, with or without WebGL, and it is on `OPEN_ROOMS` | Doors of its own | No land opens (S103-AC12) | 8 |
| 2 | Going out, or a room that failed, puts him 1.5 m before the door, his view kept | Where he stood | He may have pressed K behind the house (AC2, AC11) | |
| 3 | A move closes any open panel, so a storm ends; rooms take none | | As S320 | |
| 4 | The camera is pulled in along its own line until it is 0.34 m inside walls, floor and ceiling, and before shelves. Closer than 1.2 m the hero is not drawn | Fade walls | Aladdin's maths | 8 |
| 5 | Rooms have one still, even light; no sun, sky or wind | The town's | No board reads kinder | 2 |
| 6 | Earlier whys come one company at a time, when he picks it | All with `GET /api/whys` | Private words travel only on request | 9 |
| 7 | Counts and marks are one pure module, `world/rooms/boards.ts`: world answer, library list and whys in, marks and lines out | Counted in the scene | Exact tests; the Plain view reads the same | 1, 8 |
| 8 | A wall is judged by S111's `wallGroup`; an unknown word is unknown. The numbers count every company; only marks stop at 40 | A new list | One truth | 2 |
| 9 | Both shelves use the server's library order: name, letter case ignored, then id | Tower order | One order in one room | |
| 10 | The three north bookcases are one solid row | Three boxes | Gaps of 0.8 m would trap him | |
| 11 | S110's shelf is split from its little house; indoors it stands alone, turned a quarter | Whole house indoors | Books and mist stay the same code | 2 |

## Data

none stored. The data map says earlier whys and look backs are now shown.

## API contracts

New files `api/why_history.py` and `records/why_history.py`; `api/whys.py` has 297 lines.

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/whys/company/{company_id}` | none | 200 `WhyHistoryV1`: `whys`, newest first, each as `WhyV1` plus `look_backs` (`seal`, `choice`, `answered_on`); `due` only on the first; `rules_version`; `as_of` | 401 no body; 404 sample mode, a bad id or not held; 500 a code only | owner |

At most five queries; nothing written, cached or asked outside. None pinned is an empty list. Sample mode answers before
a table is read. Logs hold the error type, never an id or a word (S104-AC7). `docs/architecture.md` lists the route;
`types.gen.ts` is made again.

## Frontend and 3D

Aladdin paths, all checked at 7ced1af, start at `frontend/src/game3d/`.

| Item | Change | From Aladdin |
|---|---|---|
| `engine/camera/roomClamp.ts` | the pull; shelves added | `cameraRoom.ts` |
| `places/hall-of-records/plan.ts` | 18 by 16 by 6 m, 36 places, door | `recordsHallRoomLogic.ts` |
| `places/town-hall/plan.ts` | 22 by 19 by 7 m, five boards, torches | `interiorBox.ts`, `townHallRoomLogic.ts`, without the sixth board |
| `words.ts` for each | words | new |
| `world/rooms/RecordsScene.tsx`, `TownHallScene.tsx` | own lazy files | rewrite of `RecordsHallRoom.tsx`, `TownHallRoom.tsx` |
| `world/rooms/RoomShell.tsx` | floor, walls, ceiling, door in one mesh | rewrite |
| `hud/WhysPanel.tsx`, `hud/BoardPanel.tsx`, `plain/RoomPlain.tsx` | panels; Plain view | |
| `world/libraryParts.ts` | shelf apart from its house | |
| `CameraRig.tsx`, `Walker.tsx` | take a room; no wind | |
| `places/registry.ts`, `perf/budgets.json` | entries "hall-of-records", "town-hall" | |

Boards hang mid north (5.4 by 3.9 m), north at 6 m either side, and mid west and east (4.2 by 3.4 m). No new model: torches come
from `scenery.glb`, already here.

`WorldPage.tsx` stays under 300 lines: this adds at most 8, through S320's `PlaceHud`.

**Speed path**, the same in both rooms: 1 s north, 1 s west, 2 s east, 1 s west, 1 s south; five rounds fill the 30
seconds. 

**Budget.** From file headers and part lists; an estimate. No shadow pass.

| Part | Hall of Records | Town Hall |
|---|---|---|
| Hero | 4,000 | 4,000 |
| Room, door, furniture | 700 | 700 |
| Torches, 278 each | 1,100 | 2,800 |
| Whys shelf: 36 books, all with a seal | 3,800 | |
| S110's shelf: 32 books and mist | 1,500 | |
| Five boards of 40 marks and mist | | 7,000 |
| **Total of 60,000** | **about 11,000** | **about 14,500** |

Draws: about 20 of 80 each. Models: hero 0.56 MB and `scenery.glb` 0.19: about 0.75 of 1 MB. Script: about 15 kB more.

`budgets.json`, each room: `draws` 80, `triangles` 60000, `bytes` 1048576, the unused phone column the same. S321's
test fails above the limit itself, not at 1.5 times it.

## Older criteria that change

Each is the old text with this change, made in the first PR; tests that name an old ID are renamed there.

| Old | New | Change |
|---|---|---|
| S110-AC1 | S110-AC12 | the library stands in the yard or, where there is a courtyard, in the Hall of Records |
| S110-AC2 | S110-AC13 | "when the yard is drawn" becomes "the yard or that room"; the caps are the yard's |
| S319-AC7 | S319-AC18 | a house whose room is open follows S321-AC1; every other shows its name and "Closed. Nothing inside."; no bookcase outside |

The Town Hall's later opening changes no text again. S321-AC6 names S110-AC2; read it as S110-AC13.

## Dependencies

- First: S320's PR and S319-T11 (the houses) on `main`. T1 and T9 may start sooner.
- Never open together with S322, which changes the courtyard too.
- New libraries, settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S321-AC1 | unit, e2e | "S321-AC1: which doors open" | seven houses, each place; requests recorded |
| S321-AC2 | unit, e2e | "S321-AC2: in and out" | from behind the house; reduced motion; a reload inside |
| S321-AC3 | unit, headless 3D | "S321-AC3: Aladdin's rooms" | flood fill; camera from every wall, all turns |
| S321-AC4 | unit, headless 3D | "S321-AC4: a shelf of whys" | 0, 36 and 40; a seal due |
| S321-AC5 | API, unit, e2e | "S321-AC5: reading a why" | Pip's two whys |
| S321-AC6 | unit, e2e | "S321-AC6: the library moves in" | room, courtyard, yard |
| S321-AC7 | unit, headless 3D | "S321-AC7: five boards" | exact marks and lines; zero, one, 45 |
| S321-AC8 | unit, e2e | "S321-AC8: a board names them" | each board |
| S321-AC9 | unit, e2e | "S321-AC9: unread is not empty" | each answer waiting, failed, empty, strange |
| S321-AC10 | API, unit | "S321-AC10: no grade, nothing leaks" | all strings; signed out, sample, not held |
| S321-AC11 | e2e | "S321-AC11: failure returns him" | blocked script; lost picture |
| S321-AC12 | headless 3D, e2e | "S321-AC12: budget" | 40 companies, every mark; ten visits |
| S321-AC13 | unit, e2e | "S321-AC13: Plain view, keys, reader" | WebGL off; words counted as S109-AC13 does |
| S321-AC14, AC15 | manual | look-and-judge | deployed app |

Tests use S319's made-up real town, `?at=x,z` and, for older library tests, `?place=yard`. New browser tests
aim for 4 minutes over both PRs; a shard past 7 means one more, with Faiz's click.

## Reviewers this plan needs

`constitution-auditor` (the new read), `economy-checker` (counts), `player-checker`,
`spec-checker`, `truth-checker`.

## Rollback

Take a room off `OPEN_ROOMS`: its house is closed again; without the Hall of Records the bookcase stands outside. T8 and
T11 test both. Nothing is stored.

## Risks

- "5 with no report" could nag (AC15).
- In a corner the hero disappears, as in Aladdin.
