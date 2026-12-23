# S102: Mr Market's four days at Pip's Lemonade

| | |
|---|---|
| Spec issue | #279 |
| Area | game |
| Roadmap sprint | Sprint 3 |
| Written by | main session, from Faiz's message of 2026-12-15 |

## In plain words

Knock on Pip's Lemonade in the practice town and you can watch Mr Market's four days. Each day he shouts a
new price and Pip's ledger says what happened. You say what changed: only the price, or the business. Three
short lessons close it. It is all made up, stored nowhere and can be replayed.

## User stories

- **S102-US1.** As a newcomer, I want to watch his moods swing while the business stays put, so I learn a price is not news.
- **S102-US2.** As a newcomer, I want to spot the days when the business did change, so I learn where to look.
- **S102-US3.** As a player on a phone, keyboard, screen reader or without 3D, I want the same four days.

## The four days

Last week Mr Market was Cheery: 5 coins a piece, between Pip's middle and high worth guesses (4.5 and 6, as
in the sample town). Each day is compared with last week, not with the day before.

| Day | His mood and price | Pip's ledger | Right answer |
|---|---|---|---|
| Monday | Gloomy, 3 | Same lemons, same stand, same cups | Only the price |
| Tuesday | Gloomy, 3 | The fridge broke; Pip borrowed to fix it | It owes more now |
| Wednesday | Gloomy, 3 | A rainy summer; fewer cups poured | It made less this year |
| Thursday | Giddy, 7 | Same lemons, same stand, same cups | Only the price |

Thursday matters: without it, only falls look like moods. 7 is clear of the high guess, never on an edge.

## Acceptance criteria

### S102-AC1 (US1): the way in

- **Given** the practice town (sample mode) and Pip's Lemonade's tower card open (S107)
- **When** the card shows
- **Then** it has a "Watch his four days" button; no other tower's card has it, nor any card on a real town;
  the Plain view has the same button in practice only
- Test level: unit (which card), e2e (Plain view)

### S102-AC2 (US1, US2): one day at a time

- **Given** the four days open
- **When** a day shows
- **Then** it names the day, last week's mood and price, today's shout in his voice, Pip's ledger line, the
  question "What changed?" and three answers: "Only the price", "It owes more now", "It made less this year";
  focus lands on the day's heading; the answers sit in a fixed order every day
- Test level: unit (day lines), e2e

### S102-AC3 (US1, US2): an answer gets a line, then the next day

- **Given** a day showing
- **When** the player picks an answer
- **Then** a right pick shows "Caught it:" and the reason; a wrong pick shows "Missed:", the reason, and the
  right answer; the pick locks; no retry, score, tick or count; one tap more ("Next day", on Thursday "The
  lessons") moves on
- Test level: unit (every day, every answer), e2e (one right, one wrong)

### S102-AC4 (US1): three lessons close it

- **Given** Thursday answered
- **When** the player moves on
- **Then** the panel shows "The price fell. The business did not.", "A high price doesn't make better
  lemonade." and "If the business changes, that is news.", then "Back to the yard"
- Test level: unit (words), e2e

### S102-AC5 (US1): the numbers agree and stay made up

- **Given** the practice file
- **When** it is checked
- **Then** last week's guesses and price equal the sample town's Pip's Lemonade as numbers; each day's mood
  is the one S501-AC2's zones give for its price against those guesses; no price sits on a guess
- Test level: unit

### S102-AC6 (US1): nothing stored, sent or rewarded

- **Given** a player who plays all four days, closes, and plays again
- **When** they play
- **Then** no request is sent, no browser storage key is written by the four days, and the replay starts at
  Monday; no word counts days, answers or visits
- Test level: e2e (network and storage watched), unit (words)

### S102-AC7 (US3): closes and reads aloud

- **Given** the four days open
- **When** the player presses Esc or "Back to the yard"
- **Then** it closes, alone (an open tower card stays), and focus returns to the button that opened it; the panel is a dialog named "Mr Market's
  four days"; on a phone the stick hides under it; every fixed line has 12 words or fewer and no banned word
- Test level: unit (words), e2e (desktop and 390 x 844 touch)

### S102-AC8 [manual] (US1, US2): a newcomer gets it

- **Given** the deployed app
- **When** Faiz, then one newcomer, plays the four days on a phone
- **Then** they can say in their own words why Thursday's high price was not good news
- Who looks: Faiz at look-and-judge, and the S201 newcomer

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | AC1: no Pip, so only the Plain view in practice |
| Unknown data | Not applicable: practice numbers are written, never fetched |
| Error or offline | AC6: nothing fetched, so it plays offline once the page is up |
| First visit and return visit | AC6: every play starts at Monday |
| Phone, portrait | AC7 |
| Reduced motion | Not applicable: nothing moves |
| Screen reader | AC7 |

## Constraints

- Rule 1: no number is computed; the practice file writes each value. AC5's test is the only comparison.
- Rule 6: no reward, count, timer, streak or stored progress. The Book page "Mr Market's moods" is S108's.
- Rule 9: made-up company and numbers only, marked Practice (S302-AC5 already shows it).
- No new mesh, draw call or library. At most one panel open (player-experience rule 15).

## Dependencies

S107 (Pip's tower card), S105 (answer and mood words), S501 (zones), S402 (sample Pip), S302 (Practice badge).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: it teaches that price moods are not news; no buy or sell word, reward or count |
| **Data check.** | Made-up practice values only; nothing stored or sent; no library |
| **Truth check.** | No number computed; AC5 ties the practice values to the sample town and S501's zones |
| **Name check.** | Pip's Lemonade is on the made-up name list; no new art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Spot what changed, at Pip's Lemonade |
| Real fact shown visually | None: practice values, marked Practice |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Walk to Pip (a hold), knock, open: 2 taps; each day 2 taps |
| Plain view | Same button and panel, practice only |
| Key labels in game voice | "Watch his four days", "What changed?", "Next day", "Back to the yard" |

## Out of scope

- The Book page and any once-only cheer; a 3D storm, cart move or sound.
- Real towers' "What changed?" (S105); the handover to real towers (S103).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-15 | Where does it start? | Pip's tower card and the Plain view, practice only | open: Faiz confirms at spec PR | AC1 |
| 2 | 2026-12-15 | Is finishing stored or rewarded? | No: replay any time; the Book page waits for the Book | open: Faiz confirms at spec PR | AC6 |
| 3 | 2026-12-15 | Which numbers? | The sample town's Pip (5 coins; guesses 3.5, 4.5, 6), so the yard and the story agree | open: Faiz confirms at spec PR | AC5 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-15 | First version | AC1 to AC8 added | the spec PR |
| 2 | 2026-12-22 | The Book of Wisdom (S108) also opens the four days, in the real town. AC1 and AC6 cover the practice town's own ways in, unchanged; what the Book sends is S108-AC6 | none | the S108 spec PR |
