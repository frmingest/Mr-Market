# S501: Price zone and Mr Market's mood

| | |
|---|---|
| Spec issue | #97 |
| Area | economy |
| Roadmap sprint | Sprint 2; S401-T8 and S402-T5 wait for it |
| Written by | Economy Lead; spec-writer |

## In plain words

Mr Market's price, placed against low, middle and high worth, sets one of four moods. No usable worth guess: Masked. No fresh price: Asleep. Plain code decides; nothing nudges a trade.

## User stories

- **S501-US1.** As the owner, I want his mood to place his price against my worth range, so that I learn price is not worth.
- **S501-US2.** As the owner, I want unknown or old numbers shown as fog or sleep, so that nothing calm is made up.
- **S501-US3.** As the owner, I want his mood to stay a quiet fact, so that it never signals a trade.

## Mood rule (v1)

Inputs: stored worth range and price, each with currency and date, and today, passed in. No clock. Usable: plain exact decimal, finite, above zero, within the rule table's size limit. Empty currency: empty or all spaces. Ages are whole calendar days; a limit of N allows N. Edges, limits and currencies (ISO 4217, plus COIN for practice) live in one rule table, `mood_v1`. The first row that applies decides:

1. No range, or withheld by the range guard. Masked: "No worth guess yet".
2. Low, middle or high missing or not usable. Masked: "Worth guess not usable".
3. Range currency empty or not accepted. Masked: "Worth currency unknown".
4. Low above middle, or middle above high. Masked: "Worth guesses are not low to high".
5. Range undated, dated after today, or over 180 days old. Masked: "Worth guess date not stored", "Worth guess dated after today" or "Worth guess is N days old".
6. A usable price with an empty, unaccepted or different currency. Masked: "Price currency unknown" or "Price and worth are in different currencies".
7. No price, or not usable; no date; or dated after today. Asleep: "No price yet", "Price date not stored" or "Price dated after today".
8. Price over 5 days old. Asleep: "Price is N days old".
9. Otherwise: below low Gloomy; below middle Glum; up to and including high Cheery; above high Giddy.

The six looks. A screen reader says the mood, then the reason, else the line. Pip's practice range: 8, 10, 12 coins.

| Mood value | Label | Spoken line | Pip |
|---|---|---|---|
| gloomy | "Lots of room" | "Price under your low guess." | 7 |
| glum | "Some room" | "Price between low and middle." | 9 |
| cheery | "No room" | "Price between middle and high." | 11 |
| giddy | "Too dear" | "Price over your high guess." | 13 |
| masked | "No worth guess yet" | "No worth guess yet." | no range |
| asleep | "Back soon" | "No fresh price." | 6 days old |

## Acceptance criteria

Made-up numbers; retired criteria: Revisions.

### S501-AC2 (US1): the four moods at the edges

- **Given** a range of low 8, middle 10, high 12
- **When** the price is 7.99, 8, 9.99, 10, 11.99, 12 and 12.01
- **Then** the moods are Gloomy, Glum, Glum, Cheery, Cheery, Cheery and Giddy
- Checked by: unit

### S501-AC17 (US1): equal edges

- **Given** ranges 10, 10, 12; 8, 10, 10; 10, 10, 10
- **When** the price is 9.99, 10, 10.01
- **Then** Gloomy, Cheery, Cheery; Glum, Cheery, Giddy; Gloomy, Cheery, Giddy
- Checked by: unit

### S501-AC18 (US2): the first fog row wins

- **Given** rows 1 to 8 alone and in every pair that can occur (row 6 needs a usable price), Pip's inputs otherwise sound
- **When** asked
- **Then** the lowest applying row decides mood and reason; never one of the four moods
- Checked by: unit

### S501-AC19 (US2): age edges, today passed in

- **Given** Pip's range and price
- **When** the price is 5 or 6 days old, undated, or dated tomorrow; the range is 180 or 181 days old, undated, or dated tomorrow
- **Then** a mood; Asleep, "Price is 6 days old"; Asleep, "Price date not stored"; Asleep; a mood; Masked; Masked, "Worth guess date not stored"; Masked. Same inputs, same answer, whatever the clock
- Checked by: unit

