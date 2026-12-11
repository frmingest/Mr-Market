# S304: The hero moves with weight, and the view turns

| | |
|---|---|
| Spec issue | #174 |
| Area | 3D |
| Roadmap sprint | Sprint 2 |
| Written by | main session, from Faiz's message of 2026-12-11 |

## In plain words

The hero speeds up and stops quickly but not instantly, turns fast, and its feet keep pace with the ground. Faiz can
hold the mouse wheel and drag to turn and tilt the view, scroll to come closer, and on the phone drag the yard with a
finger. Walking keys then follow the view.

## User stories

- **S304-US1.** As the owner, I want the hero to move with weight, so walking the yard feels like a game, not a slide.
- **S304-US2.** As the owner, I want to turn the view myself, so I can see a tower or the hero from any side.

## Acceptance criteria

### S304-AC1 (US1): starts and stops with weight

- **Given** the hero standing in the open yard
- **When** a move key is held, then let go
- **Then** the hero reaches full speed (S301's 4 m/s) in 0.12 to 0.25 s and stops in 0.15 s or less, within 0.3 m
  of where the key was let go; a part-tilted stick sets a lower top speed the same way
- **And** S301-AC10's edge cases still hold (no passing through, no sticking, at most 3 steps a frame)
- Test level: unit

### S304-AC2 (US1): turns fast and faces its way

- **Given** the hero moving
- **When** the wanted way changes, up to a full reversal
- **Then** the hero faces within 10 degrees of its moving way in 0.15 s or less; a reversal slows, turns and goes,
  with no sideways slide at full speed
- Test level: unit

### S304-AC3 (US1): feet keep pace

- **Given** the hero model moving at any ground speed
- **When** its walk or run clip plays (S303-AC2 picks which)
- **Then** the clip's pace is the ground speed divided by that clip's own measured speed at 1.6 m, kept between
  0.5 and 2.5 times, so feet neither skate nor race
- Test level: unit

### S304-AC4 (US1, US2): walking follows the view

- **Given** the view turned to any angle
- **When** the player holds up (arrow, W, or the stick pushed up)
- **Then** the hero walks away from the camera; right walks to the screen's right
- Test level: unit, e2e (position from the hook)

### S304-AC5 (US2): turn the view with the mouse wheel button

- **Given** the yard on a desktop
- **When** the player holds the middle mouse button (the wheel) and drags
- **Then** a sideways drag turns the view round the hero; an up-and-down drag tilts it, from 20 to 70 degrees above
  the ground; the page neither scrolls nor starts the browser's own wheel-drag scroll; on release the view stays where
  it was left
- **And** the same works from keys alone (3D standard rule 34): Q and E turn, R and F tilt
- Test level: unit, e2e

### S304-AC6 (US2): turn the view on a phone

- **Given** the yard on the phone tier
- **When** one finger drags the yard, anywhere but the stick
- **Then** the view turns and tilts as in AC5, and the stick keeps walking under another finger at the same time
- Test level: e2e (390 x 844, touch)

### S304-AC7 (US2): come closer and step back

- **Given** the yard
- **When** the player scrolls the wheel, presses + or -, or pinches two fingers on the yard
- **Then** the camera moves between 0.6 and 1.6 times S301's fit distance, and the page does not scroll or zoom
- Test level: unit, e2e

### S304-AC8 (US2): every visit starts behind the hero

- **Given** a fresh visit to the yard
- **When** it opens
- **Then** the view is S301's: behind and above the hero at 50 degrees, at the fit distance; nothing is stored
- Test level: unit, e2e

### S304-AC9 (US2): reduced motion

- **Given** reduced motion, or an unknown preference
- **When** the view is turned, tilted or zoomed
- **Then** it moves only while the player's input moves it, with no glide after release (3D standard rule 31)
- Test level: unit

### S304-AC10 (US2): the hint names the view

- **Given** the yard
- **When** it opens
- **Then** a second hint line names the view controls in game voice, desktop or phone wording by tier; it passes the
  words lint
- Test level: unit (words), e2e

### S304-AC11 (US2): within budget from every side

- **Given** the sample town with every model drawn
- **When** the scene test turns the view to each of four sides, at the lowest tilt and the furthest zoom
- **Then** S303-AC8's caps hold each time: 70 draws or fewer on desktop, 45 or fewer on phone
- Test level: headless 3D

### S304-AC12 [manual] (US1, US2): it feels right

- **Given** the deployed app
- **When** Faiz walks and turns the view on his desktop and phone
- **Then** the hero feels responsive and grounded, the view goes where he drags it, and nothing hides the hero
  for long
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | Not applicable: movement and view do not read the town |
| Unknown data | Not applicable: no fact shown |
| Error or offline | Not applicable: no fetch; a failed hero model keeps the shape, which moves the same (AC1, AC2) |
| First visit and return visit | AC8 |
| Phone, portrait | AC6, AC7, AC11 |
| Reduced motion | AC9 |
| Screen reader | AC10 (the hint is in the canvas name, like S301's walk hint) |

## Constraints

- No new mesh: draws and triangles stay inside S303-AC8's caps from any view (AC11).
- Logic is pure and tested: the mover, the clip pace and the view (constitution rule 8).
- No new library (rule 7). Nothing stored in the browser.
- Top speed stays S301's 4 m/s; the mover's fixed 1/60 s step stays.

## Dependencies

- **S301**: the mover (AC2, AC10), the camera follow and fit (AC2), the walk hint (key labels).
- **S303**: the hero's clips (AC2) and the draw caps (AC8).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no reward, timer or price; turning the view earns nothing |
| **Data check.** | No data shown, stored or sent; the view is forgotten on leaving; no new library |
| **Truth check.** | No number shown; fog still means unknown from any side |
| **Name check.** | No new name or art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk the hero and look round the yard |
| Real fact shown visually | None new |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Walk: 0 taps after sign-in |
| Plain view | Unchanged |
| Key labels in game voice | Desktop: "Hold the wheel and drag to look around. Scroll to come closer." Phone: "Drag the yard to look around." |

## Out of scope

- Camera collision with walls or trees (AC12 judges whether it is needed).
- Right-button or left-button drag, a reset-view key, jumping, a walk/run toggle.
- A new top speed or new clips.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-11 | What feels wrong with the movement? | Read as: instant start and stop, feet that skate (the run clip steps slower than the ground moves), and slow turns | main session; Faiz confirms at spec PR | AC1 to AC3 |
| 2 | 2026-12-11 | Top speed? | Stays 4 m/s | main session; Faiz confirms at spec PR | AC1 |
| 3 | 2026-12-11 | Does the wheel scroll zoom? | Yes, within 0.6 to 1.6 times | main session; Faiz confirms at spec PR | AC7 |
| 4 | 2026-12-11 | Turn only, or tilt too? | Both, tilt 20 to 70 degrees | main session; Faiz confirms at spec PR | AC5 |
| 5 | 2026-12-11 | Does the view swing back behind the hero? | No: it stays where it was left | main session; Faiz confirms at spec PR | AC5 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-11 | First version | AC1 to AC12 added | the spec PR |
