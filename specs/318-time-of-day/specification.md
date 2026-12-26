# S318: The yard follows the time of day

| | |
|---|---|
| Spec issue | #544 |
| Area | 3D |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's messages of 2026-12-26 |

## In plain words

When it is evening where you are, the yard is in low, warm light. At night it is blue, and the towers' windows glow.
In the day it looks as it does now. The light says nothing about your companies or the market.

## User stories

- **S318-US1.** As the owner, I want the yard's light to follow my day, so that the world feels alive when I come by.
- **S318-US2.** As the owner, I want to read every tower at night too, so that beauty never hides a fact.

## Words used here

| Word | Meaning |
|---|---|
| His clock | The time on the device he plays on |
| Light | The sky's colours, the sun or moon, and the glow in the windows, together |

## Acceptance criteria

### S318-AC1 (US1): four lights through the day

- **Given** his clock
- **When** the yard or a company's land is drawn
- **Then** the light is morning from 06:00, day from 08:00, evening from 18:00 and night from 21:00, each the same on every
  date and in both towns
- **And** in the last 30 minutes before each of those times the light passes smoothly into the next
- Test level: unit

### S318-AC2 (US1): day is today's yard

- **Given** a time between 08:00 and 17:30
- **When** the yard is drawn, clear or in a storm
- **Then** the sky, the sun and every colour are exactly as before this spec, and no window glows
- Test level: unit

### S318-AC3 (US1): evening, night and morning

- **Given** the evening, the night or the morning light
- **When** the yard is drawn
- **Then** in the evening the light is warm and low, with long shadows on a desktop; at night it is blue and dimmer, with
  the moon's shadows; in the morning it is pale and low from the other side
- **And** the sky still rises from pale to deep, with no cloud, star or moon drawn
- Test level: unit, headless 3D

### S318-AC4 (US1): windows glow

- **Given** the evening or the night light
- **When** towers with a known wall are drawn
- **Then** all their windows glow the same warm light, whatever the company, wall, price or mood
- **And** an unread tower has no window, so no glow; in the morning and the day none glows, and in the 30 minutes between
  two lights the glow passes with them
- **And** a rotted tower's gaps still show beside its lit windows
- Test level: unit, headless 3D

### S318-AC5 (US2): every fact can still be read

- **Given** any of the four lights
- **When** these pairs are drawn side by side: any two of the seven wall looks; the flag, the seal and the raven against each
  wall; ring water against the ditch's bed; Mr Market's coat against the ground; the scaffold, the mists and the cloud
  against the sky, the ground and each wall; his mask against his face
- **Then** the difference of colour in each pair is at least half of the smallest difference such a pair has by day
- **And** labels take no light, so 3D standard rule 18's contrast holds
- Test level: headless 3D, unit

### S318-AC6 (US1): a storm is still a storm

- **Given** any light, and a storm he started
- **When** the yard is drawn
- **Then** the sky and the light are darker than that light without a storm, and they return to it when the storm ends;
  S111's one-second change and reduced motion hold
- Test level: unit

### S318-AC7 (US1): it changes while he plays, without a jump

- **Given** the yard open while the time passes, or the clock changed or unreadable
- **When** the light is worked out, at most once a minute
- **Then** while time runs on and the page shows, one minute moves each colour and strength by at most a tenth of the way
  between two lights; where the sun changes side, its strength may instead move by a tenth of the stronger light's, and it
  changes side only while at a tenth of the weaker light's strength or less
- **And** after a change of the clock, or a return to the page, the right light is there at once; a clock that cannot be read
  gives day
- **And** under reduced motion it changes the same way: it is a slow change, not a movement
- Test level: unit

### S318-AC8 (US2): nothing is kept, sent or asked

- **Given** any light
- **When** he plays
- **Then** the time is read on his device only; it is not stored, logged or sent, and no place or permission is asked for
- **And** no word, reward, price, mood or person changes with the hour, and nothing tells him to come at another hour
- Test level: unit, e2e

### S318-AC9 (US1): inside the caps

- **Given** the fullest yards S303's caps tests know, in each light
- **When** they are counted headless
- **Then** draws and triangles are the same as in the day
- Test level: e2e

### S318-AC10 [manual] (US1, US2): Faiz looks

- **Given** the deployed app on his desktop
- **When** Faiz opens the yard once in the day and once after 18:00
- **Then** the evening is worth seeing, the towers still tell their walls, a rotted tower with lit windows still looks weak, and nobody takes the light for a market sign
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | AC1: the light does not depend on the town |
| Unknown data | AC4, AC5; an unreadable clock: AC7 |
| Error or offline | AC1: it needs no answer |
| First visit and return visit | AC8: nothing stored |
| Phone, portrait | AC9; no shadow map there, as now |
| Reduced motion | AC6, AC7 |
| Screen reader | Not applicable: the light carries no fact and no word |

## Constraints

- Rules 2, 6, 8 and 9. The hour never touches a fact, a word or a rule.
- 3D standard rules 8, 9, 17: one shadow map as today, no pass over the whole screen, colours from the token file.
- A test must see the same light whenever it runs.

## Dependencies

- **S317** (windows) first. **S309** (sky): its AC1 holds the sky and sun the same at every hour; S318's code PR carries its rev 3, worded in the plan.
- **S111** (storm), **S103** (lands), **S303** (caps).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no hour is better than another, nothing is earned, missed or announced |
| **Data check.** | Reads the device's clock on the device. Stores and sends nothing |
| **Truth check.** | No number and no fact. The light never follows the market, a price or a mood |
| **Name check.** | No new name |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Come home to a lit town in the evening |
| Real fact shown visually | None |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Look: 0 taps |
| Plain view | Unchanged, always the same light |
| Key labels in game voice | None |

## Out of scope

- Real sunrise times, seasons, weather, stars, lamps by the path, sounds by the hour, a switch to choose the light.
- The colours of panels and buttons.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-26 | S309 left out a day and night. Now? | Yes: Faiz put design first, and it costs no draw | open: Faiz confirms at spec PR | AC1 |
| 2 | 2026-12-26 | The real sunset where he lives? | No: that needs his place, and a Norwegian winter would be night by mid-afternoon | open: Faiz confirms at spec PR | AC1, AC8 |
| 3 | 2026-12-26 | A switch to keep it day? | Not yet: ask after his look | open: Faiz confirms at spec PR | AC10 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-26 | First version | AC1 to AC10 added | the spec PR |
