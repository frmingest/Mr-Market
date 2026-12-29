# S111: The storm bell

| | |
|---|---|
| Spec issue | #510 |
| Area | game |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's go-ahead of 2026-12-25 |

## In plain words

A bell hangs in the yard. Ring it and choose how far prices fall: 20, 35 or 50 percent. The sky goes dark and rain
falls. Every price drops, but no tower moves. Then you see which walls are strong,
weak or unknown. Nothing is saved.

## User stories

- **S111-US1.** As the owner, I want to live through a big fall before it happens, so a real one does not scare me.
- **S111-US2.** As the owner, I want to see which of my towers have weak walls when the storm comes, so that I know where
  to read more.

## Words used here

| Word | Meaning |
|---|---|
| Storm | A rehearsal he starts, every price lower by the same share |
| Fall | One of three shares: 20%, 35%, 50% |
| Storm price | A tower's fresh stored price less the fall |
| Fresh | Within S501's price-age limit |

## Acceptance criteria

### S111-AC1 (US1): retired in rev 2, replaced by S111-AC13

### S111-AC13 (US1): the bell

- **Given** the yard or the courtyard, in the practice town or the real town
- **When** he stands within reach of the bell
- **Then** the plate says "Storm bell" and "Ring it (K)", on a phone "Ring it"; any of them opens the panel
- **And** the bell stands in one fixed place in each, clear of the path and everything solid
- Test level: unit, e2e

### S111-AC2 (US1): he chooses the fall

- **Given** the open panel
- **When** he presses "20%", "35%" or "50%"
- **Then** the storm starts at that fall and the panel says, as its heading, "Prices fell 35%. No wall moved."; pressing another
  changes the storm at once
- **And** no fall is chosen for him, and the panel first says "A rehearsal. How far do prices fall?"
- Test level: unit, e2e

### S111-AC3 (US1): the storm in the yard

- **Given** a storm
- **When** the yard is drawn
- **Then** the sky and the light darken within a second and rain falls, the same for all three falls; every tower, flag and
  person stays exactly as it was
- **And** Mr Market, his price and his mood stay as they are
- **And** under reduced motion the sky changes at once and no rain falls
- Test level: unit, headless 3D

### S111-AC4 (US2): whose walls are strong

- **Given** a storm in a town with walls of every kind
- **When** he reads the panel
- **Then** every tower is in one group, by its stored wall: "Strong walls" (basalt, granite), "Middling walls" (brick), "Weak
  walls" (timber, rotted), "Nobody knows" (not known), "No walls" (a fund)
- **And** each group shows its number of towers, opens to the names in the town's own order, and an empty group is not shown
- Test level: unit, e2e

### S111-AC5 (US1): storm prices are exact

- **Given** fresh prices of 80 COIN, 12.345 COIN and 0.07 COIN
- **When** the fall is 35%
- **Then** the storm prices are 52.00, 8.02 and 0.0455; at 20%: 64.00, 9.88, 0.0560; rounded half to even at two
  decimals, four when today's price is under 1
- **And** an open group shows "80.00 to 52.00 COIN" beside each name
- **And** a price that is unknown, zero or less, old or future-dated gives no storm price: its line says "no fresh price"
- Test level: unit, API

### S111-AC6 (US1): it ends when he says so

- **Given** the open panel, a fall chosen or not
- **When** he presses "End the storm", which always shows, or Esc
- **Then** the panel closes and the sky, light and yard are exactly as before
- **And** the closing line, shown during every storm, says "You don't have to do anything."
- Test level: e2e

### S111-AC7 (US1, US2): no push, no score

- **Given** any storm
- **When** the panel shows it
- **Then** no total loss, worth range, rank by loss, colour for good or bad or banned word shows
- **And** nothing is stored, counted or rewarded
- Test level: unit, API

### S111-AC8 (US1): honest about itself

- **Given** any storm
- **When** he reads the panel
- **Then** one line says "Real storms are uneven."
- Test level: unit

### S111-AC9 (US1): when the prices cannot be had

- **Given** the answer with the storm prices fails
- **When** he chooses a fall
- **Then** the storm and the groups still show, and the panel says "No prices came" in place of any price
- **And** with no towers it says "No towers yet"
- Test level: unit, e2e

### S111-AC10 (US1, US2): inside the caps

- **Given** the fullest yard S303's caps test knows, in a storm
- **When** it is counted headless
- **Then** 70 draws on a desktop, 45 on a phone and 100,000 triangles still hold
- Test level: e2e

### S111-AC11 (US1, US2): Plain view, keys, phone and screen reader

- **Given** the Plain view, a keyboard only, a screen reader or a 390 x 844 phone
- **When** he rings the bell
- **Then** the Plain view's "Storm bell" button opens the same panel; focus moves in and back; the sentence for the fall is
  read out once; targets are 44 px or more; with the groups closed, the fixed words are 35 or fewer
- Test level: e2e

### S111-AC12 [manual] (US1, US2): Faiz rings it

- **Given** the deployed app
- **When** Faiz rings the bell and tries the three falls
- **Then** it feels like weather, not like a warning, and the groups match what he knows of his companies
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (nothing held) | AC9 |
| Unknown data | AC4 ("Nobody knows"), AC5 ("no fresh price") |
| Error or offline | AC9 |
| First visit and return visit | AC6: every load starts with a clear sky; nothing stored |
| Phone, portrait | AC10, AC11 |
| Reduced motion | AC3 |
| Screen reader | AC11 |

## Constraints

- Rules 1, 2, 6 and 8: storm prices come from tested code on the server.
- The sky darkens because he rang a bell, never because of a fact.
- No cloud is drawn: a grey one is Mr Market's gloom, a white one means unknown.

## Dependencies

- **S401** (walls, prices), **S501** (price age), **S109** (plate), **S309** (sky), **S303** (caps).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: he starts it, it ends with "You don't have to do anything", and it shows no worth beside a storm price |
| **Data check.** | Shows stored prices and walls to the owner. Stores and sends nothing new |
| **Truth check.** | Tested code. Unknown walls and prices say so; AC8 says what it leaves out |
| **Name check.** | "Storm bell" is a plain name |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Ring the bell, stand in the rain |
| Real fact shown visually | None changes |
| Identity score target (0 to 3) | 3 |
| Main task and taps from a cold load | 2 |
| Plain view | The same panel, no sky |
| Key labels in game voice | "Ring it", "End the storm" |

## Out of scope

- Falls by company: that needs years of prices.
- His written plans; Aladdin's Siege Field; sound.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-25 | The places catalogue puts the storm field at v2. Now? | Yes, as a bell in the yard, not a place. Row D-076 | open: Faiz confirms at spec PR | AC1 |
| 2 | 2026-12-25 | The same fall for every company, or its own? | The same (AC8) | open: Faiz confirms at spec PR | AC2, AC8 |
| 3 | 2026-12-25 | Show the storm price beside the worth range? | No: "far under its worth" would read as a push to act | open: Faiz confirms at spec PR | AC7 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-25 | First version | AC1 to AC12 added | the spec PR |
| 2 | 2026-12-27 | S319's courtyard | AC1 retired; AC13 added | S319 |
