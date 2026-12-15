# S107 plan: Knock on a tower

| | |
|---|---|
| Spec | `specs/107-knock-on-a-tower/specification.md`, rev 1 |
| Spec issue | #264 |

## In plain words

Two small HTML pieces sit over the yard: a plate that names the tower next to the hero, and a card that opens
when you knock. A pure module picks the tower and writes the card's lines from the world answer, the same facts
the Plain view lists. K, a click or a tap knocks; Esc, "Walk on" or walking away closes. No 3D change, nothing
stored, no new request.

Biggest risk: the plate and card crowd the phone's bottom edge (stick, slate, hint). Faiz judges it at AC9.
Undo: revert the task PRs; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, PX player-experience, 3D 3d-world) |
|---|---|---|---|---|
| 1 | New pure `world/knockLogic.ts`: `knockTarget(pos, placed)` returns S302's `nearestTower` (same 2 m reach, ties to answer order); `knockCard(tower, onCart)` takes the world answer's own tower (`TowerFacts` plus name), looked up by the target's id in `load.world.towers` as `cartTower` works on that list, never the `PlacedTower`, which holds no per-fact words or reasons; it returns `{ title, walls, size, cart }` lines. A stale price reaches the card as the answer's unknown size with its reason (S302's fog rule), so AC3 covers it. A pure `isKnockKey(code, mods, tagName)` holds the K guard | Fold into `townPlainLogic.ts` | One job per module; the Plain view stays untouched | C8 |
| 2 | Known words are checked with the same `SIZE_HEIGHTS` and `WALL_LOOKS` key tests `towerLooks.ts` and `townPlainLogic.ts` use; anything else is "unknown" plus the reason, or "not known". `not_applicable` gets its own line. A missing name reads "unknown" as the Plain view does | A new list of words | One source for what the browser knows | C2 |
| 3 | Words in a new `data/words/knock.ts`: plate, button, aria prefix, "Walk on", one meaning line per wall (basalt "Strongest walls: cash covers its debt.", granite "Strong walls: it owes little.", brick "Middling walls: it owes some.", timber "Weak walls: it owes a lot.", rotted "Weakest walls: it owes too much."), size words ("A great tower." to "A tiny tower."), the cart line. Snapshot and words test follow | Place words file | The words lint scans `data/words/`; S101 and S105 sit there | PX 17 to 19, 3D 38 |
| 4 | `hud/KnockPlate.tsx` and `hud/TowerCard.tsx` draw only the words they are handed, like `CartSlate.tsx`. The card is `role="dialog"` named by its heading; focus moves to the heading on open and back to the Knock button (or `document.body`) on close | One component | Each under 80 lines; matches the slate and Weigh panel pattern | PX 26, C8 |
| 5 | The plate's K: a window `keydown` in `KnockPlate.tsx` that asks `isKnockKey` (decision 1: `KeyK`, no modifier, not in an input or textarea); it calls the same `knock()` as the button (one action entry). `engine/move/input.ts` is unchanged: K is not a move key | Add K to `Keys` | Knocking is not movement | PX 13, 14 |
| 6 | `WorldPage.tsx` keeps `near` (tower id or null) from a 100 ms interval on `knockTarget(figureSpot(), placed)` (`TowerReason` polls at 250 ms; the plate wants a quicker answer), and `knockedId` (tower id or null; `open` already names the yard or Plain view). It closes the card when `near` no longer equals `knockedId` (out of reach or next to another tower), and draws the view hint line only while `near` is null | Read in the frame loop | An HTML plate needs no frame accuracy; WorldPage stays under 300 lines | 3D 40, PX 20 |
| 7 | While a card is open on the phone tier, `TouchStick` is not drawn and `shared.stick` is zeroed, so the hero stops | Hide with CSS | A hidden stick that keeps its wish would walk the hero away | PX 15, 28 |
| 8 | The cart line shows when the card's tower id equals `cartTower(...)`'s id, the tower WorldPage already picks | A new pick | One tower of the day (S101) | C2 |
| 9 | The test hook gains `knocked()`: the open card's tower id, or null (an id like `cart()`'s look id, never a fact). `hookBridge.ts` `shared.knocked`; `resetShared` clears it; the S301-AC8 key list test grows to ten | Read the DOM | The e2e asks the yard, as for the cart | C8 |
| 10 | CSS: the plate at bottom centre above the hint (desktop `bottom: 6rem`; coarse pointer `bottom: calc(10.5rem + safe-area)`, clear of the stick and slate); the card at top centre under the guide, `z-index: 4`, `max-height: 50vh`, so it never sits on the Weigh panel | Card at the bottom | The Weigh panel owns the bottom centre | PX 15 |

