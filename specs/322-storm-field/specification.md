# S322: The storm field and people who walk

| | |
|---|---|
| Spec issue | #565 |
| Area | 3D |
| Roadmap sprint | 6 |
| Written by | spec-writer |

## In plain words

Outside the courtyard stands Aladdin's storm field. Your companies form one long wall, facing engines and skeletons.
Start a storm there: prices fall, walls stand. In town, people walk and work.

## User stories

- **S322-US1.** As the owner, I want my companies in one wall, so that I see which to read about.
- **S322-US2.** As the owner, I want to start a storm there, so that a real fall scares me less.
- **S322-US3.** As the owner, I want people walking, so that the town feels lived in.

## Words used here

A **section** is one company's piece of the wall line. The **wall word** is S401's, from the yearly report. **Storm** and
**fall** are S111's: one share for every company. **Reach** is 2 m from a thing's edge.

## Acceptance criteria

### S322-AC1 (US1): where the field lies

- **Given** S319's courtyard
- **When** drawn
- **Then** the field lies at Aladdin's place: its middle 57 m west and 55 m south of the centre, 50 m wide, 34 m
  deep, wall line on the far side, open towards town
- **And** no tree, rock or tilled field stands on it, no solid things overlap, and he can walk from the gate to the tent and
  every section
- **And** the yard has no field or new people, and fetches no file for them
- Test level: unit, headless 3D

### S322-AC2 (US1): one section for each company

- **Given** 1 to 40 companies
- **When** the wall line is drawn
- **Then** the first 12 in the world answer's order have a section each, left to right, all of one size, with the company's name
- **And** past 12, the tent's board adds, when no storm runs, "12 of 40 stand here, by name. The storm panel has them all.", with the real count
- Test level: unit

### S322-AC3 (US1): the wall is the fact

- **Given** every wall word
- **When** sections are drawn
- **Then** each has S317's pattern and colour, as on its tower; a fund ("not applicable") has smooth slabs
- **And** an unread wall, or a word the game does not know, is bare chalk in mist with "?"; no section bears a number
- **And** within reach, a plate gives name, wall word and stored reason
- Test level: unit, headless 3D

### S322-AC4 (US2): the tent starts the storm

- **Given** the hero within reach of the tent
- **When** he presses K or clicks the plate, "Storm tent", "Choose a fall (K)"
- **Then** S111's own panel opens, its words, groups and storm prices unchanged; closing it ends the storm (S111-AC6)
- **And** the camera, not the hero, moves until every section is partly in sight beside the panel at 1440 x 900, and back
  after; reduced motion cuts
- **And** the bell works as before; at most 35 fixed words show, painted company names not counted
- Test level: unit, e2e

### S322-AC5 (US2): prices fall, walls stand

- **Given** a fall of 35%
- **When** the field is drawn
- **Then** S111's dark sky and rain come, the panel says "Prices fell 35%. No wall moved." and the board "Same fall for all."
- **And** every section stays exactly as it was, at any fall
- **And** the field shows no loss, total or order by loss; without a storm the board says "No storm now."
- Test level: unit, headless 3D

### S322-AC6 (US2): the camp is scenery

- **Given** any two world answers and falls
- **When** drawn
- **Then** the camp is one fixed list: catapult, ballista, ram, tent, four still skeletons casting no shadow, two
  banners, four rocks
- **And** none moves, grows or names a company; no banner is red or green
- Test level: unit

### S322-AC7 (US3): six people in town

- **Given** the courtyard
- **When** drawn
- **Then** six new people are there on every load: three walkers, each with a fixed route between two stops inside the
  wall, and three workers in a still working pose, at the marketplace, the Workshop and the Hall of Records
- **And** they have no plate, words or outline and show no fact; S314's four stay as they are
- Test level: unit, headless 3D

### S322-AC8 (US3): one walks at a time

- **Given** the walkers at their stops
- **When** time passes
- **Then** one walks to his other stop, at 1.5 m a second or less; the first is nearest the hero, then the others in
  fixed order
- **And** at most three looping animations run at once: the hero, Mr Market, and one walker or the rain
- **And** in a storm the walker stops, and goes on after it; under reduced motion all stand at their stops
- Test level: unit, e2e

### S322-AC9 (US3): nobody is in the way

- **Given** routes, workers and the courtyard's plan
- **When** checked
- **Then** routes and workers keep 1 m clear of solid things, doors and reaches
- **And** the hero cannot walk through a person; a walker stops 2 m from him, waits, and never shuts him in
- Test level: unit

### S322-AC10 (US1, US2, US3): when something is missing

- **Given** in turn: no companies; no storm prices; a failed model file
- **When** he visits the field
- **Then** in turn: the camp stands and the board says only "No towers yet"; the storm comes with S111-AC9's line; sections and
  tent stand in plain shapes with every fact and key, the rest is left out, with no invisible obstacle
- Test level: unit, e2e

### S322-AC11 (US1, US3): budget

- **Given** S319-AC12's fullest courtyard with field and people, clear and in a storm
- **When** counted headless from every side, at the field too
- **Then** all together stay within 150 draws, 200,000 triangles and 3 MB of models
- Test level: headless 3D, e2e

### S322-AC12 (US1, US2): Plain view, keys, screen reader

- **Given** the Plain view, a keyboard or a screen reader
- **When** he uses it
- **Then** the Plain view is as today: every wall, reason and the "Storm bell" button
- **And** the field works by keyboard; focus moves into the panel and back; plates and board are read once
- Test level: e2e

### S322-AC13 [manual] (US1, US2, US3): Faiz looks

- **Given** the deployed courtyard on his computer
- **When** he runs the speed check twice from arrival to the field, and tries the three falls
- **Then** both averages reach 30 frames a second (target 45); below, scenery is lightened, facts stay
- **And** weak walls look weak, "?" looks unknown, and it feels like weather, not a warning
- Who looks: Faiz at look-and-judge

## States that are easy to forget

Empty, error: AC10, S319-AC1. Unknown, stale: AC3, S407-AC13, S111-AC5. First and return visit: AC7, nothing stored.
Phone: AC1. Reduced motion: AC4, AC8. Screen reader: AC12.

## Constraints

- Rules 1, 2, 6 to 9; 3D standard rule 31 (three loops). Only CC0 models.

## Dependencies

- **S319** first; this code moves any tree off the field. **S111**, **S314**, **S317**.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: he starts the storm, no loss shows, nothing is earned. Owner's-mind test: pass |
| **Data check.** | Facts already served; nothing new stored or sent |
| **Truth check.** | No new number; one fall for all is said aloud; unread stays "?" |
| **Name check.** | "Storm tent" is a plain name |

**Game page fields:** Scene: stand before your wall in a storm. Fact: each wall word. Identity target: 3. Main task:
choose a fall, 2 taps once there.

## Out of scope

- Themed company buildings: S323 (#582).
- A fall for each company, losses in kroner, saved plans.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-27 | Sections differ by what? | Recommended: the stored wall word only | open: Faiz | AC3, AC5 |
| 2 | 2026-12-27 | One walker, or change the three-loop rule? | Recommended: one | open: Faiz | AC8 |
| 3 | 2026-12-27 | Themed buildings in their own spec? | Recommended: yes | open: Faiz | none |
| 4 | 2026-12-27 | No outline on the six, as on S314's four (3D rule 23)? | Recommended: yes, half the cost | open: Faiz | AC7 |

## Revisions

| Rev | Date | What changed | ACs | PR |
|---|---|---|---|---|
| 1 | 2026-12-27 | First version | AC1 to AC13 | spec PR |
