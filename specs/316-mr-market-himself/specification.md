# S316: Mr Market as a real character

| | |
|---|---|
| Spec issue | #542 |
| Area | 3D |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's messages of 2026-12-26 |

## In plain words

Mr Market gets a face, a yellow crier's coat, a three-cornered hat and a big ginger moustache. His cart gets spoked
wheels and a brass scale. You can read his mood on his face and in how he stands, and he moves a little. What his
moods mean, and what he says, stay as they are.

## User stories

- **S316-US1.** As the owner, I want Mr Market to look like a person, so that the game's main figure is worth looking at.
- **S316-US2.** As the owner, I want his mood on his face and in his body, so that I read it before I read a word.

## Words used here

| Word | Meaning |
|---|---|
| Look | One of the eight things the cart can show (S101): four moods, Masked, Asleep, an empty cart, or no cart |
| Drawn size | Triangles counted once, without the extra count a desktop shadow adds |

## Acceptance criteria

### S316-AC1 (US1): a person with a face

- **Given** any look where Mr Market stands (four moods and Masked)
- **When** he is drawn, in the yard or on a company's land
- **Then** he has a head with eyes, brows, nose, ears, ginger hair and a moustache; a three-cornered hat with a feather;
  a yellow coat with pale trim, a blue waistcoat, and shoes; two arms with hands
- **And** he is taller than the hero, hat included, and at most 2.4 m tall from his feet to the feather's tip
- Test level: unit, headless 3D

### S316-AC2 (US2): each mood has its own body and face

- **Given** the four moods S501 gives
- **When** he is drawn
- **Then** the poses of S101-AC1 stay: Gloomy slumped under a rain cloud with rain, Glum head down with hands in
  pockets, Cheery upright with music notes, Giddy on the cart juggling three balls
- **And** the moustache's ends droop for Gloomy and Glum and turn up for Cheery and Giddy, and no two moods share the
  same brows, moustache ends and eyes together
- Test level: unit

### S316-AC3 (US2): unknown never looks like a mood

- **Given** the looks Masked, Asleep, empty and unreachable
- **When** they are drawn
- **Then** Masked wears a pale mask over his eyes, has folded arms, a level scale and mist on the worth pan; his brows and
  moustache ends are level, which no mood's are
- **And** Asleep has shutters down and a "Back soon" board, and he is not drawn; an empty cart is the cart alone with a
  level scale; unreachable is S101-AC15's mist patch and no cart
- Test level: unit

### S316-AC4 (US1): a proper cart and scale

- **Given** any look with a cart
- **When** it is drawn
- **Then** the cart has plank sides, spoked wheels, two handles, a slate with chalk marks that are not letters or digits, and a
  brass scale with two hanging pans
- **And** the worth pan holds a pale block and the price pan a dark ball; the worth pan hangs lower for Gloomy and Glum,
  the price pan for Cheery and Giddy, and they are level otherwise, as today
- Test level: unit

### S316-AC5 (US1): he moves a little

- **Given** a look where he stands
- **When** the player watches
- **Then** he breathes, Cheery sways, and Giddy bounces and his balls rise and fall; no lift passes 0.15 m, no lean 4
  degrees and no stretch 2 percent; no foot leaves its place but Giddy's, and the cart stands still
- **And** under reduced motion, or when that wish is unknown, nothing moves
- **And** at most one more looping movement counts than today, and at most three run at once while it does not rain
- Test level: unit, e2e

### S316-AC6 (US1): he stands where he stood

- **Given** the yard and a company's land
- **When** his new shape is measured
- **Then** the cart's solid ground is unchanged, his feet stay within 0.5 m of today's spot, and nothing of his or the
  cart's that touches the ground is on another solid thing, on the land's clear ground, or on the path's middle 0.8 m;
  arms, handles and props may hang over
- **And** S103-AC14's three views on arrival still hold him, the cart and what floats by him, in every look
- Test level: unit

### S316-AC7 (US1): inside the caps

- **Given** the fullest yards S303's caps tests know, clear and in a storm
- **When** they are counted headless from every side
- **Then** S303-AC11's and S111-AC10's caps still hold with no cap changed, and he, his cart and his props have a drawn size of 4,300
  triangles or fewer in every look and take no more draws than today in the same look
- Test level: unit, e2e

### S316-AC8 (US2): the words stay

- **Given** the Plain view, the slate on screen, "Weigh it" and a screen reader
- **When** any look is shown
- **Then** every word and every tap is as before this spec
- Test level: unit, e2e

### S316-AC9 [manual] (US1, US2): Faiz looks

- **Given** the deployed app on his desktop
- **When** Faiz stands in front of the cart, and looks at the picture of all six looks in the pull request
- **Then** he belongs beside the hero and the four people, and each mood reads without a word, also in greyscale
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | AC3 |
| Unknown data | AC3 |
| Stale price | AC3: Asleep |
| Error or offline | AC3: unreachable. No file is loaded, so none can fail |
| First visit and return visit | AC2: the same look for the same mood; nothing stored |
| Phone, portrait | AC7 |
| Reduced motion | AC5 |
| Screen reader | AC8 |

## Constraints

- Rules 2, 6, 7 and 8. He is drawn by our own code: no file, no pack, no library.
- A mood is shown by shape, never by colour alone. No coin, money bag, glow or sparkle.
- No outline, as S314: the fullest phone yard has no draw left.
- The balls are blue, yellow and cream: no red or green.

## Dependencies

- **S101** (looks, scale, words; S316's code PR carries its rev 4, worded in the plan), **S501** (moods), **S103** (his place on a land), **S303** (caps).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: a mood means what it meant, and nothing calls him over |
| **Data check.** | Reads the same mood from the same answer. Stores and sends nothing |
| **Truth check.** | No number. Unknown keeps its mask, shutters and mist |
| **Name check.** | "Mr Market" is Graham's parable. The figure is our own: a town crier in yellow with a three-cornered hat. No top hat, white moustache or cane, so not a famous board game's banker |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Meet Mr Market at his cart |
| Real fact shown visually | His mood about today's company, as before |
| Identity score target (0 to 3) | 3 |
| Main task and taps from a cold load | See his mood: 0 taps |
| Plain view | Unchanged |
| Key labels in game voice | None new |

## Out of scope

- Walking, turning to the player, a voice, new lines, new moods, moving the cart.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-26 | A figure from the free pack, or our own? | Our own: the pack has no crier, and its figures cannot take six poses without a file and four or more draws | open: Faiz confirms at spec PR | AC1 |
| 2 | 2026-12-26 | S101's plan keeps his poses still. May he move now? | Yes, a little: S101's plan left motion to a later spec. Its AC27 (still poses) is replaced; the page cannot tell that a screen reader is on, so reduced motion decides | open: Faiz confirms at spec PR | AC5 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-26 | First version | AC1 to AC9 added | the spec PR |
