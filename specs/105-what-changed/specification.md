# S105: "What changed?" when Mr Market's mood turns

| | |
|---|---|
| Spec issue | #173 |
| Area | game |
| Roadmap sprint | Backlog, after a nightly frame store spec |
| Written by | Game Director (in the S101 seed); split out by the main session. Source: handbook core loop, section 3 |

## In plain words

When Mr Market's mood turns into Gloomy or Giddy since your last look, one card asks "What changed?". You answer "Only the price", "The business" or "Can't tell yet". The game knows the right answer from stored facts, and "Can't tell yet" is right when the facts are foggy.

## User stories

- **S105-US1.** As an owner, I want one question when his mood turns, so that I check the business and not the price.
- **S105-US2.** As an owner, I want "Can't tell yet" to count as right, so that unknown is an answer, not a guess.
- **S105-US3.** As an owner, I want no cheer on a price event, so that nothing rewards watching the price.

## Acceptance criteria

The cart is **S101**; which mood changes count is **S501-AC23**. A **stored frame** is one night's saved copy of every tower's facts and mood; storing it is out of scope here. These were S101-AC6 to AC11 and AC20 before S101 rev 3.

### S105-AC1 (US1): the card shows only when the change counts

- **Given** two stored frames for a tower: the owner's last look and today
- **When** S501-AC23 says the mood change counts
- **Then** the card opens: "He was Cheery on Monday. Now he's Gloomy. What changed?" with "Only the price", "The business", "Can't tell yet". The right answer sits in a different slot between cards, and focus lands on the speaker line
- Test level: unit (trigger, slot rotation) and e2e

### S105-AC2 (US1): no card without a counted change

- **Given** no earlier frame, or a change S501-AC23 does not count, or sample mode
- **When** the yard loads
- **Then** no card opens and the cart shows only its S101 look
- Test level: unit and e2e

### S105-AC3 (US1): the right answer is derived, never typed

- **Given** two frames, with the wall tier, returns-record tier, thesis flag and analysis date each equal, or each different. The returns-record tier is S505's proxy (Strong, Mixed, Thin, or fog). No moat rating is read
- **When** the owner answers
- **Then** all four equal and no new report: "Only the price" is right. Any one differs, or a new report landed: "The business" is right. The result line names what changed, for example "Caught it: its walls went brick." or "Caught it: its returns record went Thin."
- Test level: unit (every combination)

### S105-AC4 (US2): "Can't tell yet" counts as right

- **Given** either frame is missing, or the tower is fog in either frame
- **When** the owner picks "Can't tell yet"
- **Then** the line reads "Caught it: too foggy to tell." and a missing frame is never filled from its neighbour. The other two answers are wrong here. A returns record that is fog in one frame and not the other is a change in the data, not the business: the right answer is "Can't tell yet"
- Test level: unit

### S105-AC5 (US3): no price change on the card

- **Given** the card and its result line
- **When** shown
- **Then** no daily or weekly price change and no percentage move appear
- Test level: unit (pattern test) and e2e

### S105-AC6 (US3): no celebration on a price event

- **Given** a counted mood change
- **When** the card opens or is answered
- **Then** no cheer, confetti, sound or reward fires, and no code reads a later price to score an earlier answer
- Test level: unit; static lint check (no later price read to score an earlier answer)

### S105-AC7 (US1): closing writes nothing

- **Given** the card is open
- **When** the owner closes it without answering
- **Then** nothing is stored or sent, and it does not open again for the same two frames
- Test level: e2e (network log)

### S105-AC8 (US3): no trade words, no count

- **Given** every string this spec adds
- **When** the words lint runs
- **Then** it finds none, and no string counts visits, days, streaks or right answers
- Test level: unit (words lint)

### S105-AC9 [manual] (US1): taps on a changed day

- **Given** a cold load on a phone and a laptop on a day his mood changed
- **When** the tester sees the card and answers
- **Then** it takes 2 taps or fewer, written in `evidence.md`
- Who looks: the playtester at look-and-judge

### S105-AC10 [manual] (US1): the card fits a 390 px phone

- **Given** a phone, portrait, 390 by 844
- **When** the card is open
- **Then** no text is cut, every button is at least 44 px, and the cart stays in view behind it
- Who looks: Faiz at look-and-judge

### S105-AC11 [manual] (US1): where the eye goes

- **Given** a playtester who saw his mood change
- **When** asked "When his mood changed, where did you look first?"
- **Then** the walls or the business, not the price
- Who looks: the playtester

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC2 |
| Unknown data | AC4 |
| Error or offline | AC2; S101-AC15 |
| First and return visit | AC2, AC1 |
| Phone, portrait | AC9, AC10 |
| Reduced motion | no motion on the card |
| Screen reader | AC1 (focus) |

## Constraints

- Rules 1, 2, 6, 8: the right answer is a pure function of two stored frames, tested on every combination.
- Budget: 2 taps or fewer on a changed day; 12 words per line of his.
- Reward: the Book page "Read Mr Market" is earned once, on the first right answer on a real tower, never counted; practice answers do not earn it (S102). The returns record never feeds a reward.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: opens only on a counted change, no price move, no cheer, closing costs nothing |
| **Data check** | Reads two stored frames (mood, wall, returns record, thesis flag, analysis date); a journal line is question 2 |
| **Truth check** | Yes: derived (AC3, AC4); the returns record is a labelled proxy (D-003) |
| **Name check** | None new |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | *Spot what changed,* at the cart |
| Plain view | The card's question, answers and result line as text |
| Key labels in game voice | "Only the price", "The business", "Can't tell yet", "Show me the tower". Results: "Caught it: only the price moved." / "Caught it: its walls went brick." / "Caught it: too foggy to tell." / "Missed: its walls are the same as Monday." |

## Out of scope

- Storing nightly frames, and the returns-record rule itself (S505).
- The "Look here" plank's objects (wall stone, returns ring, flag) until a spec draws them.
- The practice yard's four days (S102), pinning a why (S104), the look-back (S106).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-11 | Which mood changes open the card? | Only into Gloomy or Giddy (S501-AC23, merged) | sources: S501 rev 2 | AC1 |
| 2 | | Does a chosen answer write a dated journal line? Economy says yes; the Game Director's gate writes nothing | Recommended (R20): yes, one dated line, no reward; closing writes nothing (AC7) | open | AC7 |
| 3 | | Whose answer choices: the Game Director's or Economy's? | Recommended (R22): the Game Director's, where "Can't tell yet" counts as right | open | AC1 |
| 4 | | Is a price-move line shown at all, even in the Plain view? | Recommended (R19): Plain view only, always paired with the worth-move line; until then, none | open | AC5 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-11 | First version, split from S101 rev 2 | Added AC1 to AC11 | the S101 rev 3 spec PR |
