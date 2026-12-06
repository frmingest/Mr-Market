# S401: One world state

Status: Draft

| | |
|---|---|
| Spec issue | #14 |
| Area | architecture |
| Roadmap sprint | Sprint 1 |
| Written by | System Architect agent |

## In plain words

The world asks the server once and gets one answer: every tower's wall, size and Mr Market's mood, set by tested rules. Unknown facts are fog. The sample town (S402) uses the same answer.

## Words used here

- **As-of.** A stored fact's date, never the request time.
- **Test town.** A test database of the sample town's made-up companies (S402) as stored rows, sample mode off.

## User stories

- **S401-US1.** As the owner, I want the world from one request, so that it never shows half a picture.
- **S401-US2.** As a 3D developer, I want one fixed answer shape, so that I draw without guessing.
- **S401-US3.** As the owner, I want unknown facts as fog with a reason, so that nothing invented looks real.
- **S401-US4.** As a reviewer, I want proof the world calls nothing outside, so that it spends no quota.
- **S401-US5.** As the owner, I want each wall and size set by one written rule, so that I see why.

## Answer shape

Top level: rule versions; as-of (the newest fact used); mode (`real`, or `sample` in S402); places (each v1 place, D-001, open or later with a reason); towers (one per stored position); note (plain line or null).

Each tower: id, name, size, wall state, mood, worth range (low, middle, high, currency) and price (amount, currency, date). Mood is one of S501's six: Gloomy, Glum, Cheery, Giddy, Masked or Asleep (unknown). Each fact also carries source and as-of (AC7). Land follows size; scenery, not a fact.

## Wall and size rules (v1)

Aladdin's tested rules, reused as v1 with a provenance line (rules 3 and 9); one ladder per fact.

- **Wall, most companies** (latest filed statement). Net cash (net debt zero or below): basalt. Net debt to EBITDA: up to 1x granite, 2.5x brick, 4x timber, above rotted. Debt with EBITDA zero or below: rotted. Interest cover under 3x: one tier weaker, never below rotted; basalt never drops. Cover not stored: no drop, reason "cover not stored". No net debt, or debt without EBITDA: unsurveyed.
- **Wall, banks and insurers.** Equity to assets 10% or more granite, 7% brick, 5% timber, below rotted. Either missing: unsurveyed.
- **No balance sheet** (a fund): not applicable.
- **Reason line**, on every wall: the deciding number and edge, such as "net debt is 1.8x EBITDA (brick: up to 2.5x)" for Pip's Lemonade, or what is missing.
- **Size.** Share of the town by value (D-021): 15% or more great, 7% medium, 3% small, below tiny, none unknown. Shares count priced holdings only; the note says how many are left out.

## Acceptance criteria

### S401-AC1 (US1): one answer

- **Given** a signed-in owner (S901) and the test town
- **When** the world asks for its state
- **Then** one response holds every key in "Answer shape", mode `real`
- Checked by: API.

### S401-AC2 (US2): fixed shape

- **Given** the response
- **When** checked against the published schema
- **Then** it matches; CI fails on stale generated client types
- Checked by: API.

### S401-AC3 (US3): fog, not defaults

- **Given** in turn: no worth range; a price past S501's age limit; both; no statement; no price
- **When** the state is built
- **Then** Masked, Asleep, Masked, wall unsurveyed, size unknown, each with a reason; no made-up number
- Checked by: unit.

### S401-AC4 (US1): judged by code only

- **Given** the same inputs and rule versions
- **When** the state is built twice
- **Then** bodies and ETags match; a lint bars the browser's world code from rule thresholds and amount comparisons
- Checked by: unit, lint.

### S401-AC5 (US1, US4): reads never fetch, within budget

- **Given** the test town (30 towers); any outside provider call fails the test
- **When** the state is requested
- **Then** it answers; the database watcher sees no write; 15 queries or fewer; 150 KB gzipped or less
- Checked by: API, a CI gate.

### S401-AC6 (US1): quick repeat

