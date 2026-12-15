# S102 plan: Mr Market's four days at Pip's Lemonade

| | |
|---|---|
| Spec | `specs/102-mr-markets-four-days/specification.md`, rev 1 |
| Spec issue | #279 |

## In plain words

A small practice file holds last week and the four days as written values, and a pure module turns them into
each day's lines and judges a pick. One HTML panel plays the days. It opens from Pip's tower card and from the
Plain view, in practice only. Nothing is fetched, stored or drawn in 3D.

Biggest risk: the panel and the tower card compete for the top of a phone screen; the panel takes the card's
place while open. Undo: revert the task PRs; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, PX player-experience) |
|---|---|---|---|---|
| 1 | `places/practice-yard/fourDays.ts`: `LAST_WEEK` {mood cheery, price "5", guesses "3.5"/"4.5"/"6"} and `DAYS` (four rows: day word key, mood, price string, ledger key, right answer key), written, never computed. Pure `dayLines(i)` returns heading, last-week line, shout, ledger, question and answers; `judge(i, pick)` returns {right, line}; an out-of-range day or unknown pick returns null, never a right answer; `opensFourDays(towerId, practice)` is true only for `pip` in practice | Read the world answer's Pip at run time | The story must not change when the sample town is rebuilt; AC5's test ties them | C1, C8 |
| 2 | AC5's test reads `fixtures/worlds/sample-town.json` for Pip's price and worth range, compares them as numbers (the fixture writes "6.0"), and checks each day's mood with a small zone helper in the test file (under low gloomy, under middle glum, up to and including high cheery, above giddy; S501-AC2's zones) and that no price equals a guess | Import the backend rule | Python rule, TypeScript test; `practice-yard` is outside S401-AC4's lint, so the comparison may live here | C1, C2 |
| 3 | Words in `places/practice-yard/words.ts` under `fourDays`: open button, title, day names, last-week line, the three answers, ledger lines, "Caught it: {why}", "Missed: {why} It was: {right}", per-day reasons, "Next day", the three lessons, "Back to the yard". Shouts reuse `cartWords.shout` with "{price}" as "{n} coins"; mood names reuse `whatChangedWords.moods` | A new shared words file | One words file per place | PX 17 to 19 |
| 4 | `hud/FourDaysPanel.tsx`: `role="dialog"` named by its title; state {day 0 to 4, pick}; Esc and "Back to the yard" close; focus moves to each day's heading; on close focus returns to the opener when it is still in the page, else `document.body` | Steps as separate cards | One dialog, one focus rule | PX 26, C8 |
| 5 | `hud/TowerCard.tsx` takes an optional `extra` {label, onClick} and `covered: boolean`; `WorldPage.tsx` passes `extra` when `opensFourDays(card.id, town.practice)`. While the panel is open the card is `covered`: it stays mounted with the `hidden` attribute and its Esc listener is off, so one Esc closes only the panel. When `covered` turns false the card focuses its extra button in an effect, after it is shown again. The phone stick is not drawn and `shared.stick` is zeroed while the panel is open | Close the card on open | Focus returns to the opener (AC7) | PX 15, 26, 28 |
| 6 | `plain/YardPlain.tsx` takes `fourDays: boolean` (practice) and draws the open button and the panel; `PlainPage` and `WorldPage` pass `town.practice` | A second panel | The Plain view and no-WebGL path get the same panel | PX 32 |
| 7 | The hook is unchanged: the e2e reads the dialog | A hook key | The panel holds no fact a test needs from the frame | C8 |

## Data

None. No table, field, migration or browser storage key.

## API contracts

None.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `places/practice-yard/fourDays.ts`, `words.ts`, tests | New, pure | None |
| `hud/FourDaysPanel.tsx`, `hud/hud.css` | New HTML, top centre like the tower card | 0 draws |
| `hud/TowerCard.tsx`, `world/WorldPage.tsx` | Extra button, panel state, stick | 0 draws; cold-load words unchanged |
| `plain/YardPlain.tsx`, `plain/PlainPage.tsx` | Button and panel in practice | None |

No change to `Towers.tsx`, `YardScene.tsx` or any 3D file.

## Dependencies

- Depends on: S107-T1, T2; S105-T3 words; S501; S402 fixture. No `ci.yml` or `.claude/` change.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S102-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest; e2e | "only Pip's card in practice opens the four days"; "the Plain view shows the button in practice" | ids; demo stack |
| AC2 | Vitest; e2e | "each day names the day, last week, the shout, the ledger, the question and three answers in one order"; "focus lands on Monday's heading" | practice file |
| AC3 | Vitest; e2e | "every answer on every day gets Caught it or Missed with the reason, and a miss names the right answer"; "a bad day or pick is judged null"; "one right and one wrong pick lock, then Next day" | practice file |
| AC4 | Vitest; e2e | "after Thursday the three lessons and Back to the yard" | practice file |
| AC5 | Vitest | "last week matches the sample town's Pip; each day's mood is its zone; no price on a guess" | `fixtures/worlds/sample-town.json` |
| AC6 | Vitest; e2e | "no word counts days, answers or visits"; "a full play and a replay send nothing, write no storage key (keys compared before and after) and start at Monday" | words; demo stack |
| AC7 | Vitest; e2e | "fixed lines 12 words or fewer, no banned word"; "one Esc closes only the panel, the tower card stays and its button has focus"; "Back to the yard closes, dialog named"; "the stick hides on a phone" | words; desktop and 390 x 844 |
| AC8 | manual | Faiz's and the newcomer's lines in `evidence.md` | deployed app |

The Plain view e2e runs pre-merge (no walk). The walk to Pip's tower is @slow, as S107's are.

## Reviewers this plan needs

`constitution-auditor`, `spec-checker` and `economy-checker` (practice numbers and zones) on the spec PR;
`player-checker` on T2.

## Rollback

Revert the task PRs. Nothing is stored.

## Risks and open questions

- Pip's place in the sample town is far from the start; the Plain view button is the quick way in.
- If the sample town is rebuilt with another Pip, AC5's test fails first, by design.