### S501-AC20 (US2): bad numbers and currencies are fog; no rounding

- **Given** null, empty, not-a-number, zero, minus one in low, middle, high, price; range 11, 10, 12; both in COIN, both in NOK; a range in "XYZ" or none; a USD price of 9 or 0 on a NOK range; no price, empty currency; 9.9999999 on Pip's range
- **When** asked
- **Then** bad range value: row 2; bad price: row 7; 11, 10, 12: row 4; COIN and NOK: a mood; "XYZ" and none: row 3; 9 USD on NOK: row 6; 0 USD: row 7; no price, empty currency: row 7; 9.9999999: Glum
- Checked by: unit

### S501-AC21 (US1): version and date on every mood

- **Given** S401's test town
- **When** its world answer is read
- **Then** each is one of the six values; the four moods carry, as source, the price's and range's source fields (S401-AC7) and, as as-of, the older input date; Masked and Asleep carry a reason; rule version `mood_v1`
- Checked by: API (S401's world answer)

### S501-AC22 (US1): edges in one place

- **Given** the mood rule table
- **When** the client contract is generated
- **Then** edges, limits and currencies exist only there; a contract test fails if the client types lack a mood value or the version; the frontend compares no amount (S401-AC4's lint)
- Checked by: unit, lint

### S501-AC23 (US3): which mood changes count

- **Given** all 36 pairs of moods: the owner's last look, then today
- **When** asked if the change counts for S101's "What changed?" card
- **Then** only if both are one of the four moods, they differ, and today's is Gloomy or Giddy: 6 pairs
- Checked by: unit

### S501-AC24 (US3): no trading words

- **Given** the six mood values, labels, spoken lines and reasons
- **When** the banned-words check and ET-9's word test run
- **Then** neither finds a hit
- Checked by: unit

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | S401-AC8 |
| Unknown data | AC18 to AC20 |
| Error or offline | S101-AC15 |
| First and return visit | AC23 |
| Phone, reduced motion | not applicable: no screen |
| Screen reader | the six looks; AC24 |

## Constraints

- Rules 1, 2, 3, 6; ET-1 to ET-7, ET-9, ET-10, ET-12, ET-15, ET-18.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: a pure fact; changes count only into Gloomy or Giddy (AC23); cart quiet: S101. Owner's-mind test: pass |
| **Data check** | Reads stored price and range; stores and sends nothing; nothing new |
| **Truth check** | Yes: AC18 to AC21; no LLM |
| **Name check** | Game Director's names (R13); no new art |

## Out of scope

- Computing the worth range, its guard, ET-15's test.
- The cart and card (S101); the practice yard (S102).
- Exchange rates; a player-written range (v1.1).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-10 | Price equal to middle? | Cheery | sources: ET mood rules | AC2 |
| 2 | 2026-12-10 | Giddy practice price? | 13 (R23) | recommended, Claude; Faiz to confirm in spec PR | six looks |
| 3 | 2026-12-10 | Which changes open "What changed?"? | Only into Gloomy or Giddy (R21) | recommended, Claude; Faiz to confirm in spec PR | AC23 |
| 4 | 2026-12-10 | Clock, ages, numbers, edges, home, output | The mood rule; a reason reworded (ET-9) | sources: ET, #97, S401, S402 | AC17 to AC22 |
| 5 | 2026-12-10 | Mixed currencies? No price? Labels? Codes? | Masked; Asleep, "No price yet"; the six looks; ISO 4217 list omits XXX (no currency), XTS (testing) | recommended, Claude; Faiz to confirm in spec PR | AC20, six looks, mood rule |
| 6 | 2026-12-10 | Over 1,500 words; AC1 untestable here | Cart rules to S101; AC1 to the worth-range spec | sources: spec-writing skill, ET-15 | AC1, AC9 to AC16 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-03 | First version | | seed |
| 2 | 2026-12-10 | Clarify | AC1, AC3 to AC16 retired; added AC17 to AC24; see also S101-AC18 to AC21 (not one-to-one) | the spec PR |
