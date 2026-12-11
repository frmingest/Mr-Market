# S101: Mr Market's cart in the yard, and the daily look

| | |
|---|---|
| Spec issue | #172 |
| Area | game |
| Roadmap sprint | Sprint 2 |
| Written by | Game Director (seed); rev 3 main session |

## In plain words

Mr Market stands where you arrive, with a cart and a chalk slate. His pose shows where his price sits against your worth guesses. Weigh it in one tap, or walk past.

## User stories

- **S101-US1.** As an owner, I want his mood with no taps, so that I can ignore him.
- **S101-US2.** As a newcomer, I want to weigh his price against worth in one tap, so that I learn price is not worth.
- **S101-US3.** As an owner, I want a quiet cart, so that nothing pulls me back or toward a trade.
- **S101-US4.** As an owner, I want unknown data to look unknown, so that I never read a false calm.

## Acceptance criteria

Moods, labels, spoken text, reasons, edges and ages are **S501**'s; tests copy no number. The card is **S105**. Retired criteria: Revisions.

### S101-AC1 (US1): the cart shows the mood S501 gives

- **Given** each of S501's four moods
- **When** the yard loads
- **Then** Gloomy slumped, rain cloud; Glum head down, hands in pockets; Cheery upright, whistling; Giddy on the cart, juggling; four silhouettes, never colour alone
- Test level: unit and headless 3D

### S101-AC2 (US4): no worth range means Masked

- **Given** a tower S501 calls Masked
- **When** the yard loads
- **Then** he wears a mask, the worth pan sits in mist, no mood pose, no made-up number
- Test level: unit and headless 3D

### S101-AC5 (US2): "Weigh it" takes one tap

- **Given** any of S501's six looks
- **When** the owner taps "Weigh it"
- **Then** a panel shows price and date, the three worth guesses and their date, S501's label; S501's reason replaces what is missing. "Let him talk" closes it
- Test level: e2e

### S101-AC12 (US3): read-only

- **Given** the yard loaded
- **When** the owner walks away, weighs, or closes the panel
- **Then** no POST, PUT, PATCH or DELETE is sent; nothing is stored
- Test level: e2e (network log)

### S101-AC13 (US3): no trade words, no count

- **Given** every string this spec adds
- **When** the words lint runs
- **Then** none; no string counts visits, days, streaks or reads ("3 of 9"); no mood plays a sound, glows or sparkles
- Test level: unit (words lint)

### S101-AC15 (US4): the market cannot be reached

- **Given** the world answer cannot be read
- **When** the yard loads
- **Then** no cart; a mist patch says "Couldn't reach the market today."
- Test level: e2e (offline)

### S101-AC17 [manual] (US2): the playtest

- **Given** a newcomer plays ten minutes
- **When** asked "Who is Mr Market?" and "Did you feel you had to come back every day?"
- **Then** close to "a man who shouts prices; you don't have to listen", and no
- Who looks: the playtester

### S101-AC18 (US3): he waits to be visited

- **Given** the owner is away, or waits a minute at the cart
- **When** time passes or a new price is stored
- **Then** no notification, badge, count, timer or "today only" appears, and mood and price change only on a reload
- Test level: e2e

### S101-AC19 (US3): listed by name

- **Given** towers with different moods
- **When** any list of them is shown
- **Then** name order; no sort, filter or count by mood
- Test level: unit

### S101-AC21 [manual] (US4): six looks in greyscale

- **Given** the six looks on a phone in portrait
- **When** viewed in greyscale
- **Then** each is told apart by pose or prop alone
- Who looks: the playtester at look-and-judge

### S101-AC22 (US1): nothing opens by itself

- **Given** any world answer
- **When** the owner does nothing
- **Then** the cart shows its look; nothing opens, is stored or is sent
- Test level: e2e

### S101-AC23 [manual] (US1, US2): taps, and a 390 px phone