## Data

None. No table, field, migration or browser storage key.

## API contracts

None. The card reads the world answer the yard already holds.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `world/knockLogic.ts` and test | New, pure | None |
| `data/words/knock.ts`, `words.snapshot.txt` | New words | None |
| `hud/KnockPlate.tsx`, `hud/TowerCard.tsx`, `hud/hud.css` | New HTML | 0 draws |
| `world/WorldPage.tsx` | Mount, near/open state, hint line, stick | Words on screen: plate adds 3 or 4, hint removes 15 (desktop) or 9 (phone) |
| `world/hookBridge.ts`, `engine/testHook/testHook.ts` | `knocked()` | None |

No mesh, light or model: S303-AC8's draw caps hold. S307's door mesh (another spec) needs nothing from here.

## Dependencies

- Merged: S302, S401, S101-T1 to T4, S304-T5 (hint line). No `ci.yml` or `.claude/` change.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S107-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest; e2e | "only K with no modifier, outside an input, knocks"; "the target is the nearest tower within reach, ties to answer order, none out of reach"; "walking up shows the plate with the name, walking away hides it; the view hint steps aside"; "no plate with no towers or the Plain view open" | placed towers; demo stack |
| AC2 | Vitest; e2e | "the card has a walls line (word, meaning, reason) and a size line (word, reason)"; "K, a click and a tap each open the card in one tap with focus on its heading"; "K with no plate does nothing" | sample town |
| AC3 | Vitest | "every unknown wall and size reads unknown with its reason, or not known"; "not applicable reads No walls to judge"; "a missing name reads unknown" | inline towers |
| AC4 | e2e | "Esc, Walk on, walking away and walking next to another tower close the card; focus returns"; "on a phone the stick hides while the card is open and Walk on closes it" | desktop and 390 x 844 |
| AC5 | Vitest | "only the cart's tower has the Mr Market line"; "the walls, size and reason lines of every sample card hold no price amount, worth guess or mood word" (the answer's wall and size reasons carry debt, equity and share lines only) | sample town |
| AC6 | Vitest; e2e | "the knock words hold no count"; "knocking three towers sends no request and writes no storage key; the hook says the open id, then null" | demo stack |
| AC7 | Vitest; e2e | "the knock words pass the lint, 12 words or fewer, in the snapshot"; "the button is named Knock on and the name; the card is a dialog named by the company" | words; demo stack |
| AC8 | Vitest | "for all 30 sample towers the card's name, size and wall words and reason strings each appear in that tower's `towerPlainLine`" | `fixtures/worlds/sample-town.json` |
| AC9 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor` and `spec-checker` on the spec PR; `player-checker` on T2 (frontend). No economy
path changes; the card repeats the answer's reasons as written.

## Rollback

Revert the task PRs. Nothing is stored, so nothing is left behind.

## Risks and open questions

- Phone crowding at the bottom edge (decision 10); AC9 judges it.
- Player-experience rule 13 names E for walk-up actions; S304 gave E to the view. The standard's next edit
  should name K (noted in the spec, not changed here: `.claude/` edits need Faiz's click).
