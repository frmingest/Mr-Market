# S312: Smooth on a phone

| | |
|---|---|
| Spec issue | #416 |
| Area | 3D |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's message of 2026-12-23 |

## In plain words

The game loads with under half the data. It stops flickering between sharp and soft, rests while you stand still, and
redraws itself if the phone drops the picture. A 30-second speed check tells you how fast your phone runs it.

## User stories

- **S312-US1.** As the owner on mobile data, I want a small first load, so that a look at my towers starts fast.
- **S312-US2.** As the owner on my phone, I want steady sharpness and a cool phone, so that walking feels calm.
- **S312-US3.** As the owner coming back from another app, I want the yard to be there, so that I am never stuck on a dead picture.
- **S312-US4.** As the owner, I want my own phone's numbers, so that the frame-rate budget is judged on facts.

## Words used here

| Word | Meaning |
|---|---|
| Level | One quality step of a tier (sharp first, then softer). The phone has two levels, desktop three |
| Slow | A 3-second average over 33 ms a frame. **Quick**: a 10-second average under 25 ms |
| Visit | From opening the page to closing or reloading it. The Plain view does not end a visit |
| Resting | On the phone tier: no walking, jumping or view change for 2 seconds |
| Lost picture | The browser takes the 3D drawing surface away, often while another app is in front |

## Acceptance criteria

### S312-AC1 (US1): files travel small

- **Given** the built game and a browser that accepts compressed answers
- **When** it asks for one of the game's own script, style or model files
- **Then** the answer is compressed, unpacks to exactly the built file, keeps its type and one-year cache, and says it
  varies by accepted encoding
- **And** a browser that accepts no compression, or refuses it, gets the plain file; a file that compression does not
  shrink is sent plain
- **And** pages, sign-in and every answer that holds facts stay uncompressed by us
- Test level: unit, API

### S312-AC2 (US1): the first load has a limit

- **Given** the signed-in demo stack and an empty cache, phone tier
- **When** the yard has drawn all its models
- **Then** everything fetched adds up to 1.25 MB or less (2.83 MB measured headless before this spec)
- Test level: e2e (phone)

### S312-AC3 (US2): two tiers, unchanged

- **Given** a device
- **When** the game starts
- **Then** only a coarse main pointer gives the phone tier, and each tier's settings follow 3D rule 8, as before
- **And** in e2e the level never moves
- Test level: unit, e2e (phone)

### S312-AC4 (US2): sharpness settles

- **Given** any stream of frame times
- **When** the game judges them
- **Then** it goes down one level when slow, and up one level when quick
- **And** a level that was slow twice in a visit is not tried again: a phone slow only when sharp changes at most three times
- **And** when the lowest level is still slow and not at least 10 % faster than the sharpest was, softness does not
  help (a power saver at 30 frames a second, a busy processor): it returns to sharp for the rest of the visit
- **And** opening the Plain view and coming back keeps the level and what was learned
- Test level: unit

### S312-AC5 (US2): a resting phone draws half as often

- **Given** the phone tier
- **When** the player rests
- **Then** the yard draws at most about 30 times a second; the first touch, key or view change brings the full rate
  back by the next drawn frame
- **And** a 120 Hz phone screen draws about 60 times a second, never 120
- **And** resting frames are never judged as slow or quick
- **And** desktop drawing is unchanged
- Test level: unit, e2e (phone)

### S312-AC6 (US3): a lost picture comes back

- **Given** the yard is open
- **When** the picture is lost
- **Then** one plain line says so, also to a screen reader
- **And** if the browser gives it back within 3 seconds of visible time, the yard goes on and the line goes away
- **And** if not, the yard is drawn afresh with the hero, the view and any open card as they were
- **And** time while the page is hidden does not count
- **And** after two fresh drawings in one visit, a further loss that is not given back opens the Plain view
- Test level: unit, e2e

### S312-AC7 (US4): the speed check

- **Given** the developer view is open (P, or `?debug` on a phone)
- **When** the player presses "Speed check"
- **Then** for 30 seconds the hero walks a fixed route and the view turns a full circle, from the start spot
- **And** then a plain list shows: average frames a second, the slowest-5 % frame time, the longest frame, level
  changes, sharpness at the end, most draws and triangles, seconds to the first full picture, data fetched, screen size
- **And** "Copy" puts the same list on the clipboard as one line of text; if the browser refuses, the line shows for
  copying by hand
- **And** a touch on the yard, a key, a lost picture or a hidden page stops it with "Stopped", and shows no numbers
- **And** a number the browser does not give shows "?", never 0
- **And** nothing is stored or sent, and no fact about a holding is in the list
- Test level: unit, e2e (phone)

### S312-AC8 (US4): the speed check under reduced motion

- **Given** reduced motion
- **When** the speed check runs
- **Then** the hero walks but the view does not turn, and the list says "view still"
- Test level: unit

### S312-AC9 [manual] (US1, US2, US3, US4): Faiz's phone

- **Given** the deployed game on Faiz's phone
- **When** Faiz runs the speed check twice, stands still a minute, and leaves for another app and comes back
- **Then** the average is 30 frames a second or more (target 45), the sharpness does not flicker, the yard is there on
  return, and both lists go in the project's performance table
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty, unknown data | AC7 ("?") |
| Error or offline | AC6; a failed file load is unchanged |
| First visit and return visit | AC2 (empty cache); a return visit reads the cache, unchanged |
| Phone, portrait | AC2, AC5, AC7 |
| Reduced motion | AC8 |
| Screen reader | AC6's line; AC7's button and list are ordinary text |

## Constraints

- 3D rules 3 (headless never judges frame rate), 4 (performance table), 6 (no work in the frame loop beyond counting),
  7 (33 ms for 3 s) and 8 (tier settings) hold as written.
- No new draw, triangle or library. The default screen gains no words.
- AC3 and AC4 replace S301-AC3, which retires in the task that builds them.
- New words: "The picture stopped. Drawing it again."; "Speed check"; "Stopped"; "Copy"; "view still".

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No. No fact, reward or reason to come back. Owner's-mind test: pass; it only makes looking comfortable |
| **Data check.** | None stored or sent. No new field, vendor or library |
| **Truth check.** | Developer numbers only, counted by tested code; unknown shows "?" |
| **Name check.** | No name, no art |

## Out of scope

- A lighter yard (fewer triangles, smaller textures): only after Faiz's numbers say it is needed.
- Landscape layout, an installable app, offline play.
- Sending measurements anywhere.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-23 | Make the yard lighter now, or measure first? | Measure first: 36 draws of 100 and 66,000 triangles of 100,000 (headless) are inside the phone budget | open: Faiz confirms at spec PR | Out of scope |
| 2 | 2026-12-23 | May a resting phone draw at half rate? | Yes: only the hero's breathing moves then | open: Faiz confirms at spec PR | AC5 |
| 3 | 2026-12-23 | Where does the speed check live? | In the developer view, so the game screen gains nothing | open: Faiz confirms at spec PR | AC7 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-23 | First version, clarify included | AC1 to AC9 added | the spec PR |