- **Given** a cold load on a laptop and a 390 by 844 phone
- **When** the tester sees his mood, then weighs it
- **Then** 0 taps, then 1 (in `evidence.md`); the open panel cuts no text, buttons are 44 px, the cart stays in view
- Who looks: Faiz at look-and-judge

### S101-AC25 (US3): no price change anywhere

- **Given** the cart, worth panel and Plain view
- **When** shown
- **Then** no daily or weekly price change and no percentage move appear
- Test level: unit (pattern test) and e2e

### S101-AC26 (US4): sample mode

- **Given** the world answer says the town is made up
- **When** the yard loads
- **Then** the cart works as on real numbers; S302's "Practice" badge is the only sample marker
- Test level: e2e

### S101-AC27 (US1): reduced motion and screen reader

- **Given** reduced motion is on, or a screen reader is used
- **When** the cart is in view
- **Then** poses are still; the cart reads "Mr Market", the tower's name, then S501's spoken text
- Test level: e2e

### S101-AC28 (US1): one tower at a time

- **Given** towers and the world answer's date
- **When** the yard loads
- **Then** one tower, named on the slate, the next name each calendar day; no date: the first; no towers: an empty cart, "No towers to price yet"
- Test level: unit and e2e

### S101-AC29 (US4): a stale price means Asleep

- **Given** a tower S501 calls Asleep
- **When** the yard loads
- **Then** shutters down, a "Back soon" board, S501's reason on the slate; no price; never a mood
- Test level: unit and headless 3D

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC28 |
| Unknown data | AC2, AC29 |
| Error or offline | AC15 |
| First and return visit | AC22, AC18; the card: S105 |
| Phone, portrait | AC21, AC23 |
| Reduced motion, screen reader | AC27 |

## Constraints

- Rules 1, 2, 6, 8; the browser compares no amount.
- Budget: 0 taps to see, 1 to weigh; 12 words per line of his; S303's draw caps. No reward.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: no notice, count, sound or price change |
| **Data check** | Shows the world answer's price, guesses, dates, mood; stores and sends nothing |
| **Truth check** | Yes: S501's rule; Masked, Asleep, mist are unknown |
| **Name check** | "Mr Market" (a parable's name); an original crier from plain shapes |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | *Weigh his shout*, where you arrive; Gloomy and Glum tip the scale to worth, Cheery and Giddy to price |
| Identity score | 3: the cart identifies the yard |
| Plain view | "Mr Market, plain": the worth panel's lines |
| Key labels | "Weigh it", "Let him talk". Lines (example numbers): "Doom! Gloom! 7 a piece!", "Meh. 9 a piece.", "Lovely day! 11 a piece!", "Whee! 13 a piece!", "A price? 9. Its worth? Who knows!", "Zzz. Back soon." |

## Out of scope

- "What changed?", the Book page, price-move lines, nightly frames: S105.
- His cart at holding lands (S103); "room to be wrong" (browser maths); sound.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 to 4 | | Card questions | To S105; no price-move line here | main session | AC25 |
| 5 | 2026-12-10 | S501's cart rules? | AC18 to AC21 | S501 rev 2 | AC18 to AC21 |
| 6 | 2026-12-11 | Over budget? | Card split to S105 | S701 | rev 3 |
| 7 | 2026-12-11 | Which tower? | One a day, name order | recommended; Faiz to confirm | AC28 |
| 8 | 2026-12-11 | A "Sample" board? | No: S302's badge | recommended; Faiz to confirm | AC26 |
| 9 | 2026-12-11 | Old price on Asleep? | S401 drops it; the reason shows | S401 | AC29 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | | First version | | seed |
| 2 | 2026-12-10 | Cart rules from S501 | Added AC18 to AC21 | the S501 spec PR |
| 3 | 2026-12-11 | Card to S105; yard, marker, spoken text, tower pick | Retired AC3, AC4, AC6 to AC11, AC14, AC16, AC20; added AC22, AC23, AC25 to AC29 | the spec PR |
