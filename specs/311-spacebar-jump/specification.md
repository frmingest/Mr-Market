# S311: Jump with the spacebar

| | |
|---|---|
| Spec issue | #341 |
| Area | 3D |
| Roadmap sprint | Sprint 4 |
| Written by | main session, from Faiz's message of 2026-12-21 |

## In plain words

Press Space and the hero jumps, as in Faiz's Aladdin game: about 1.4 m high, back down in two thirds of a
second. Hold Space to keep jumping. Walls, boxes and towers still block the hero in the air, so there is no way over
them. The phone has no jump.

## User stories

- **S311-US1.** As the owner, I want the hero to jump when I press Space, so the yard moves like Aladdin.
- **S311-US2.** As a player using a button, a card or a text field, I want Space to keep its usual job there.

## Acceptance criteria

### S311-AC1 (US1): the jump's arc is Aladdin's

- **Given** the hero on the ground
- **When** a jump starts
- **Then** its upward speed is 8.5 m/s and falls by 25 m/s every second, in fixed 1/60 s steps (speed first, then
  height): the feet are highest at step 20, 1.375 m up, and are back on the ground on step 40, the first step at or below it, where the height is set to exactly 0;
  never below 0
- Test level: unit

### S311-AC2 (US1): when Space jumps

- **Given** the yard with a keyboard
- **When** the player taps or holds Space
- **Then** a tap gives one jump, even when the key is let go before the next step; holding Space starts a new jump
  on the first step after each landing; Space in the air never lifts the hero higher, and a tap in the air is
  forgotten, not saved for the landing
- Test level: unit, e2e

### S311-AC3 (US1): moving in the air

- **Given** the hero in the air
- **When** move keys and Shift are held, changed or let go
- **Then** the ground speed, stop and turn are those of S310-AC1 and AC2; every wall, box and tower stops the
  hero as it does on the ground, at any height and at 11 m/s; the hero always lands on the yard's ground
- Test level: unit

### S311-AC4 (US2): Space stays with what has focus

- **Given** focus on a button, a link or a text field, or anywhere inside an open dialog (the tower card, the weigh
  panel, the four days, the "What changed?" card, the upload's question)
- **When** the player presses Space
- **Then** the hero does not jump and Space does its usual job there (a focused button is still pressed, also when
  closing a card put the focus back on it); Space with Ctrl, Alt or Cmd does not jump; anywhere else in the yard,
  the guide line's box included, Space jumps and its scroll is stopped; S310-AC9's release rules cover Space, and a jump
  already begun finishes its arc
- Test level: unit, e2e

### S311-AC5 (US1): the camera and the shadow

- **Given** a jump
- **When** frames pass
- **Then** the hero's height is drawn gliding between the fixed steps, as S310-AC12 draws its spot, so the view does
  not shake; the camera's focus rises and falls with the drawn hero and the camera eases to it (S310-AC8); under reduced
  motion, or an unknown preference, the camera stays level and only the hero moves; a phone-tier blob shadow
  stays on the ground
- Test level: unit

### S311-AC6 (US1): the jump is named

- **Given** the yard on a desktop
- **When** it opens
- **Then** the canvas name ends "Hold Shift to run. Press Space to jump."; the visible hint lines do not change;
  the phone's name does not mention Space; the words pass the words lint
- Test level: unit (words), e2e

### S311-AC7 (US1): coming back finds the hero on the ground

- **Given** the hero in the air
- **When** the player opens the Plain view and comes back, or opens the yard afresh
- **Then** the hero stands on the ground with no jump under way: at the spot it left after the Plain view, at the
  start on a fresh visit
- Test level: unit

### S311-AC8 [manual] (US1): it feels like Aladdin's jump

- **Given** the deployed app on a desktop
- **When** Faiz jumps standing, walking, running and against a tower
- **Then** it feels like Aladdin's jump, the camera rises with the hero, and the shadow stays on the ground
- Who looks: Faiz at look-and-judge

## What this replaces

Decision D-066 replaces the "no jump" half of D-025. The "no jump" lines in S301's and S310's constraints and
S310's out of scope give way to this spec. AC6 replaces S306-AC5, which the task PR retires in S306's own spec.

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty, unknown data | Not applicable: no fact shown |
| Error or offline | A failed hero model's plain shape jumps the same (AC1) |
| First visit and return visit | AC7 |
| Phone, portrait | AC5, AC6: no jump button; a keyboard joined to a phone may jump |
| Reduced motion | AC5 |
| Screen reader | AC4, AC6 |

## Constraints

- No physics engine (D-025) and no new library (rule 7). The jump's rules are pure and tested (rule 8).
- 3D standard rule 29, as changed by D-066: flat ground, obstacles block at every height.
- S303-AC8's draw caps hold: 70 on desktop, 45 on phone. Nothing new is drawn.

## Dependencies

- **S310**: the mover, the keys and the camera, on `main`; and S310-AC12, the evenly drawn hero, in PR #345.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: jumping earns nothing and counts nothing |
| **Data check.** | None shown, stored or sent; no library |
| **Truth check.** | No number shown; fog unchanged |
| **Name check.** | No new name or art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Jump in the yard |
| Real fact, identity, taps, Plain view | Unchanged |
| Key labels in game voice | AC6's line |

## Out of scope

- Jumping onto or over boxes, walls or towers; a jump button on the phone.
- A jump clip or sound: the hero keeps its walk, run or idle clip in the air, as in Aladdin.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-21 | Reverse "no jump in v1"? | Yes: "can you add jumping with spacebar" | Faiz, project chat | all; decision #340 |
| 2 | 2026-12-21 | Can the hero land on or clear low boxes? | No: things block at every height, so nobody ends up on a keep or outside the yard | open: Faiz confirms at spec PR | AC3 |
| 3 | 2026-12-21 | A jump button on the phone? | No: he asked for the spacebar | open: Faiz confirms at spec PR | AC6 |
| 4 | 2026-12-21 | Name it in the on-screen hint? | No, as S306 did for Shift: the yard is over its 35 words. The canvas name says it, an accepted exception to player-experience rule 14 | main session | AC6 |
| 5 | 2026-12-21 | Does the camera bob under reduced motion? | No, it stays level | main session | AC5 |
| 6 | 2026-12-21 | After a card closes, focus sits on the button that opened it. Does Space press it or jump? | Press it; a click on the yard gives Space back to the jump. Keyboard players need this | open: Faiz confirms at spec PR | AC4 |
| 7 | 2026-12-22 | A click on a card's plain text, or an answer that locks its button, dropped focus out of the card. Should Space then jump behind it? | No: focus stays in the open card until it closes or the yard is clicked | main session, from the review of S311-T1 | none: AC4 holds |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-21 | First version | AC1 to AC8 added | the spec PR |
