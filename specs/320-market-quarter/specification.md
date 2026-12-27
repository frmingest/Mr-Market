# S320: The Market Quarter

| | |
|---|---|
| Spec issue | #561 |
| Area | 3D |
| Roadmap sprint | 6 |
| Written by | spec-writer |

## In plain words

On your computer, an arch in the courtyard leads to Aladdin's Market Quarter: one lane, with a stall for each company
you follow, by name. Those with no fresh price stand in mist at the far end. Phone and practice town stay as they are.

## User stories

- **S320-US1.** As the owner, I want a market street to walk.
- **S320-US2.** As the owner, I want a stall per followed company, so that I can visit what I study.
- **S320-US3.** As the owner, I want nothing that urges me to act.

## Words used here

**Computer**, **yard** and **courtyard** are S319's. The **hall** is S109's marketplace building. A stall is **priced**
when S109-AC7 gives it a board. Distances are metres from the place's centre.

## Acceptance criteria

### S320-AC1 (US1): the arch

- **Given** a signed-in owner
- **When** his town is drawn
- **Then** only the courtyard has the arch, within 3 m of Aladdin's place (29 east, 8 south), clear of every solid thing
  and reach with 32 towers; he can walk to it
- **And** the yard, on any device, keeps today's stalls and has no arch
- Test level: unit, e2e

### S320-AC2 (US3): what the arch says

- **Given** no, one, three or unread stalls
- **When** drawn
- **Then** it says "Market Quarter" and "No stalls yet", "1 stall", "3 stalls" or, unread, "? stalls"; never a price or change
- Test level: unit

### S320-AC3 (US1): in and out

- **Given** the hero within 2 m of the arch, or of the road back (38 m south in the Quarter)
- **When** he chooses "Go in" or "Go out" (K or click)
- **Then** S103-AC1's fade shows "The Market Quarter" and he stands 30 m south, facing up the lane; or S103-AC2 returns him
  to the courtyard, where a reload also starts
- **And** no Quarter file is fetched before "Go in"
- Test level: unit, e2e

### S320-AC4 (US1): Aladdin's lane

- **Given** the Quarter
- **When** drawn
- **Then** it is round, radius 44, his limit; a boardwalk runs up the middle, banners stand in pairs, a house closes the
  north end; S318's light holds, no storm shows
- **And** no solid things overlap; he can walk to the road back and every stall
- Test level: unit, headless 3D

### S320-AC5 (US2, US3): stalls and goods

- **Given** up to twelve stalls
- **When** placed
- **Then** they face in pairs, 7.5 m either side of the middle, west before east, the first 18 m south, each next 7 m north;
  stalls with no fresh price start a new pair
- **And** priced ones come first, the rest last, both in S109's name order
- **And** another price, equally fresh, moves no stall and changes no shape, colour or mark; goods are one of Aladdin's four
  sets, by the company's identity alone, never money
- Test level: unit

### S320-AC6 (US2): the quiet stretch

- **Given** some stalls without a fresh price
- **When** drawn
- **Then** they stand in mist after 8 m of extra empty lane, under a sign "No fresh price"; without any, no mist or sign;
  with only such stalls, no empty lane
- Test level: unit, headless 3D

### S320-AC7 (US2, US3): what a stall says

- **Given** Pip's Lemonade followed, last close 40.00 NOK on 2026-12-01
- **When** he walks the lane
- **Then** its stall bears its name and S109-AC7's board or mist, no number
- **And** within 2 m a plate says "Pip's Lemonade", "40.00 NOK, 1 Dec 2026" and "Look in (K)"; with no fresh price, S109's
  "No price:" and reason instead; a long name is cut on the stall, whole on the plate
- Test level: unit, e2e

### S320-AC9 (US2): nothing shows twice

- **Given** followed companies
- **When** courtyard and Quarter are drawn
- **Then** stalls stand only in the Quarter; the courtyard keeps the hall, in mist with no answer
- Test level: unit, e2e

### S320-AC10 (US2): following and stopping

