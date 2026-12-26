# S316 plan: Mr Market as a real character

| | |
|---|---|
| Spec | `specs/316-mr-market-himself/specification.md`, rev 1 |
| Spec issue | #542 |

## In plain words

Mr Market is built from simple shapes in our own code, joined into one piece and painted. Nothing is downloaded, and he
can take any pose. The whole figure counts as one thing to draw, where today's stick figure counts as several, so there
is room to let him move. The risk is taste: you judge the look. Undo: revert the pull request.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | The shapes are lists of parts, pure and without `three`, as today: `world/crierParts.ts` (him) and `world/cartParts.ts` (cart, scale, mist, board). New shape kinds: a turned profile, a capsule, a bent tube, a ring and a flat cut-out | Build geometry straight away | A test can read a list: which moustache, which pan, how tall | 8 |
| 2 | `world/partGeometry.ts` turns a list into one geometry, colours in the corners, and frees its pieces | One mesh for each colour, joined by `StaticBatch` | One draw for him, one for the cart, one for what floats; the mist keeps its own. Today's look takes one for each colour | 8 |
| 3 | `cartPoses.ts` stays the one table of looks and gains `brow`, `moustache` and `eyes`. `silhouetteKey` is unchanged, so S101's test that six looks differ still holds | A second table | One home for a mood's look | 2, 8 |
| 4 | Motion is pure `world/crierMotion.ts`: look and seconds in; lift, lean and stretch out. All zero under reduced or unknown motion. One name in the loop counter, `mr-market`, started when he stands and stopped when he leaves. `MrMarket.tsx` writes the numbers to refs in its frame, with nothing allocated | An animation library | 3D standard rules 6 and 31; testable | 7, 8 |
| 5 | Loops at once: the hero at rest and Mr Market make two; a storm's rain makes three | | At the standard's limit of three | 8 |
| 6 | Triangles: the trial took up to 5,416 for him and his cart. Rounder pieces lose sides until every look is 4,300 or fewer, and a unit test holds it. What floats by him casts no shadow; the chalk marks are in the cart's one draw | Raise the cap of 100,000 | The misty desktop yard in a storm stands at 97,751 (S112's tasks). The untrimmed trial added 4,228, shadows counted, which would pass the cap. The trim takes off 1,100 or more, and as many again in shadow, so about 2,000 are added. T2 measures it; if the count still passes, the cart loses sides next, never the cap | 8 |
| 7 | Colours live in `gameTokens.ts`: `crierCoat` changes from blue to yellow (`#d99a2b`); new are `crierTrim`, `crierVest`, `crierHair`, `crierHat`, `brass`, `woodLight`. Darker than the why flag's yellow, and a coat is no flag | A blue coat | The hero, guard and scout are all blue; yellow is seen first | 8 |
| 8 | `landView.test.ts` learns the new shape kinds, so it still measures the whole cart in S103-AC14's three views | | AC6 | 8 |
| 9 | He stands at (-1.15, 0.75) from the cart's centre, was (-1.1, 0.35): the coat would cut the cart. `besideCart` gives his ground to the land's tests, as now. Giddy's spot on the cart moves 0.2 m west, clear of the scale | Move the cart | The cart's own box stays as it is; in the yard he gets his own, so the hero does not walk into his coat | 8 |

S316's code PR carries S101 rev 4: AC27 is retired for **S101-AC30**, worded now so the merge of this spec approves it:
*Given reduced motion is on, or that wish is unknown, or a screen reader is used; when the cart is in view; then under
reduced or unknown motion the poses are still, and otherwise he moves only as S316-AC5 allows; the cart reads "Mr Market",
the tower's name, then S501's spoken text.* The tests named S101-AC27 move to it.

`specs/decisions.md` gains D-077 (he moves and is drawn by our own code; the yard follows the clock, S318).

## Data

none.

## API contracts

none.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `world/crierParts.ts`, `world/cartParts.ts`, `world/partGeometry.ts` | the shapes | 4,300 triangles or fewer; 0 bytes of assets |
| `world/cartPoses.ts` | brows, moustache, eyes | none |
| `world/crierMotion.ts`, `world/MrMarket.tsx` | motion and drawing | 3 draws or fewer with him, 4 when Masked; desktop shadows for him and the cart |
| `engine/look/gameTokens.ts` | colours | none |

A trial on 2026-12-26 counted the full real town's start view, desktop: 37 draws and 67,913 triangles before, 36 and
72,141 with the untrimmed figure. The trial files are kept outside git.

## Dependencies

- Specs or tasks that must merge first: none.
- New libraries or services: none. Settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S316-AC1 | unit, headless 3D | "S316-AC1: a person with a face, taller than the hero" | the part lists; the start view |
| S316-AC2 | unit | "S316-AC2: each mood has its own body and face" | the pose table; the droop measured on the parts |
| S316-AC3 | unit | "S316-AC3: unknown never looks like a mood" | all eight looks |
| S316-AC4 | unit | "S316-AC4: the lower pan is the heavier side" | all looks |
| S316-AC5 | unit, e2e | "S316-AC5: he moves a little, and not under reduced motion" | the motion function over 60 s; the hook's loop count |
| S316-AC6 | unit | "S316-AC6: he stands where he stood" | yard plan, land plan, S103-AC14's three views |
| S316-AC7 | unit, e2e | "S316-AC7: inside the caps" | triangle and draw counts for each look; S303's and S111's caps tests |
| S316-AC8 | unit, e2e | "S316-AC8: the words stay" | S101's words and e2e tests, unchanged |
| S316-AC9 | manual | look-and-judge | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Revert the pull request. Nothing is stored.

## Risks and open questions

- Yellow stands near a timber tower's ochre on a company's land. He is a person beside a cart, so shape tells them apart; Faiz judges.
- Software rendering here cannot show the real look or speed.
