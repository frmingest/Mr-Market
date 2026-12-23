# S313 plan: Every holding stands as a tower

| | |
|---|---|
| Spec | `specs/313-every-holding-a-tower/specification.md`, rev 1 |
| Spec issue | #448 |

## In plain words

The white box goes. Every company uses the stone tower we already draw, and two new pieces mark what is missing: a
scaffold for the walls, a cloud for the size. No server change, no download, no new library.

Biggest risk: with nothing known yet, all your towers look the same until the price job and the report job run. Undo:
revert one pull request.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | `towerLook` returns `sizeKnown` and `wallKnown` beside `fog`; the look token `fog` becomes `wallUnsurveyed` | Two fog looks | Each fact is drawn from its own flag; `fog` still means "something is unknown", so the guide and the reason line do not change | 2, 8 |
| 2 | A new crown kind, `scaffold`: a band with no battlements | Reuse `flat` | `flat` says "no walls to judge" (a fund), which is a fact. The band is the same shape, so both draw in one batch, each in its own colour | 2 |
| 3 | The scaffold is one unit-high piece, scaled to the tower's height; poles end a little above it | One size per height | One draw for all | 8 |
| 4 | Foot mist and cloud are two merged groups of low spheres, in the fog colour, see-through, casting no shadow. The cloud, 80% opaque, rings the upper shaft and ends below the band, so battlements (S307) and a why's flag (S104) stay clear; the foot mist is 70%, over the plinth | Sprites | No file; looks right from every side | 7 |
| 5 | The 3 m for an unknown size stays S302's | Hide the whole tower | 3 m sits between small (2.5) and medium (4), and the cloud says the height is not to be read | 2 |
| 6 | Two colour tokens: `wallUnsurveyed` `#ddd3bd`, `scaffold` `#7a5230` | The fog white | White boxes are what Faiz asked to lose | 8 |
| 7 | `hazeAlpha` and the haze box are deleted | Keep unused | Nothing else draws it | 8 |

## Data

none

## API contracts

none

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `world/towerLooks.ts`, `world/towerShape.ts` | the two flags, the crown kind, the mist and scaffold tables, batches | none |
| `world/Towers.tsx` | scaffold, foot mist and cloud batches; the haze goes | at most nine draws for towers, was seven |
| `engine/look/gameTokens.ts` | two tokens | none |

A prototype of 14 towers with everything unknown, counted headless: 37 draws desktop and 35 phone, against caps of 70
and 45; about 85,000 triangles or fewer. T1 measures 30 towers of mixed facts, the worst case, on both tiers. If the triangles pass
100,000, the mist spheres drop one level of detail.

## Dependencies

- Specs or tasks that must merge first: none.
- New libraries or services: none. Settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S313-AC1 | unit | "S313-AC1: an unread wall is a bare keep in a scaffold, at its size's height" | made-up towers |
| S313-AC2 | unit | "S313-AC2: an unknown size keeps its wall, and its cloud ends below the band" | made-up towers |
| S313-AC3 | unit | "S313-AC3: both unknown shows both" | made-up towers |
| S313-AC4 | unit | "S313-AC4: no two pairs of facts look the same" | all 5 x 7 pairs |
| S313-AC5 | unit | "S313-AC5: a fact that arrives moves the tower to its new batch, same place" | two answers |
| S313-AC6 | unit | "S313-AC6: reason, reach and footprint"; "S313-AC6: scaffold and foot mist fit 1.8 m" | made-up towers |
| S313-AC7 | unit, headless 3D | "S313-AC7: at most nine batches for 0 to 32 towers"; "S313-AC7: under the caps with mixed facts" | a routed answer |
| S313-AC8 | manual | `evidence.md` | his own town, no names written |

Tests named after S302-AC3, S302-AC4, S307-AC3, S307-AC4, S308-AC2 and S308-AC4 (also in `e2e/scene/towers.spec.ts`, `startView.test.ts` and `towerHaze.test.ts`) move to the new IDs in the same PR that retires them.

## Reviewers this plan needs

`constitution-auditor`, `spec-checker`, `player-checker`, `truth-checker`.

## Rollback

Revert the task PR.

## Risks and open questions

- Many see-through puffs cost fill on a phone. Headless cannot measure it: S312's speed check on Faiz's phone will.