- **Given** a client holding the state and its ETag
- **When** it asks again with that ETag
- **Then** unchanged gives 304, no body; a changed fact or rule version gives 200 and a new ETag
- Checked by: API.

### S401-AC7 (US3): sourced or honestly unknown

- **Given** any state, test town or unit input
- **When** it is built
- **Then** every fact has source and as-of, or its unknown form with a reason; never zero or a default (rule 2)
- Checked by: unit.

### S401-AC8 (US3): empty town

- **Given** no positions
- **When** the state is built
- **Then** towers is empty and the note holds a plain line
- Checked by: unit.

### S401-AC9 (US1): closed when signed out

- **Given** no session, in either mode, with or without an ETag
- **When** the state is requested
- **Then** 401 with no world data, never 304; S901's route walk lists it closed
- Checked by: API.

### S401-AC10 [manual] (US1): server time

- **Given** the test town on the test stack
- **When** at least 100 requests are timed
- **Then** p95 is 300 ms or less, logged in evidence.md; by hand until S601's nightly job; not a PR gate
- Who looks: Faiz at look-and-judge.

### S401-AC11 (US5): wall rule

- **Given** Pip's Lemonade on and just past every edge; cover 2.9x, 3x and not stored; each missing input
- **When** the wall rule runs
- **Then** each wall and reason line follow the rules (2.9x drops a tier; 3x and not stored do not; rotted and basalt never move)
- Checked by: unit.

### S401-AC12 (US5): size rule

- **Given** shares of 15%, 14.9%, 7%, 3%, 2.9% and none; then one unpriced holding
- **When** the size rule runs
- **Then** great, medium, medium, small, tiny, and unknown with a reason; then priced-only shares, and a note saying one is left out
- Checked by: unit.

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC8 |
| Unknown data | AC3, AC7, AC11, AC12 |
| Error or offline | AC7 (as-of); the last world is S301's |
| First and return visit | AC6, AC9 |
| Phone, portrait | payload, AC5 |
| Reduced motion, screen reader | not applicable: data only |

## Constraints

- Judgement in backend code only; reads never fetch; no LLM in v1.
- The plan names the Aladdin sources; tests use made-up data only.
- Budgets are the architecture document's proposed targets.

## Dependencies

- **S402**: the sample town.
- **S901** session; **S501** moods and price age; **S601** CI contract layer and nightly job; **S301** draws the answer.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: stored facts; no alert or visit count. Owner's-mind test: pass |
| **Data check** | Stored facts only; nothing sent; no new vendor |
| **Truth check** | Yes: AC3, AC4, AC7, AC11, AC12 |
| **Name check** | No new names |

## Out of scope

- Loading real positions, prices and statements.
- Damped size: a class moves only when the share passes an edge by 1 point against yesterday's class (later spec), which real-price size needs first.
- The Brain and moat (fog, R11), standing (D-012), the vault (D-001).
- Today's watch (Faiz, 2026-12-06): the later journal spec.

## Clarifications log

| # | Date | Question | Answer | By | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-06 | Wall and size rules? | "Reuse Aladdin's tested rules as v1" | Faiz | AC11, AC12 |
| 2 | 2026-12-06 | 300 ms? | Proposed target, measured nightly, not a PR gate | Faiz | AC10 |
| 3 | 2026-12-06 | Budgets ran in sample mode | Now the test town | spec-writer | AC5 |
| 4 | 2026-12-06 | Cover not stored? | No drop | main session | AC11 |
| 5 | 2026-12-06 | Real-price size? | After damped size | main session | Out of scope |
| 6 | 2026-12-06 | Unpriced holding? | Shares over priced only | main session | AC12 |

Rows 4 to 6: decided by main session on Faiz's delegation, 2026-12-06.

## Questions for you

None open.

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-03 | First version; split at Clarify (Faiz agreed); never approved, so renumbered | Old AC1, 2, 6 to 10, 13, 15 to 17 are AC1 to AC10; AC11, AC12 new; the rest are S402's | #N |
