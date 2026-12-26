# S101 plan: Mr Market's cart in the yard

| | |
|---|---|
| Spec | `specs/101-mr-market-cart/specification.md`, rev 3 |
| Spec issue | #172 |

## In plain words

Mr Market and his cart stand a few steps ahead of where you arrive in the yard, built from plain shapes, in one of
six still poses. A slate on screen names the tower and his shouted line. "Weigh it" opens a small panel with the price,
the three worth guesses and their dates, all as the server sent them. The Plain view gets the same lines.

The browser decides nothing about money: the mood is S501's, sent in the world answer. The browser only picks which
tower he shouts today: the next name each calendar day.

Choices for Faiz: the cart shows one tower a day in name order, and the poses are still (no animation) in this spec.
Biggest risk: the yard's draw caps; the cart is batched to 8 draws or fewer. Undo: revert the task PRs.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | A pure `world/cartLogic.ts`: `cartTower(towers, asOf)` sorts names by code-unit order and takes index (whole days from 1970-01-01 to `asOf`) mod count; `asOf` is the answer's own date (no clock, no timezone); null or not a date: index 0; the index wraps; no towers: null. Empty or repeated names keep the answer's order among equals and never throw. `cartLook(tower, fetchState)` returns one of `gloomy`, `glum`, `cheery`, `giddy`, `masked`, `asleep`, `empty` (no towers) or `unreachable`. A mood value the client does not know is `masked`, never a mood | Largest tower first (compares sizes: refused by S401-AC4's lint); the tower nearest the figure | AC28; the design source's fallback when no frames exist; no amount is read | C1, C2, C8 |
| 2 | `data/words/cart.ts` holds the buttons, his six lines, the empty and unreachable lines and "Mr Market". A line takes the price as the server's `amount` and `currency` strings, unformatted. Masked with no price uses "Its worth? Who knows!" | Formatting numbers in the browser | No maths in the browser; the words lint judges every string (AC13) | C1, C6 |
| 3 | `world/cartPoses.ts`: a pure table per look: body tilt, head and arm angles, and which props show (rain cloud, juggling balls, mask, mist pan, shutters, "Back soon" board, scale tilt to worth or to price). A unit test proves the six prop and pose sets differ pairwise | Six model files | Silhouettes are data, testable; no licence rows (AC1, AC21) | 3D 17, C8 |
| 4 | `world/MrMarket.tsx` draws the figure, cart and props from boxes, cylinders and spheres in four shared materials, merged per material with the existing `engine/assets/staticBatchLogic.ts`. Cap: 8 draws on either tier; desktop casts shadows, phone does not | Separate meshes (about 30 draws) | Keeps the yard under S303's 70 desktop and 45 phone with the sample town | 3D 1, C8 |
| 5 | Poses are still: no animation loop, so reduced motion needs no branch and `activeLoops` is unchanged | An idle bob | AC30; no frame cost. S316 brought motion, and its plan's decision 4 replaces this row | 3D 31 |
| 6 | The cart spot joins `places/practice-yard/plan.ts`: x 2, z 7 (about 3.6 m from the spawn, inside the camera's 5 m fit radius), facing the arrival camera, with a 2.4 by 1.6 m collider. A unit test proves it overlaps no tower row, dressing box or yard box, and sits inside the start camera's view from `cameraOffset` | The yard's gate (there is none) | AC23: 0 taps to see him | C8 |
| 7 | The slate is HTML over the canvas (`hud/CartSlate.tsx`), not 3D text: the tower's name and his line. Its accessible name is "Mr Market", the tower's name, then S501's spoken text from `data/words/mood.ts` (label, then the answer's reason, else the line). No live region: it changes only on a reload | 3D text with a font file | Readable, no font asset, screen readers get one fixed sentence (AC27, AC18) | C6 |
| 8 | "Weigh it" (`hud/WeighPanel.tsx`) opens a dialog; focus moves to its heading; "Let him talk" and Escape close it and return focus. Its lines come from a pure `weighLines(tower)` in `plain/cartLines.ts`: price and date; low, middle and high with currency and date; S501's label; each missing part shows the answer's reason. The Plain view adds "Mr Market, plain" with the same lines | A 3D worth post with a sliding price (needs placing a price between guesses: browser maths) | One tap (AC5); one source for both views | C1, C2 |
| 9 | Unreachable: no cart; one mist disc at the cart spot (1 draw) and a HUD line "Couldn't reach the market today." | Only the HUD line | AC15's mist patch | C2 |
| 10 | The test hook gains `cart(): string`, the look id only (like `models()`), never a name or number | Full tower on the hook | S301-AC8: the hook holds no fact | C8 |
| 11 | Browser tests fulfil `/api/world` from the sample town, filtered to one tower per look where a test needs a given look; no new fixture file | New fixture files | S402's checked-in copy already holds all six moods | C9 |

