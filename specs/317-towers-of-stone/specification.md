# S317: Towers of stone, brick and wood

| | |
|---|---|
| Spec issue | #543 |
| Area | 3D |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's messages of 2026-12-26 |

## In plain words

Each tower's wall gets the pattern of what it is made of: big dark blocks, grey stone, small bricks, boards, or rotten
boards with gaps. Towers with a known wall also get narrow windows. A tower nobody has read yet stays bare and
windowless. Nothing about a company changes.

## User stories

- **S317-US1.** As the owner, I want my towers to look built, so that the town is worth walking through.
- **S317-US2.** As the owner, I want to see what a wall is made of up close, so that I do not depend on its colour.

## Words used here

| Word | Meaning |
|---|---|
| Wall word | S401's word for a company's walls: basalt, granite, brick, timber, rotted, not applicable, or unsurveyed, called unread here as in S313 |
| Pattern | The joints, blocks or boards drawn on a wall |
| Window | A narrow slit with a stone frame on a tower's shaft |

## Acceptance criteria

### S317-AC1 (US1, US2): each wall word has its own pattern

- **Given** a tower with a known wall word
- **When** it is drawn
- **Then** its shaft and crown show that word's pattern from the table "Patterns", over the same wall colour as today
- **And** no two words share a pattern, and the same word gives the same pattern for every company
- Test level: unit, headless 3D

### S317-AC2 (US2): nobody has read it, so it is bare

- **Given** a tower whose wall is unread, or a wall word the game does not know
- **When** it is drawn
- **Then** it has S313's bare chalk, scaffold and foot mist, with no pattern and no window
- Test level: unit, headless 3D

### S317-AC3 (US1): windows

- **Given** a tower with a known wall word
- **When** it is drawn
- **Then** each side of the shaft has one column of windows, evenly spaced from above the door to below the crown band, as many as fit
  whole; a tiny tower has none
- **And** a window depends on the tower's height only, never on the wall, a price or a mood
- **And** no window is cut by the door, the crown band or an edge; S313's cloud may hide one
- Test level: unit

### S317-AC4 (US2): the wall is not flattered

- **Given** the weak words timber and rotted beside the strong words
- **When** they are drawn
- **Then** rotted has dark gaps and uneven boards, timber plain boards; the battlements and the lean of S307 and S308 stay
- **And** between any two of the seven wall looks, the difference of average colour is at least half of the smallest such
  difference today; in greyscale, pattern and battlements tell them apart
- Test level: unit (average shade of each pattern), headless 3D

### S317-AC5 (US1): far away it stays calm

- **Given** a tower far from the camera, or the view turning
- **When** its pattern's joints would be thinner than a screen dot
- **Then** they fade out into the wall's own colour, with no shimmer
- Test level: unit (the fade's rule), manual in AC8

### S317-AC6 (US1): it costs no draw and no triangle

- **Given** the fullest yards S303's caps tests know
- **When** they are counted headless
- **Then** draws and triangles are the same as before this spec, and nothing new is downloaded
- Test level: e2e

### S317-AC7 (US1): a tower always stands

- **Given** a company's land, a lost 3D picture that comes back, or a new answer that changes a wall word
- **When** the tower is drawn again
- **Then** the pattern and windows are there and follow the new word at once
- Test level: unit, e2e

### S317-AC8 [manual] (US1, US2): Faiz looks

- **Given** the deployed app on his desktop
- **When** Faiz walks along the first row of towers
- **Then** he can say what each wall is made of, nothing shimmers as he walks, and rotted looks worse than granite
- Who looks: Faiz at look-and-judge

## Patterns

| Wall word | Pattern |
|---|---|
| Basalt | Large blocks with pale joints, as the stone is nearly black |
| Granite | Middle-sized blocks with dark joints |
| Brick | Small bricks with pale joints |
| Timber | Upright boards |
| Rotted | Uneven upright boards with dark gaps |
| Not applicable | Large smooth slabs with thin joints |
| Unread | None |

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | Not applicable: no tower, nothing to draw |
| Unknown data | AC2, AC3 |
| Error or offline | Not applicable: no file; a failed answer draws no towers, as now |
| First visit and return visit | AC1: the same every load; nothing stored |
| Phone, portrait | AC6 |
| Reduced motion | Not applicable: nothing moves |
| Screen reader | Not applicable: no words change; the Plain view already says the wall |

## Constraints

- Rules 2, 7 and 8. The pattern reads the wall word only, never a number.
- 3D standard rules 17 and 20: colours from the token file; no colour stands alone.
- The door, plinth, flags, seals, ravens and rings stay as they are.

## Dependencies

- **S316** merges first: both count the yard. **S307** and **S308** (keeps, crowns), **S313** (unknown looks), **S303** (caps), **S312** (a lost picture).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: nothing is earned, and no look follows a price |
| **Data check.** | Draws the wall word already sent. Stores and sends nothing; no library or file |
| **Truth check.** | No number. Unread stays bare; windows carry no fact |
| **Name check.** | No new name |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk among towers of stone, brick and wood |
| Real fact shown visually | The wall word, by pattern as well as colour |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Look: 0 taps |
| Plain view | Unchanged |
| Key labels in game voice | None |

## Out of scope

- Light in the windows: S318. Roofs, banners and ivy. The yard's own wall and the two buildings.
- What a wall word means.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-26 | Can a window be read as "someone looks after this company"? | Every read tower has them alike, so they say only that the walls have been read, which the scaffold says too | open: Faiz confirms at spec PR | AC2, AC3 |
| 2 | 2026-12-26 | Models from the free pack instead? | No: a model has one height and one wall, and the caps have no room for 32 | open: Faiz confirms at spec PR | AC1, AC6 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-26 | First version | AC1 to AC8 added | the spec PR |
