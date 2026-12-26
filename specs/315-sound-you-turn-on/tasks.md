# S315 tasks: Sound you turn on

Spec: `specs/315-sound-you-turn-on/specification.md`, rev 2. Plan: `specs/315-sound-you-turn-on/plan.md`.

## Tasks

One PR: T1 to T3. Alone: T4 (Faiz listens).

- [x] S315-T1 The sound rules, the strides and the player (S315-AC1 unit half, S315-AC10, S315-AC4, S315-AC5 unit half, S315-AC6, S315-AC7) · after: none · 4 h
- [x] S315-T2 The button, the M key and the words (S315-AC1, S315-AC2, S315-AC5, S315-AC8) · after: T1 · 3 h
- [x] S315-T3 The game says when: steps, landing, knock, page and wind (S315-AC10) · after: T2 · 2 h
- [ ] S315-T4 [manual] Faiz listens for two minutes; one `evidence.md` line (S315-AC9) · after: T3, deploy · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S315-AC1 | T1, T2 | unit, e2e |
| S315-AC2 | T2 | unit, e2e |
| S315-AC10 | T1, T3 | unit |
| S315-AC4 | T1 | unit |
| S315-AC5 | T1, T2 | unit, e2e |
| S315-AC6 | T1 | unit |
| S315-AC7 | T1 | unit |
| S315-AC8 | T2 | e2e |
| S315-AC9 | T4 | manual |

## Found while building

- A card left open while he looks at the Plain view does not knock again on the way back.
- A pointer press on the sound button takes no focus, so Space still jumps (S311-AC4).
- `hud/sound.css` narrows the tower reason in a narrow desktop window and shortens the tower card on a sideways
  phone under the guide line, so neither lies over the button (S315-AC8).
- While the marketplace or library panel is open M rests, as every key does there.
- A land draws a path to its gate, but its steps sound as grass, as the cue table says.