## Data

None. No table, field or migration.

## API contracts

None. The world answer (S401) already carries mood, price, worth range and dates.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `world/cartLogic.ts`, `world/cartPoses.ts`, `plain/cartLines.ts` (+ tests) | New, pure | none |
| `world/MrMarket.tsx`, `world/YardScene.tsx` | New figure and cart; mounted in the yard | at most 8 draws, about 3,000 triangles |
| `hud/CartSlate.tsx`, `hud/WeighPanel.tsx`, `hud/hud.css` | New HUD; buttons 44 px | none |
| `plain/YardPlain.tsx` | "Mr Market, plain" block | none |
| `data/words/cart.ts` | New words | words lint |
| `places/practice-yard/plan.ts`, `engine/testHook/testHook.ts`, `world/hookBridge.ts` | Cart spot; `cart()` on the hook | none |

## Dependencies

- Depends on: S501 (mood rule, contract, `mood.ts`), S401-T8 (mood in the world answer), S302, S303; all on `main`.
- New libraries or services: none.
- Settings or env vars: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S101-AC1 | unit, headless 3D | "S101-AC1: four moods, four poses", "S101-AC1: the cart draws each mood" | sample town |
| S101-AC2 | unit, headless 3D | "S101-AC2: Masked draws a mask and mist, no pose" | sample town, Masked tower |
| S101-AC5 | e2e | "S101-AC5: Weigh it opens the panel in one tap" | sample town |
| S101-AC12 | e2e | "S101-AC12: no write request from the cart" | network log |
| S101-AC13 | unit | "S101-AC13: cart words pass the lint and count nothing" | `cart.ts` |
| S101-AC15 | e2e | "S101-AC15: no world answer, mist and one line" | aborted route |
| S101-AC17 | manual | playtester's answers in `evidence.md` | |
| S101-AC18 | e2e | "S101-AC18: a minute at the cart changes nothing" | clock moved forward |
| S101-AC19 | unit | "S101-AC19: the turn is in name order" | made-up names |
| S101-AC21 | manual | greyscale photo per look in `evidence.md` | |
| S101-AC22 | e2e | "S101-AC22: nothing opens by itself" | sample town |
| S101-AC23 | manual | tap counts and phone fit in `evidence.md` | |
| S101-AC25 | unit, e2e | "S101-AC25: no price change in any cart string" | pattern test |
| S101-AC26 | e2e | "S101-AC26: sample mode, one Practice marker" | sample town |
| S101-AC28 | unit, e2e | "S101-AC28: one tower a day, first with no date, empty cart" | made-up names |
| S101-AC29 | unit, headless 3D | "S101-AC29: Asleep shows shutters and the reason" | sample town, Asleep tower |
| S101-AC30 | unit, e2e | "S101-AC30: the cart reads its spoken text"; "S101-AC30: under reduced motion the cart is still" | sample town |

## Reviewers this plan needs

`constitution-auditor` (rules 1, 2, 6, 8), `player-checker` (taps, words, phone, draws), `spec-checker`.
`economy-checker` is not needed: no number is computed; the day turn counts days, not money.

## Rollback

Revert the task PRs. Nothing is stored, so no data to clean.

## Risks and open questions

1. Draw caps: if the batched cart passes 8 draws, drop shadows on the cart first, then merge the props into the cart's material.
2. A name order by code units puts capitals before lower case; names in the sample town all start with capitals. Changing to a locale order later is a spec revision (AC28).
3. Still poses may read as dull; motion is a later spec, never a reward.
