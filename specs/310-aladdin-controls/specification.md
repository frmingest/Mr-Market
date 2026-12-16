# S310: Keyboard and mouse controls as in Aladdin

| | |
|---|---|
| Spec issue | #295 |
| Area | 3D |
| Roadmap sprint | Sprint 2 |
| Written by | main session, from Faiz's message of 2026-12-16 |

## In plain words

The hero and the view handle exactly as in Faiz's Aladdin game. Click the yard to take the mouse and look
round by moving it; Esc lets go. The wheel steps the camera in and out. The hero walks fast, runs faster
with Shift, starts and stops at once, and jumps with Space. Every number below is Aladdin's (`frmingest/aladdin` at `7ced1af`).

## User stories

- **S310-US1.** As the owner, I want the hero to move as it does in Aladdin, so the yard feels like the game I know.
- **S310-US2.** As the owner, I want to look round with the mouse as in Aladdin, so I do not hold a button to turn the view.

## Acceptance criteria

### S310-AC1 (US1): walk and run speeds, at once

- **Given** the hero standing in the open yard
- **When** a move key is held, then let go, with or without Shift
- **Then** the hero moves at 6 m/s, or 11 m/s with Shift, from the first 1/60 s step, and stops from
  the first step after the key is let go; two keys are no faster than one; a part-tilted stick moves at
  its share of the speed; S301-AC10's edge cases still hold
- Test level: unit, e2e

### S310-AC2 (US1): turns to face its way as in Aladdin

- **Given** the hero moving
- **When** the wanted way changes, up to a full reversal
- **Then** the hero moves the new way at once and its facing eases toward it at Aladdin's rate (12 per second):
  within 10 degrees of a reversal by 0.25 s, never snapped; standing still it keeps its facing
- Test level: unit

### S310-AC3 (US1): Space jumps

- **Given** the hero on the ground
- **When** Space is pressed
- **Then** the hero leaves the ground at 8.5 m/s and falls under Aladdin's 25 m/s², about 1.45 m at the top and 0.68 s
  in the air; Space in the air does nothing, held Space jumps again on landing; it walks and is blocked
  by towers and walls in the air as on the ground; the camera follows it up
- Test level: unit, e2e

### S310-AC4 (US2): click to capture the mouse and look

- **Given** the yard on a desktop
- **When** the player clicks the yard with the left button, then moves the mouse
- **Then** the mouse is captured (pointer lock) and every move turns the view 0.0025 radians a pixel: right turns the view
  right, down raises the camera; Esc lets go; if the browser refuses the capture, holding the left button and
  dragging does the same; the middle button no longer turns the view
- **And** keys still do it (3D standard rule 34): Q, E, R and F as S304 set them
- Test level: unit, e2e

### S310-AC5 (US2): look up a tower

- **Given** the view
- **When** the player tilts it as far as it goes either way
- **Then** the tilt runs from -1.4 to 1.25 radians; below 0.05 radians the camera height stays at 0.05 and
  only its aim lifts, so from a tower's foot the player can look up it
- Test level: unit

### S310-AC6 (US2): the wheel steps in and out

- **Given** the yard
- **When** the player turns the wheel one notch, presses + or -, or pinches
- **Then** a notch moves the camera 0.8 m (toward the hero when scrolled up), whatever the notch's size; the
  camera stays 3 to 11 m from the hero's head; + and - and the pinch keep S304's rates within those limits;
  the page does not scroll or zoom
- Test level: unit, e2e

### S310-AC7 (US1, US2): every visit starts as in Aladdin

- **Given** a fresh visit to the yard, any screen shape
- **When** it opens
- **Then** the camera stands behind the hero, 0.45 radians up, 7 m from a point 1.5 m above its feet, aimed at
  that point, with a 60-degree view from top to bottom; nothing is stored
- **And** this replaces S308-AC1's start view
- Test level: unit, e2e

### S310-AC8 (US1, US2): the camera follows

- **Given** the hero moving, the view turned to any angle
- **When** frames pass
- **Then** the camera eases to its place at Aladdin's rate (14 per second); under reduced motion, or an unknown
  preference, it is in its place every frame (3D standard rule 31); S304-AC4 and AC9 still hold
- Test level: unit

### S310-AC9 (US1): keys let go when they should

- **Given** keys held in the yard
- **When** the window loses focus, the tab hides, the right-click menu opens, or the mouse is captured or freed
- **Then** every key counts as let go and the hero stands; a key pressed with Ctrl, Alt or Cmd, or typed in a
  text field, moves nothing; letting a key go always counts; Shift alone moves nothing
- Test level: unit, e2e

### S310-AC10 (US2): the hint names the controls

- **Given** the yard on a desktop
- **When** it opens
- **Then** the view hint line names the click, Esc, the wheel, Shift and Space in game voice and passes the
  words lint; the phone's hint is unchanged
- Test level: unit (words), e2e

### S310-AC11 [manual] (US1, US2): it feels like Aladdin

- **Given** the deployed app
- **When** Faiz walks, runs, jumps and looks round on his desktop
- **Then** it handles as Aladdin's courtyard does
- Who looks: Faiz at look-and-judge

## Criteria this replaces

Each is retired in its own spec by the task PR that changes its code: S304-AC1 and AC2 (weight) by AC1 and
AC2; S304-AC5 (middle button) by AC4; S304-AC7 (zoom range) by AC6; S304-AC10 (hint) by AC10; the run with
weight, S306-AC1 to AC4, by AC1, AC2 and AC9; S308-AC1 (start view) by AC7. S304-AC11's draw caps hold at
S310's lowest camera and furthest distance.

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | Not applicable: no town read |
| Unknown data | Not applicable: no fact shown |
| Error or offline | AC1: a failed hero model's shape moves the same |
| First visit and return visit | AC7 |
| Phone, portrait | AC7 (same start); phone controls stay S304-AC6's |
| Reduced motion | AC8 |
| Screen reader | AC10 |

## Constraints

- Mover, view and camera are pure and tested (rule 8). No new library (rule 7). Nothing stored.
- S303-AC8's draw caps: 70 on desktop, 45 on phone.

## Dependencies

- **S304**: the view, keys, phone gestures, clip pace. **S306**: Shift. **S308**: the start view it replaces.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no reward, timer or price; moving earns nothing |
| **Data check.** | No data shown, stored or sent; no new library |
| **Truth check.** | No number shown; fog still means unknown from any side |
| **Name check.** | No new name or art; Aladdin is Faiz's own game |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk, run, jump and look round the yard |
| Real fact shown visually | None new |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Walk: 0 taps after sign-in |
| Plain view | Unchanged |
| Key labels in game voice | Desktop: "Click the yard to look around, Esc lets go. Scroll to come closer. Shift runs, Space jumps." |

## Out of scope

- Aladdin's E to use, its touch controls, camera collision, a jump clip.
- The clip pace limit: above about 6 m/s the run clip holds at S304-AC3's 2.5 times; AC11 judges the feet.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-16 | Add Aladdin's Space jump? | Yes, as Aladdin's | open: Faiz answers on the thread card | AC3 |
| 2 | 2026-12-16 | Keep Q, E, R, F, + and -? | Yes: rule 34 needs a key path for the mouse | main session | AC4, AC6 |
| 3 | 2026-12-16 | Phone controls too? | No: asked for keyboard and mouse only | main session | Out of scope |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-16 | First version | AC1 to AC11 added | the spec PR |
