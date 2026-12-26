# S315: Sound you turn on

| | |
|---|---|
| Spec issue | #509 |
| Area | 3D |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's go-ahead of 2026-12-25 |

## In plain words

A button turns on soft sound: wind in the yard, footsteps as you walk, a knock on a tower door, a page when the Book
opens. It is off every time you open the game, and it never makes a noise about a price.

## User stories

- **S315-US1.** As the owner, I want to hear the yard when I choose to, so that walking and knocking feel real.
- **S315-US2.** As someone in a quiet room, I want silence until I ask for sound, so that the game never surprises me.

## Words used here

| Word | Meaning |
|---|---|
| Cue | One short sound for one thing the screen already shows |
| Wind | A soft steady bed of noise, always at the same level |

## Acceptance criteria

### S315-AC1 (US2): silent until asked

- **Given** any load of the game, first or return
- **When** nothing has been pressed to turn sound on
- **Then** no sound plays and the browser's audio is not started; whether sound was on last time is not remembered
- Test level: unit, e2e

### S315-AC2 (US1): one button and one key

- **Given** the yard, a company's land or the Plain view
- **When** he presses the button "Sound: off (M)", on a phone "Sound: off", or the M key
- **Then** sound starts and the button says "on"; the same again turns it off, and all is silent within a quarter
  of a second
- **And** M does nothing while he types, while Ctrl, Alt or the command key is held, or when the key repeats
- Test level: unit, e2e

### S315-AC3 (US1): retired in rev 2, replaced by S315-AC10 (slower steps)

### S315-AC10 (US1): what makes a sound

- **Given** sound is on
- **When** each thing in the table "The cues" happens
- **Then** its cue plays once, at the moment the screen shows it
- **And** walking gives one step each 2 m walked or 2.75 m run, so 3 or 4 a second, none when he stands, jumps or is stopped by a wall
- **And** at most four cues sound at once; one more is dropped, not queued
- Test level: unit

### S315-AC4 (US1, US2): what never makes a sound

- **Given** the full list of cues
- **When** it is checked
- **Then** it is exactly the table's list: no cue for a price, a mood, a tower's look, a wrong answer, a loss, coming back,
  or a company followed or left
- Test level: unit

### S315-AC5 (US2): it knows when to stop

- **Given** sound is on
- **When** the page is hidden (not merely unfocused)
- **Then** it falls silent within a quarter of a second and goes on when he is back, still on
- **And** signing out ends it
- Test level: unit, e2e

### S315-AC6 (US1): sound that will not start

- **Given** a browser that has no audio or refuses it
- **When** he turns sound on
- **Then** the button goes back to "Sound: off", one line says "No sound in this browser", and the game goes on
- Test level: unit

### S315-AC7 (US2): soft, small and private

- **Given** the sound
- **When** it is checked
- **Then** no sound file is downloaded, the loudest moment stays at or under a quarter of full level, and nothing is stored or
  sent
- Test level: unit

### S315-AC8 (US1, US2): keys, phone and screen reader

- **Given** a keyboard only, a screen reader or a 390 x 844 phone
- **When** he finds the button
- **Then** it can be reached and pressed, says its state, is 44 px or more, and covers no other button, plate or card
- Test level: e2e

### S315-AC9 [manual] (US1): Faiz listens

- **Given** the deployed app on his desktop and his phone
- **When** Faiz turns sound on, walks, runs, jumps, knocks and opens the Book
- **Then** the sounds fit what he sees and none annoys him after two minutes
- Who looks: Faiz at look-and-judge

## The cues

| Cue | When |
|---|---|
| Wind | While sound is on, outdoors in the yard or on a land; not in the Plain view |
| Step on grass, step on the path | Each stride, by the ground under him; on a land always grass |
| Landing | He comes down from a jump |
| Knock | A tower's card opens from the plate |
| Page | The Book opens, and each page he turns to in it |

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | Wind and steps play the same |
| Unknown data | Not applicable: no cue carries a fact |
| Error or offline | AC6; nothing is fetched |
| First visit and return visit | AC1 |
| Phone, portrait | AC8. A phone's silent switch may keep it quiet: that is the phone's choice |
| Reduced motion | Unchanged: it asks for less motion, not less sound |
| Screen reader | AC8 |

## Constraints

- 3D standard rule 33 (off on every load, M and one button, cues mark what shows). Rules 6, 7 and 8.
- Sound never carries something a player without it would miss.

## Dependencies

- **S306** (run), **S311** (jump), **S107** (knock), **S108** (Book), **S307** (the path).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no cue for a price, a mood, a return visit or an act that could be a trade (AC4) |
| **Data check.** | None shown, stored or sent. No file, library or vendor |
| **Truth check.** | No number. No cue says something is good or bad |
| **Name check.** | No new name |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Hear your steps in the yard |
| Real fact shown visually | None |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Turn it on: 1 tap |
| Plain view | The same button; no wind |
| Key labels in game voice | "Sound: on (M)", "Sound: off (M)" |

## Out of scope

- Music, voices, a volume slider, sounds for the storm bell, the marketplace or the library.
- Chimney smoke. It was offered with sound, but white puffs mean "nobody knows" here and grey ones mean a gloomy Mr
  Market, so smoke would say something untrue.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-25 | Smoke was offered together with sound. Keep it? | No: it would look like fog or a bad mood | open: Faiz confirms at spec PR | Out of scope |
| 2 | 2026-12-25 | Recorded sounds or made by code? | Made by code: nothing to download or license, as in Aladdin's town | open: Faiz confirms at spec PR | AC7 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-25 | First version | AC1 to AC9 added | the spec PR |
| 2 | 2026-12-25 | 0.75 m gave 8 steps a second, a rattle: the hero walks 6 m a second | AC3 retired; AC10 added | S315's code PR |
