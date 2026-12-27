# S313: Every holding stands as a tower

| | |
|---|---|
| Spec issue | #448 |
| Area | 3D |
| Roadmap sprint | Sprint 5 |
| Written by | main session, from Faiz's message of 2026-12-23 |

## In plain words

Every company you hold stands as a stone tower from the day you upload. No more white boxes. If its walls are not
read yet, the tower is bare and has a scaffold round it. If its size is not known, it rises out of a cloud. Each clears
by itself when the fact arrives.

## User stories

- **S313-US1.** As the owner, I want every holding to stand as a tower, so that my town looks like mine at once.
- **S313-US2.** As the owner, I want to see which fact is missing, so that I never read a guess as a fact.

## Words used here

| Word | Meaning |
|---|---|
| Keep | S307's stone tower: plinth, shaft, crown band, battlements, door |
| Unread wall | The answer's wall is "unsurveyed", missing, or a word the browser does not know |
| Unknown size | The answer's size is missing or a word the browser does not know; a stale price reaches the browser this way (S302) |
| Scaffold | Four poles, two rings of rails, a slanting brace on each side and loose planks on top, round the shaft |
| Cloud | See-through mist round the upper shaft, below the crown |
| Foot mist | Thin see-through mist at the tower's foot |

## Acceptance criteria

### S313-AC1 (US1, US2): an unread wall is a bare tower in a scaffold

- **Given** a tower with a known size and an unread wall
- **When** the yard draws it
- **Then** it is a keep at S302's height for its size, in a bare chalk colour that no wall word uses, with a crown band
  and no battlements, a scaffold from the ground to its top and foot mist; no cloud
- Test level: unit

### S313-AC2 (US1, US2): an unknown size rises out of a cloud

- **Given** a tower with an unknown size and a known wall
- **When** the yard draws it
- **Then** it is a keep in its wall's colour and battlements, with its top at 3 m, a height no size word uses, and a
  cloud round its upper shaft that ends below the crown band, so the battlements stay in sight; no scaffold and no foot mist
- Test level: unit

### S313-AC3 (US1, US2): both unknown shows both

- **Given** a tower with an unknown size and an unread wall
- **When** the yard draws it
- **Then** it has AC1's bare shaft, scaffold and foot mist, and AC2's 3 m and cloud
- Test level: unit

### S313-AC4 (US2): no unknown looks like a fact

- **Given** every pair of a size word or unknown with a wall word or unread
- **When** their looks are compared
- **Then** no two pairs share all of height, colour, battlements, scaffold and cloud; a scaffold stands exactly when the
  wall is unread; a cloud hangs exactly when the size is unknown; battlements show only for a known wall
- Test level: unit

### S313-AC5 (US1): a fact that arrives changes its own part

- **Given** a drawn tower with both unknown
- **When** a new answer gives its size, and a later one its wall
- **Then** first the cloud goes and the height is the size's; then the scaffold and foot mist go and the wall's colour
  and battlements show; its place does not change
- Test level: unit

### S313-AC6 (US2): the reason still shows, and walking is as before

- **Given** a tower with any unknown
- **When** the figure is within 2 m of its edge, or walks into it
- **Then** its name and each missing fact's reason show, and the guide counts it as fog, both as today; its footprint
  is 1.8 m and holds every part but the cloud
- Test level: unit

### S313-AC7 (US1): it stays light to draw

- **Given** any town of up to 32 towers
- **When** the towers are drawn
- **Then** they take at most nine draws; with 30 towers of mixed facts the yard stays under S303-AC8's caps (70 draws
  desktop, 45 phone, 100,000 triangles), counted headless
- Test level: unit, headless 3D

### S313-AC8 [manual] (US1, US2): Faiz looks

- **Given** the deployed app with his own holdings
- **When** Faiz opens the yard on his desktop and his phone
- **Then** every holding reads as a tower, and he can say which ones miss a price and which miss a report
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | Unchanged: S302-AC13 |
| Unknown data | AC1 to AC4 |
| Stale price | AC2: it reaches the browser as an unknown size with its reason |
| Error or offline | Unchanged: S302-AC12 |
| First visit and return visit | AC5 |
| Phone, portrait | AC7, AC8 |
| Reduced motion | Nothing moves |
| Screen reader | Unchanged: the Plain view names both facts and reasons (S302-AC14) |

## Constraints

- Constitution rule 2 and ET-4 name fog, a pale ghost or mist as the look of unknown: each unknown keeps its mist.
- Shape before colour (ET-16): scaffold and cloud are shapes; the chalk colour never carries the message alone.
- No visible word changes. The guide's "Fog means nobody knows yet." still points at mist.

## Dependencies

- **S302** and **S307**: heights, wall looks, keeps, layout. All on `main`.
- When the code lands, S302 rev 3 retires S302-AC3 and S302-AC4, S307 rev 2 retires S307-AC3 and S307-AC4, and S308 rev 3
  retires S308-AC2 and S308-AC4; AC1 to AC7 here replace them.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: nothing is earned, and no look depends on a price move |
| **Data check.** | Draws the answer's size, wall and reasons, as today. Stores and sends nothing; no library or asset |
| **Truth check.** | No number is shown. Each unknown is drawn as unknown on its own part; no height stands for a guess |
| **Name check.** | No new name. Plain shapes made in code |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk among your own towers |
| Real fact shown visually | Which of size and wall is known, and its value |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Look: 0 taps after sign-in |
| Plain view | Unchanged |
| Key labels in game voice | None |

## Out of scope

- What size and wall words mean, how prices and reports arrive (S405, S407).
- Name plates that show from afar; new models.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-23 | S302 let fog win over a known size. Show the known half instead? | Yes: a price known on Monday should show on Monday, though the report comes on Saturday | open: Faiz (spec PR) | AC1, AC2 |
| 2 | 2026-12-23 | Can a scaffold read as "this company is growing"? | It means "not surveyed yet"; the reason line says so, and Faiz judges | open: Faiz (spec PR) | AC6, AC8 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-23 | First version | AC1 to AC8 added | the spec PR |
| 2 | 2026-12-23 | The build's look: braces and planks on the scaffold, denser foot mist, so short unread towers do not read as boxes | Words only: Scaffold; no criterion changed | S313-T1's |
