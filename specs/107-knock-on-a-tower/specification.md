# S107: Knock on a tower

| | |
|---|---|
| Spec issue | #264 |
| Area | game |
| Roadmap sprint | Sprint 3 |
| Written by | main session, from Faiz's message of 2026-12-15 |

## In plain words

Walk up to any tower and a plate names its company. Knock, and the tower answers with a small card: what its
walls mean and the number behind them, how big it is and why. Silent shapes become businesses you can read.
Nothing is counted, stored or sent.

## User stories

- **S107-US1.** As the owner, I want to see whose tower I stand next to, so the yard reads as my companies.
- **S107-US2.** As the owner, I want to knock and read why a tower has its walls and size, so I learn the business behind the look.
- **S107-US3.** As a player on a phone, keyboard or screen reader, I want the same knock, so I miss nothing.

**Next to** is S302's 2 m reach of a tower's edge; the nearest wins. A **reason** is the world answer's own line
for a fact, such as "net debt is 1.8x EBITDA (brick: up to 2.5x)".

## Acceptance criteria

### S107-AC1 (US1): a plate names the tower next to the hero

- **Given** the yard with towers drawn
- **When** the hero comes next to a tower, moves to another, or walks out of reach
- **Then** a plate at the bottom centre shows its name and "Knock (K)" on a desktop, "Knock" on a phone; it follows
  the nearest tower and is gone out of reach; with no towers, a failed answer or the Plain view open, no plate
- **And** while the plate shows, the view hint line steps aside, so the screen gains no words; the walk hint stays
- Test level: unit (choice of tower and words), e2e (walk up, walk away)

### S107-AC2 (US2): one knock opens the tower card

- **Given** the plate showing
- **When** the player presses K, clicks or taps Knock, or presses Enter on the focused Knock button
- **Then** the tower card opens after that one tap and moves focus to its heading, the company's name
- **And** it shows a walls line (the wall's game word, a fixed meaning line, then the reason) and a size line
  (the size's game word, then the reason); K with no plate does nothing
- Test level: unit (card lines), e2e (K, click, tap)

### S107-AC3 (US2): unknown stays unknown on the card

- **Given** a tower whose wall is unsurveyed or not a known word, or whose size is unknown
- **When** its card opens
- **Then** that line says "Walls: unknown" or "Size: unknown", then the answer's reason, or "not known" when it
  has none; no tier word, meaning line, height or number is filled in by the browser
- **And** a fund's "not applicable" wall reads "No walls to judge", never a tier
- Test level: unit (every wall and size word, missing reason, missing name)

### S107-AC4 (US2, US3): the card closes, and the walk goes on

- **Given** the tower card open
- **When** the player presses Esc, presses "Walk on", or walks out of reach
- **Then** the card closes; focus returns to the Knock button if the plate shows, else to the page body; walking
  works with the card open; on a phone the stick hides under the card; at most one card is open
- Test level: e2e (desktop keyboard, 390 x 844 touch)

### S107-AC5 (US2): Mr Market's tower says where his price is

- **Given** the tower card of the tower on Mr Market's cart today (S101)
- **When** it opens
- **Then** it adds one line: "Mr Market shouts its price at his cart."
- **And** no card shows a price, worth guess or mood; other cards have no Mr Market line
- Test level: unit

### S107-AC6 (US1, US2): nothing is counted, stored or sent

- **Given** a session that knocks on several towers
- **When** each card opens and closes
- **Then** no request is sent, no browser storage key is written, and nothing counts or marks knocked towers;
  the test hook reports only the open card's tower id, or none
- Test level: e2e (network and storage watched), unit (no count in the words)

### S107-AC7 (US3): screen reader and words

- **Given** the plate and the card
- **When** a screen reader reads them
- **Then** the Knock button is named "Knock on" and the company's name; the card is a dialog named by the company;
  every fixed line has 12 words or fewer, contains no word on the banned list, and is in the words snapshot
- Test level: unit (words lint, snapshot), e2e (role and name)

### S107-AC8 (US3): the card and the Plain view agree

- **Given** each tower in the sample town
- **When** its card lines and its Plain view line are built
- **Then** both carry the same name, size word, wall word and reasons
- Test level: unit (all 30 sample towers)

### S107-AC9 [manual] (US1, US2): knocking feels like a game

- **Given** the deployed app
- **When** Faiz knocks on five towers on his desktop and on his phone
- **Then** the plate is easy to find, the card reads in one breath and never covers the stick or the slate
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | AC1: no plate |
| Unknown data | AC3 |
| Error or offline | AC1: no plate; knocking sends nothing (AC6) |
| First visit and return visit | AC6: nothing stored |
| Phone, portrait | AC1, AC4 (tap, stick hides) |
| Reduced motion | Not applicable: the plate and card do not move |
| Screen reader | AC7 |

## Constraints

- Rule 2: every line comes from the world answer or a fixed words file; the browser computes no number.
- Rule 6: no reward, count, timer or price on the card. Rule 8: the plate and card choices are pure and tested.
- No new mesh, light or draw call. No new library. Nothing stored. At most one card open (player-experience rule 15).
- K knocks because S304 gave E to the view; player-experience rule 13 names E, noted for its next edit.

## Dependencies

S302 (towers, reach, fog line unchanged), S401 (reasons), S101 (tower of the day), S304 (view hint line).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: the card shows the business, never a price, mood or count; knocking earns nothing |
| **Data check.** | The answer's name, size, wall and reasons, as the Plain view shows; nothing stored or sent; no library |
| **Truth check.** | No number made in the browser; unknown reads "unknown" with its reason |
| **Name check.** | No new name or art; "Knock" is a verb |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Knock on a tower, in the yard |
| Real fact shown visually | Walls and size, with the number behind each |
| Identity score target (0 to 3) | 2 (towers become readable businesses) |
| Main task and taps from a cold load | Read a tower: walk up (a hold), then 1 tap |
| Plain view | Unchanged: it already lists the same facts |
| Key labels in game voice | "Knock (K)", "Knock", "Walk on"; wall meanings such as "Strong walls: it owes little." |

## Out of scope

- A 3D door, knock animation or sound; a "Which walls?" guess; pinning a why (S104); marks, bells or ravens.
- A price, worth guess or mood on a tower card; any change to S302's fog line or the Plain view.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-15 | Which key knocks? | K: E already turns the view (S304) | open: Faiz confirms at spec PR | AC2 |
| 2 | 2026-12-15 | The yard is over its 35-word budget; what makes room for the plate? | The view hint line steps aside while a plate shows | open: Faiz confirms at spec PR | AC1 |
| 3 | 2026-12-15 | Should the card show Mr Market's mood for every tower? | No: one tower a day is his; the card points to his cart for that one | open: Faiz confirms at spec PR | AC5 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-15 | First version | AC1 to AC9 added | the spec PR |
