# S318 plan: The yard follows the time of day

| | |
|---|---|
| Spec | `specs/318-time-of-day/specification.md`, rev 1 |
| Spec issue | #544 |

## In plain words

The yard already has one sky, one sun and one soft light. This gives them four sets of colours and picks by the clock on
your device. No new thing is drawn, so the speed stays the same. The risk is that a wall is harder to read at night, so a test
compares every wall in every light. Undo: revert the pull request.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | Pure `world/dayLight.ts`: a table of four lights (sky, ground, sun, their strength, dome top and horizon, the sun's direction, window glow) and `lightAt(minutes)`, which mixes two rows in the 30 minutes before a change. Minutes are 0 to 1,439; anything else gives day | The sun's true path | Four chosen pictures are easy to judge and test | 2, 8 |
| 2 | The day row is today's tokens and numbers, and a test compares them | | AC2: day cannot drift | 8 |
| 3 | `world/useDayLight.ts` is the only place that reads the clock (`new Date()`, hours and minutes), once at start and then each minute while the page shows. A test greps `world/` for any other clock used for light | Read in the frame | Nothing allocated in a frame; one place to pin | 8 |
| 4 | `stormPaint.ts` paints from the current light in place of its fixed clear colours. A storm is a share of the light, not a fixed colour: each storm value over today's clear value, one share for each colour channel. In the day this gives exactly today's storm; at night it is darker than night | One storm for all hours | A fixed storm would brighten the night | 8 |
| 5 | The dome keeps its rule in height (`skyShade`). Its corner colours are painted again only when the light changes, into the same array | A shader | About 560 corners, at most once a minute | 8 |
| 6 | The sun moves to the light's direction. During a 30-minute mix it moves in steps of a minute. The day and morning sun stand east, the evening sun and the moon west. So from day to evening and from night to morning it changes side: the strength falls in a straight line to a tenth of the weaker light's by the middle of the mix, the side changes there, and it rises again. A test walks all 1,440 minutes | Swing across the sky | No shadow sweeps over the yard | |
| 7 | Windows glow by one shared number in S317's shader (`windowGlow`), 0 in the day and morning. The colour is a token | A light in each window | No light, no draw; the same for every tower | 2 |
| 8 | In test builds `?hour=0..23` pins the light, and with no `?hour` a test build shows day. Production ignores it, as the test hook's code is dropped there | Mock the clock in each test | Every older browser test and picture stays as it is | |
| 9 | Night has a little more soft light, 1.1 (day 0.9), in darker colours, and a low moon in the south-west: it lights the walls more than the ground, so walls stay readable. A headless test puts AC5's pairs side by side in each light and reads their colours; if mist sinks into the night, its material gets a small glow of its own at night | A darker night | AC5 | 2 |

The values stand in `LIGHTS` and the token file. AC4's and AC5's tests moved the trial's night: under its high moon the
scaffold, and a rotted tower's gaps, sank into the dark. A glow of the walls' own was tried and dropped: they looked like lanterns.

## Data

none.

## API contracts

none.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `world/dayLight.ts`, `world/useDayLight.ts` | the table and the clock | none |
| `world/Daylight.tsx`, `SkyDome.tsx`, `stormPaint.ts` | paint from the current light; both places use them | 0 draws, 0 triangles |
| `world/masonryMaterial.ts` | the glow | none |
| `engine/look/gameTokens.ts` | the lights' colours | none |
| `specs/309-yard-lived-in/specification.md` | rev 3, below | none |

S309 rev 3 retires AC1 for **S309-AC7**, worded now so the merge of this spec approves it: *Given the yard on either tier;
when it draws; then a sky dome surrounds it, pale at and below the horizon and deepening straight overhead, shade rising
with height only; it is unlit, hides nothing and casts or takes no shadow. By day the sky is blue, and the sun is warm white
at intensity 1.5 from S301's direction; at other hours S318 gives the light. Neither changes with the town or the cart's
mood; there is no cloud.* The tests named S309-AC1 move to it, and `SkyDome.tsx` still reads no clock.

A trial on 2026-12-26 counted 36 draws and 72,141 triangles at the start view in the day, the evening and the night alike, with S316's figure before its trim.

## Dependencies

- Specs or tasks that must merge first: S317 (its windows and shader).
- New libraries or services: none. Settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S318-AC1 | unit | "S318-AC1: four lights through the day" | each edge time, a minute before and after |
| S318-AC2 | unit | "S318-AC2: day is today's yard" | today's tokens and storm values |
| S318-AC3 | unit, headless 3D | "S318-AC3: evening, night and morning" | the table; three pictures |
| S318-AC4 | unit, headless 3D | "S318-AC4: windows glow alike" | every wall word; a rotted wall at night |
| S318-AC5 | headless 3D, unit | "S318-AC5: every fact can be told in every light" | AC5's pairs in four lights; label pairs |
| S318-AC6 | unit | "S318-AC6: a storm darkens every light" | four lights, shades 0 to 1 |
| S318-AC7 | unit | "S318-AC7: it follows the clock without a jump" | all 1,440 minutes; a broken clock |
| S318-AC8 | unit, e2e | "S318-AC8: the hour is not kept or sent" | requests and storage at two hours |
| S318-AC9 | e2e | "S318-AC9: the same counts in every light" | the fullest yard |
| S318-AC10 | manual | look-and-judge | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Revert the pull request. Nothing is stored.

## Risks and open questions

- The horizon's hills are lit too, so the night's far trees are dark. Faiz judges.
