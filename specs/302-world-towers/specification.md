# S302: The world's towers drawn, and Practice when the town is made up

| | |
|---|---|
| Spec issue | #96 |
| Area | 3D |
| Roadmap sprint | Sprint 1 |
| Written by | main session, from #96; S301 is at its word limit, so its rev 2 only points here |

## In plain words

After sign-in, the yard asks the server for the one world answer (S401) and draws one simple tower per company:
its height says its size, its wall says its wall, and unknowns stand in fog. When the answer says the town is made
up, "Practice" shows the whole time, so Faiz never mistakes the sample town for his holdings.

## User stories

- **S302-US1.** As the owner, I want to see each company as a tower, so the world shows what I hold.
- **S302-US2.** As the owner, I want "Practice" on screen whenever the numbers are made up, so I never confuse them with mine.
- **S302-US3.** As a player without 3D or with a screen reader, I want the same towers as plain lines, so I miss nothing.

## Words used here

| Word | Meaning |
|---|---|
| World answer | S401's one response: mode, as-of, note and one tower per company (size, wall, mood, reasons) |
| Tower | One simple shape per company in the yard |
| Size step | S401's size class: great, medium, small, tiny, or unknown |
| Wall look | One plain look per S401 wall state: basalt, granite, brick, timber, rotted, unsurveyed, not applicable |
| Fog | The look of an unknown: a grey haze over the tower, never a guessed height or wall |

## Acceptance criteria

### S302-AC1 (US1): one tower per company

- **Given** the signed-in demo stack and a world answer with N towers (the sample town: 30)
- **When** the yard opens
- **Then** the hook reports N towers drawn and still holds no fact (a count is not one; S301-AC8); the yard's ground, walls, boxes and
  figure are unchanged
- **And** above 32 towers, the yard draws the first 32 in the answer's order and one plain line says how many more
  are in the Plain view
- Test level: e2e

### S302-AC2 (US1): size is height, in order

- **Given** towers at each size step
- **When** they are drawn
- **Then** great is taller than medium, medium than small, small than tiny; equal steps are equal heights; no
  height is computed from an amount in the browser (S401-AC4's lint, from S401-T7)
- Test level: unit

### S302-AC3 (US1): wall looks are told apart

- **Given** one tower per wall state
- **When** they are drawn
- **Then** unsurveyed looks like fog (AC4); every other state has its own look, no two alike; colours come from the
  game's tokens
- Test level: unit

### S302-AC4 (US1): unknown is fog, never a default

- **Given** a tower whose size is unknown, or whose wall is unsurveyed
- **When** it is drawn
- **Then** it stands in fog at 3 m, a fixed height that is neither tiny nor the shortest step; its reason shows when
  the figure is within 2 m of the tower's edge. A stale price reaches the browser as an unknown size with its reason
  (S401-AC3), so it is fog too
- Test level: unit

### S302-AC5 (US2): Practice while made up

- **Given** a world answer with mode `sample`
- **When** the yard or the Plain view is open, on desktop or phone
- **Then** "Practice" is on screen at all times and the canvas name says it; with mode `real` it never shows
- Test level: e2e (both modes)

### S302-AC6 (US1): waiting for, or losing, the world answer

- **Given** the answer is pending, fails, takes over 10 s, or the session ends
- **When** the yard opens
- **Then** while pending, the figure walks and no tower or "Practice" shows; a failure or timeout retries once, then
  the yard and the Plain view show one plain line, "The town could not be fetched"; an ended session goes to sign-in
  (S901); no tower from an older answer is drawn
- Test level: e2e

### S302-AC7 (US1): empty town

- **Given** a world answer with no towers (S401-AC8)
- **When** the yard opens
- **Then** no towers stand and the answer's note shows as one plain line
- Test level: e2e

### S302-AC8 (US3): towers in the Plain view

- **Given** any world answer
- **When** the Plain view opens (S301-AC11) or WebGL is off (S301-AC7)
- **Then** one line per tower: company, size step, wall and its reason, in the answer's order; unknowns say
  "unknown" with the reason; "Practice" heads the list in sample mode; with no towers, S301's "Nothing here yet"
  stays, with the answer's note
- Test level: e2e

### S302-AC9 (US1): within budget

- **Given** the sample town in the yard
- **When** the scene test counts (S301-AC5)
- **Then** draws are 40 or fewer on desktop and 25 or fewer on phone, and triangles stay inside the yard's budget
- Test level: headless 3D

### S302-AC10 [manual] (US1): it reads as a town

- **Given** the sample town drawn on the deployed app
- **When** Faiz walks it on his phone
- **Then** he can tell sizes apart, wall states apart and fog from a tower, and "Practice" never leaves the screen
  (S402-AC8)
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC7 |
| Unknown data | AC4, AC8 |
| Error or offline; signed out | AC6 |
| First visit and return visit | AC1 (S401-AC6's 304 draws the same towers) |
| Phone, portrait | AC5, AC9, AC10 |
| Reduced motion | No tower moves; fog does not drift (S301-AC7) |
| Screen reader | AC5, AC8 |

## Constraints

- The browser judges nothing: size step, wall and reasons come from the answer (constitution rules 1 and 2; S401-AC4).
- The yard's budget is unchanged (S301-AC5); no model, sound or picture files.
- Mood is not drawn: Mr Market's cart owns it (S101).

## Dependencies

- **S401**: the world address (S401-T5, #112) and its generated types (S401-T6, #114); S401-T7's lint guards AC2.
- **S402**: the sample town, mode `sample` and its browser copy (S402-T4). **S901**: the session. **S601**: the demo stack.
- **S301**: rev 2 adds S302's towers to the yard's word line and points its Plain view at S302-AC8.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: towers show what is held, never a price move, a timer or a reward |
| **Data check.** | Shows names, size steps, walls and reasons from the world answer; stores and sends nothing new; no new library |
| **Truth check.** | Every look comes from the answer's tested classes; unknown is fog with its reason |
| **Name check.** | Names come from the made-up name list in sample mode; "Practice" passes the banned-word lint. No art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk among towers in the yard |
| Real fact shown visually | Size step and wall state per company |
| Identity score target (0 to 3) | 1: a shape per company, no character yet |
| Main task and taps from a cold load | Look at the towers: 0 taps after sign-in |
| Plain view | AC8 |
| Key labels in game voice | "Practice"; "The town could not be fetched"; size and wall names as S401 writes them |

## Out of scope

- Mood, worth range and price on the tower (S101 and later specs).
- Lands, doors or moving between places (Sprint 4 and S2xx).
- Models, textures, sound; names floating over every tower.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-09 | Revise S301 or a second spec? | Second spec: S301 is at 1,498 of 1,500 words | main session | all |
| 2 | 2026-12-09 | Where do the towers stand? | In the yard, past the two boxes, until Sprint 4's lands; a town place would need a decision against D-001 | Faiz, decision card in the project thread | AC1, words |
| 3 | 2026-12-09 | Is fog a fixed-height grey haze? | Yes, 3 m, so unknown never looks like a size | open: Faiz confirms at spec PR | AC4 |
| 4 | 2026-12-09 | Known size, unsurveyed wall? | Fog wins; the Plain view still says the size | open: Faiz confirms at spec PR | AC2, AC4 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-09 | First version | AC1 to AC10 added | the spec PR |
