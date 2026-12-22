# S108: Look back, and the Book of Wisdom

| | |
|---|---|
| Spec issue | #384 |
| Area | game |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's message of 2026-12-22. Source: handbook core loop, sections 5 to 7, and D-001 |

## In plain words

Six and twelve months after you pin a why, a cracked seal on that tower asks you to look back: does it still stand? You judge the business, never the price. The Book of Wisdom keeps one page for each idea you have understood. It counts nothing.

## User stories

- **S108-US1.** As the owner, I want to look back at my own words months later, so that I judge my reasons, not the price.
- **S108-US2.** As the owner, I want a page for each idea I have understood, so that only knowing is rewarded.
- **S108-US3.** As the owner, I want Mr Market's four practice days in my real town too, so that I learn where I play.

**Why**, **current why** and Oslo days are S104's. A **look back** is one answer about a why. The **four days** are S102's.

## Acceptance criteria

### S108-AC1 (US1): when a look back is due

- **Given** a current why
- **When** the day is judged
- **Then** the six-month look back is due from the same day of the month six months later, until the twelve-month day, also counted from the why's day; from then only the twelve-month one is due; a missing day becomes that month's last
- **And** nothing is due before six months, once that look back is answered, or after the twelve-month one is; a new why starts its own months
- Test level: unit

### S108-AC2 (US1): the seal says so

- **Given** the whys read
- **When** the towers are drawn
- **Then** a tower with a look back due has a cracked seal on its south face, fog towers included, and no other tower has one; its card and its Plain view line say "Your seal cracked. Look back?" with a "Look back" button
- **And** nothing moves, sounds or counts
- Test level: unit, headless 3D

### S108-AC3 (US1): then and now

- **Given** a look back due
- **When** the owner presses "Look back"
- **Then** it shows his two lines with their day; the wall then and now, each with word, reason and statement date; and "My why still stands", "My why broke", "Too soon to tell"
- **And** an unsurveyed wall reads unknown, and a fund's not applicable, with the reason; no price, mood, worth or gain shows
- Test level: unit, e2e

### S108-AC4 (US1): one tap answers

- **Given** the look back open
- **When** the owner picks an answer
- **Then** it is stored with today's day, one plain line confirms it, the seal goes, and "Write a new why" is offered, the same for every answer
- **And** while it stays open, another pick that day replaces it; on a later day, for an older why, or when not due, it is refused and nothing changes
- Test level: API, e2e

### S108-AC5 (US2): the Book opens from the menu

- **Given** the real town, in the yard or the Plain view
- **When** the owner opens the Menu and presses "Book of Wisdom"
- **Then** the Book opens with two pages, "Mr Market's moods" and "Look back"
- **And** an open page shows its lesson and the day it opened; a closed page shows its title and how it opens; nothing says how many
- **And** the practice town has no Menu, so no Book
- Test level: unit, e2e

### S108-AC6 (US2, US3): the moods page

- **Given** the page "Mr Market's moods"
- **When** the owner presses "Watch his four days"
- **Then** S102's four days open, marked Practice; four right first picks in one play open the page, and one short cheer line says so
- **And** any miss opens nothing; he may replay from Monday
- **And** of the 81 ways to answer, exactly one opens it
- Test level: unit (all 81), e2e

### S108-AC7 (US2): the look back page

- **Given** no look back answered before
- **When** the first one is stored, whichever answer
- **Then** the page "Look back" opens in the same step, and one short cheer line says so
- Test level: API, e2e

### S108-AC8 (US2): once ever

- **Given** an open page
- **When** its act is done again
- **Then** its day stays, no second cheer shows, and nothing in the game closes it; phone and laptop show the same
- Test level: API

### S108-AC9 (US2): unread is not closed

- **Given** the Book or a save fails
- **When** it shows
- **Then** it says "The Book could not be read." and lists no page as open or closed; a page or answer that was not saved says "Not saved. Try again." with a button, and shows as saved only once the server says so
- Test level: e2e

### S108-AC10 (US2): the server decides what may open

- **Given** a request to open a page
- **When** it names anything but the moods page, or comes signed out or in sample mode
- **Then** it is refused and nothing is stored; no practice answer is ever sent
- Test level: API

### S108-AC11 (US1, US2, US3): keyboard, reader, phone and words

- **Given** the look back or the Book open
- **When** used by keyboard, screen reader or touch
- **Then** each is a named dialog, focus starts on its heading, Esc closes the top one and returns focus; a new page is announced once; at 390 x 844 and 360 x 640 no text is cut, buttons are 44 px or more, and the stick hides
- **And** no string holds a banned word, a count, or praise or blame for an answer
- Test level: unit, e2e

### S108-AC12 [manual] (US2, US3): the Book teaches

- **Given** the deployed app
- **When** Faiz plays the four days from the Book on his phone
- **Then** the page opens, and he can say what it teaches
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC2, AC5 |
| Unknown data | AC3 |
| Error or offline | AC9 |
| First visit and return visit | AC5, AC8 |
| Phone, portrait | AC11 |
| Reduced motion | Not applicable: nothing moves |
| Screen reader | AC11 |

## Constraints

- Rules 1, 2, 3, 6, 8. One more draw, for the seal; the Book is flat and draws none. No new library.
- D-024: one blind play in 81 opens the moods page (limit 1 in 9). Replays and the look back page depart from it: questions 2 and 3.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: two questions a year about the business; pages open once |
| **Data check** | New: his look-back answers, and which page opened when. Nothing leaves the app |
| **Truth check** | Yes: tested due rule; walls from the world answer |
| **Name check** | "Book of Wisdom" is in D-001 |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | *Break the seal*, at a tower |
| Real fact shown | A look back is due |
| Identity score target | 2 |
| Main task and taps | Look back: 2 from the card, 3 with the knock (one over player rule 10). Open the Book: 2 |
| Plain view | AC2, AC5 |

## Out of scope

- The page "Read Mr Market": S105's card is a one in three guess, so it waits (D-024).
- Mood marks, the bell, the raven, doors, export and delete.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-22 | Look back when? | Recommended: six and twelve months, as in the handbook | open: Faiz (spec PR) | AC1 |
| 2 | 2026-12-22 | May he replay the four days after a miss and still earn the page? | Recommended: yes, though a miss names the answer, so D-024's "first try" goes | open: Faiz (spec PR) | AC6 |
| 3 | 2026-12-22 | May any answer open the look back page, for good? | Recommended: yes; it pays for a why written months before (ET-14), not a guess | open: Faiz (spec PR) | AC7 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-22 | First version | AC1 to AC12 | the spec PR |
