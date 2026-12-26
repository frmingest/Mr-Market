# S315 plan: Sound you turn on

| | |
|---|---|
| Spec | `specs/315-sound-you-turn-on/specification.md`, rev 2 |
| Spec issue | #509 |

## In plain words

Every sound is made by a little code when it is needed, so nothing is downloaded. The browser's audio is not touched until
you press the button. The game's parts only say "a step", "a knock"; one small sound part decides whether anything plays.
The biggest risk is taste: made-up steps can sound cheap, so you judge them. Undo: revert the pull request.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | The browser's own Web Audio, no library. The recipes follow Aladdin's `frontend/src/lib/fortressSound.ts`, with a provenance line | The Kenney files in Aladdin's `frontend/public/audio/` | No download, no licence row. If Faiz finds the steps poor, those files are the next revision | 7, 9 |
| 2 | Pure `engine/sound/soundPlan.ts`: the closed list of cues, each cue's recipe (noise or tone, length, loudness, filter), four voices at most, one limit of 0.25 on all of them and the wind together, and the M key's rule (`ignoreKeyDown`, or a repeat) | Rules inside the player | Every number has a test; AC4 compares the list | 6, 8 |
| 3 | `engine/sound/player.ts` holds the one audio context: made on the first press, faded out in 0.2 s and suspended when off or hidden, closed when the page goes. A refusal returns "blocked" and the button goes back to off | Make it at load | 3D standard rule 33; AC1 | 6 |
| 4 | Parts of the game call `cue("knock")` on a tiny bus, `engine/sound/bus.ts`. With sound off a cue makes nothing, but the bus remembers outdoors or indoors, so turning sound on starts the wind | Pass a player down the tree | No new props through the page | 8 |
| 5 | Steps: pure `engine/sound/strides.ts` adds up the ground covered between two drawn frames and gives a step each 2 m walking and 2.75 m running, 3 and 4 a second (rev 2). In the air or blocked it adds nothing. In the yard, grass or path comes from `yardLook.pathShade` at half or more; on a land every step is grass | A timer | Steps match the ground covered, so a wall gives silence | 8 |
| 6 | The Walker calls the stride rule in its frame step: numbers only, nothing allocated. Landing is its height reaching 0 | A second loop | 3D rule 6 | 8 |
| 7 | `hud/SoundButton.tsx`, in its own small style file `hud/sound.css`: bottom right, just left of "Plain view", in both views; `aria-pressed` and its words give the state. | In the Menu | The practice town has no Menu; a file of its own avoids `hud.css` conflicts | 8 |

## Data

none.

## API contracts

none.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `engine/sound/*` | rules, player, bus | no draw, under 3 kB compressed |
| `hud/SoundButton.tsx`, `hud/sound.css`, `data/words/sound.ts` | button and words | none |
| `world/Walker.tsx`, `hud/TowerCard.tsx`, `hud/BookPanel.tsx`, `App.tsx` | one call each; the button's place | none |

The button stands in `App.tsx`, beside the page, so `WorldPage.tsx` is not touched. The Walker says
"outdoors" on the bus when it mounts and "indoors" when it goes, which it does in the Plain view: that starts and stops the wind.

## Dependencies

- Specs or tasks that must merge first: none. It touches no file that S103-T6 or S108-T5 changes, except one line in
  `TowerCard.tsx`.
- New libraries or services: none. Settings: none.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S315-AC1 | unit, e2e | "S315-AC1: silent until asked" | a counted fake audio context |
| S315-AC2 | unit, e2e | "S315-AC2: one button and M" | key events, a text field |
| S315-AC10 | unit | "S315-AC10: a cue for each thing shown" | strides on grass, path, a land, in the air, at a wall; a fake bus watching the card, the Book, a landing and the Walker; sound turned on after the Walker stands |
| S315-AC4 | unit | "S315-AC4: the cues are exactly these" | the table's list |
| S315-AC5 | unit, e2e | "S315-AC5: hidden is silent" | visibility events |
| S315-AC6 | unit | "S315-AC6: a browser without audio" | no context; one that refuses |
| S315-AC7 | unit | "S315-AC7: soft, small, nothing stored" | recipes; storage and network watched |
| S315-AC8 | e2e | "S315-AC8: the button covers nothing" | 390 x 844, card and slate open |
| S315-AC9 | manual | look-and-judge | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `player-checker`, `spec-checker`, `truth-checker`.

## Rollback

Revert the pull request. Nothing is stored.

## Risks and open questions

- No test here can hear. The tests prove what plays and when, never that it sounds good (AC9).
