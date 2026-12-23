# S104: Pin your why

| | |
|---|---|
| Spec issue | #383 |
| Area | game |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's message of 2026-12-22. Source: handbook core loop, section 4 |

## In plain words

On any of your towers you can pin why you own the company, and what would prove you wrong. A flag goes up on that tower. Your words stay private and are never overwritten, so in six months you can look back at what you really thought.

## User stories

- **S104-US1.** As the owner, I want to write my why and my "I'm wrong if" on a tower, so that I know what I own.
- **S104-US2.** As the owner, I want the wall of that day kept beside my why, so that I can later compare the business, not the price.
- **S104-US3.** As the owner, I want my words private and never lost, so that I can write honestly.

A **why** is one dated entry with two lines, "Why I own it" and "I'm wrong if". A tower's **current why** is its newest. Days are Oslo days. The look back itself is S108.

## Acceptance criteria

### S104-AC1 (US1): the tower card carries the why

- **Given** the real town, a tower card open (S107) and the whys read
- **When** it shows
- **Then** with no why it says "No why pinned yet." and has a "Pin your why" button; with one it shows its day, both lines and "Write a new why"
- **And** the practice town shows neither and asks for no whys
- Test level: unit, e2e

### S104-AC2 (US1): pinning a why

- **Given** the form open from the card
- **When** the owner fills both lines and presses "Pin it"
- **Then** the why is stored with today's day, the card shows it and the flag goes up without a reload: two taps from the card, typing apart
- **And** "I'm wrong if" has three ready lines; pressing one fills the box, still open to change
- **And** an empty line, or one over 280 characters, says so and sends nothing
- Test level: unit, e2e

### S104-AC3 (US1): the server checks for itself

- **Given** a why with an empty or too long line, or for a company not held now
- **When** it is sent
- **Then** it is refused and nothing is stored; so is any write when signed out or in sample mode
- **And** hidden control characters and outer spaces go before the length is judged
- Test level: unit, API

### S104-AC4 (US2): the wall that day is kept with the why

- **Given** a why being stored
- **When** the server saves it
- **Then** it keeps the tower's wall word, reason, source, statement date and rules version of that moment, from the world answer, never from the browser
- **And** an unsurveyed or not-applicable wall is kept as such with its reason; no price, mood, size, worth or quantity is kept
- Test level: API

### S104-AC5 (US3): whys are never lost

- **Given** a tower with a why
- **When** the owner pins a new one, or uploads his holdings again
- **Then** the new why becomes current; the old one stays stored, unchanged
- **And** a company no longer held keeps its whys, unseen, and shows them if it returns
- Test level: API

### S104-AC6 (US1): the tower shows it by shape

- **Given** the real town with the whys read
- **When** the towers are drawn, fog towers included
- **Then** a tower with no why has a bare pole on top; with a why the pole flies a flag
- **And** every pole is equally long, so it says nothing about size; nothing moves
- **And** while the whys are unread or failed, no pole or flag is drawn, and the card says "Your whys could not be read." after a failure, with no pin button
- Test level: unit, headless 3D

### S104-AC7 (US3): the words stay private

- **Given** any why read, written, refused or failed
- **When** it is handled
- **Then** its text is in no log line, address, browser storage, error answer, nightly snapshot or test hook; only the signed-in owner gets it
- **And** markup or instructions in it show as plain text and do nothing
- Test level: API, unit, e2e

### S104-AC8 (US3): a failed save loses nothing

- **Given** a filled form
- **When** saving fails
- **Then** it says "Not saved. Try again.", the text stays and no flag goes up; closing the form keeps the text until the page is left
- Test level: e2e

### S104-AC9 (US1): the same from the Plain view

- **Given** the Plain view of the real town
- **When** it lists the towers
- **Then** each shows its why and day, or "No why pinned yet."; the same buttons open the same form; unread and failed follow AC6
- Test level: unit, e2e

### S104-AC10 (US1): keyboard, reader and phone

- **Given** the form open
- **When** the owner types any letter or a space in a box
- **Then** it only types; while the form is open nothing walks the hero and no other key acts
- **And** it is a named dialog, focus starts on its heading, Esc closes it alone and returns focus; at 390 x 844 and 360 x 640 no text is cut, buttons are 44 px or more, and the stick hides
- Test level: e2e

### S104-AC11 (US1): nothing pulls him back

- **Given** every string and mark added here
- **When** checked
- **Then** there is no banned word, count, notice, sound or timer, and no mark differs by colour alone
- Test level: unit

### S104-AC12 [manual] (US1): it feels worth writing

- **Given** the deployed app
- **When** Faiz pins a why on two towers, one on his phone
- **Then** each takes under two minutes, and he can tell a bare pole from a flag
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC1, AC6 |
| Unknown data | AC4, AC6 |
| Error or offline | AC6, AC8 |
| First visit and return visit | AC1, AC5 |
| Phone, portrait | AC10 |
| Reduced motion | Not applicable: nothing moves |
| Screen reader | AC9, AC10 |

## Constraints

- Rules 2, 5, 6, 8, 9. At most two more draws; the yard stays under S303-AC8's caps. No new library.
- The nightly snapshot's thesis flag stays fog: a new why is not a change in the business (S105).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: it asks about the business, shows no price, and pinning leads to no act |
| **Data check** | New: his own text, its day and the wall that day. This is the need D-043 asks a spec to name. Nothing leaves the app |
| **Truth check** | Yes: the wall comes from the world answer; an unsurveyed one stays unknown |
| **Name check** | None new |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | *Pin*, at a tower |
| Real fact shown | Whether a why is written |
| Identity score target | 2 |
| Main task and taps | Pin a why: 2 from the card, 3 with the knock (one over player rule 10) |
| Plain view | AC9 |

## Out of scope

- The bell (watching "I'm wrong if"), the raven, mood marks, the returns record.
- Reading old whys, changing or deleting any: the export and delete spec. Aladdin's entries (D-032).
- The look back and the Book (S108).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-22 | May the game store Faiz's written reasons? | Recommended: yes, owner-only, never logged or sent out | open: Faiz (spec PR) | AC7 |
| 2 | 2026-12-22 | Can a pinned why be edited? | Recommended: no; a new one goes on top, so the look back is honest | open: Faiz (spec PR) | AC5 |
| 3 | 2026-12-22 | Does a new why count as "the business changed" in S105? | No: the snapshot's flag stays fog | main session | constraint |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-22 | First version | AC1 to AC12 | the spec PR |
