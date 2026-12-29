# S314: People in the yard

| | |
|---|---|
| Spec issue | #508 |
| Area | 3D |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's go-ahead of 2026-12-25 |

## In plain words

Four people stand in the yard: a guard, a scout and two advisors. Walk up to an advisor
and press Talk for one short thought. Nothing is about today's price, buying or selling.

## User stories

- **S314-US1.** As the owner, I want people in my yard, so it feels lived in.
- **S314-US2.** As a newcomer, I want to talk and learn one idea.

## Words used here

| Word | Meaning |
|---|---|
| Oracle | The patient advisor, in a wide purple hat. A role name, not a real person |
| Partner | The blunt advisor, in a knight's helmet. A role name, not a real person |
| Reach | S302's 2 m from the edge of what he stands next to |

## Acceptance criteria

### S314-AC1 (US1): retired in rev 3, replaced by S314-AC9

### S314-AC9 (US1): four people stand

- **Given** the yard or the courtyard, in the practice town or the real town
- **When** the people's model file has loaded
- **Then** a guard, a scout, the Oracle and the Partner each stand in one fixed place in each, the same on every load and in both
  towns; both advisors are in the first view on a desktop and at least one of them on a phone
- **And** they look the same whatever the town, a price or a mood is
- Test level: unit, headless 3D

### S314-AC2 (US1): retired in rev 3, replaced by S314-AC10

### S314-AC10 (US1): nobody is in the way

- **Given** their places
- **When** they are checked against that place's plan
- **Then** each keeps clear of the path's walking width, the start, the cart, the 32 tower places, both buildings, all
  twelve stalls, every solid piece and the wall, with at least 1 m to walk past
- **And** the hero cannot walk through them, and no grass tuft stands where they stand
- Test level: unit

### S314-AC3 (US2): talk to an advisor

- **Given** the hero within reach of an advisor, and nothing nearer
- **When** he presses K, clicks or taps the plate, which says the advisor's name and "Talk (K)", on a phone "Talk"
- **Then** a panel shows the name, one line and two buttons, "Another" and "Walk on"
- **And** "Another" shows that advisor's next line; after the last comes the first; each time the panel
  opens it shows the first line
- **And** Esc or "Walk on" closes it; the hero stands still while it is open
- **And** the guard and the scout have no plate
- Test level: unit, e2e

### S314-AC4 (US2): what they say

- **Given** the lines in the table "What they say"
- **When** they are checked
- **Then** each has 12 words or fewer, names no company, amount of money, today's price or mood, or real person, holds no banned word, and is the
  same for every town
- **And** nothing counts, stores or rewards a talk
- Test level: unit

### S314-AC5 (US1): the file fails

- **Given** the people's file has not loaded, or fails
- **When** the yard draws
- **Then** no person, no plate and no invisible obstacle is there, and all else works as before
- Test level: unit, e2e

### S314-AC6 (US1): inside the caps

- **Given** the fullest yard S303's caps test knows, with the people in it
- **When** it is counted headless from every side
- **Then** 70 draws on a desktop, 45 on a phone and 100,000 triangles still hold, and S312-AC2's first-load limit holds
- Test level: e2e

### S314-AC7 (US2): Plain view, keys, phone and screen reader

- **Given** the Plain view, a keyboard only, a screen reader, or a 390 x 844 phone
- **When** he talks to an advisor
- **Then** the Plain view has a "Talk" button for each advisor that opens the same panel; focus moves in and back; each new
  line is read out once; targets are 44 px or more; the panel shows 35 words or fewer
- Test level: e2e

### S314-AC8 [manual] (US1, US2): Faiz looks

- **Given** the deployed app on his desktop and his phone
- **When** Faiz walks past the four and talks to both advisors
- **Then** they look like they belong with the hero, and the lines are worth a stop
- Who looks: Faiz at look-and-judge

## What they say

| Oracle | Partner |
|---|---|
| The price is his opinion. The business is yours. | What would prove you wrong? Write that down first. |
| You can ignore him every day. He never minds. | Turn it round: how could this business fail? |
| Not knowing is fine. Pretending to know is not. | Owing a lot makes small trouble big. |
| Read one report. It beats watching a hundred prices. | If you can't explain it to a child, keep reading. |
| Good walls are built before the storm. | Being busy is not the same as thinking. |

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | AC9: the people do not depend on the town |
| Unknown data | Not applicable: they show and say no fact |
| Error or offline | AC5 |
| First visit and return visit | AC9, AC3: the same people and the same first line; nothing stored |
| Phone, portrait | AC9, AC6, AC7 |
| Reduced motion | Nothing new moves |
| Screen reader | AC7 |

## Constraints

- Rules 2, 6, 8 and 9. The figures are KayKit's, CC0, from files Aladdin uses; the new file gets its credit row.
- One plate and one key for everything in reach (S107, S109).
- None on lands.

## Dependencies

- **S303** (caps, dressing), **S107** and **S109** (plate and K), **S108** (panel behaviour).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: lines are fixed, name no company or today's price, and nothing counts a talk |
| **Data check.** | Shows, stores and sends no data. One model file; no library or vendor |
| **Truth check.** | No number and no fact. The lines are general sayings, written by hand, not quotations |
| **Name check.** | "The Oracle" and "The Partner" are the handbook's role names (R14). No real person's name or likeness |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Talk to someone in the yard |
| Real fact shown visually | None (life in the yard) |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Talk: walk up, 1 tap |
| Plain view | A "Talk" button for each advisor |
| Key labels in game voice | "Talk", "Another", "Walk on" |

## Out of scope

- Lines about his own companies; quests; more people; people who walk, wave or turn; talk with the guard or the scout.
- People at Pip's Lemonade or on a land.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-25 | The places catalogue puts townsfolk at "later". Now? | Yes: they cost one draw, and Faiz asked for more to see. Decision row D-076 | open: Faiz confirms at spec PR | AC1 |
| 2 | 2026-12-25 | Do the people move? | Not in this version: four moving figures cost about 16 more draws than the phone has left | open: Faiz confirms at spec PR | AC1 |
| 3 | 2026-12-25 | May the advisors speak about his towers? | Not yet: lines from stored facts need their own rules | open: Faiz confirms at spec PR | AC4 |
| 4 | 2026-12-25 | The hero has a dark outline. Do the four? | No: the fullest phone yard stands at 45 of 45 draws, and an outline is one more. An exception to 3D standard rule 23 for these four | open: Faiz confirms at the code PR | AC8 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-25 | First version | AC1 to AC8 added | the spec PR |
| 2 | 2026-12-25 | No outline on the four (log 4) | none | S314's code PR |
| 3 | 2026-12-27 | S319's courtyard | AC1, AC2 retired; AC9, AC10 added | S319 |