- **Given** the hall, or a stall in the Quarter
- **When** he looks in
- **Then** S109's panel opens; from a stall, focus starts on that company's row
- **And** where the courtyard shows, Follow says "Pip's Lemonade has a stall in the Market Quarter."; in the yard, as today; changes show when the panel closes, without a
  reload, the hero never inside a stall
- Test level: unit, e2e

### S320-AC11 (US2): empty, unread

- **Given** no stalls, a waiting answer, or a failed one
- **When** he is in the Quarter
- **Then** a sign says "No stalls yet. Follow a company at the Marketplace."; or the lane is in mist, no sign; or in
  mist with "Your list did not load."
- Test level: unit, e2e

### S320-AC12 (US1): failure leads home

- **Given** "Go in" pressed
- **When** the Quarter's code fails to load or draw
- **Then** he is where he stood in the courtyard, told "The Market Quarter could not open."
- **And** a slow or failed model file leaves plain shapes and every fact
- Test level: e2e

### S320-AC13 (US1, US2): Plain view, keys, screen reader

- **Given** the Plain view, a keyboard or a screen reader
- **When** he uses the Quarter
- **Then** the courtyard's Plain view opens it, with or without 3D: each stall's name, price and date or reason in AC5's
  order, with "Look in" (spoken with the name); AC11's lines; "Go out"
- **And** Plain view and 3D show the same place; all works by keyboard; the arrival and each near plate are read once; at
  most 35 fixed words show
- Test level: unit, e2e

### S320-AC14 (US1): budget

- **Given** twelve stalls: all priced, none priced, mixed
- **When** counted headless along the lane, both ways
- **Then** at most 150 draws, 200,000 triangles and 3 MB of models; ten visits leave no more in memory than one; the
  courtyard with its arch keeps S319-AC12's limits
- Test level: headless 3D, e2e

### S320-AC15 [manual] (US1): fast enough

- **Given** the deployed Quarter on Faiz's computer
- **When** he runs the speed check there twice, up the lane and back
- **Then** both averages reach 30 frames a second (target 45) and go in the performance table; if not, scenery is
  lightened, never facts
- Who looks: Faiz at look-and-judge

### S320-AC16 [manual] (US1, US2, US3): Faiz looks

- **Given** the deployed app, two companies followed
- **When** he walks the lane and back
- **Then** it feels like Aladdin's, he finds both, and nothing urges him to act
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty, unknown, stale, error | AC6, AC7, AC11, AC12 |
| Return visit | AC3; nothing stored |
| Phone | AC1 |
| Reduced motion, screen reader | AC3 (instant cut), AC13 |

## Constraints

- Rules 2, 6 to 9; ET-9: no order, count or mark by nearness to a wanted price.
- D-078. No new library; only CC0 models.

## Dependencies

- **S319** lands first. **S109** gives the facts, **S103** the move. Its code PR revises S109 and S319 on stalls.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: name order, no price change, alert or reward. Owner's-mind test: pass |
| **Data check.** | S109's stored facts; nothing new stored or sent |
| **Truth check.** | Dated stored closes; the count is tested code; unknown is mist |
| **Name check.** | Plain words; Aladdin's CC0 art |

**Game page fields:** Verb and scene: stroll a market lane. Real fact: a stall per followed company. Identity score
target: 2. Main task: "Go in", "Look in", 2 taps.

## Out of scope

- Aladdin's nearest-price order, pennants, gaps, lamps and "in range" count (rule 6); Sal; the Hype Booth; a phone Quarter.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-27 | Aladdin's order, nearest price first? | No: by name | rule 6, ET-9 | AC5 |
| 2 | 2026-12-27 | Do stalls leave the courtyard, the hall staying? | Recommended: yes | open: Faiz | AC9 |
| 3 | 2026-12-27 | Price only when he walks up? | Recommended: yes, as S103-AC6 | open: Faiz | AC7 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-27 | First version | AC1 to AC7, AC9 to AC16 | spec PR |
