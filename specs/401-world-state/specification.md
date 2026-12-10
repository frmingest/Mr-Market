# S401: One world state

| | |
|---|---|
| Spec issue | #14 |
| Area | architecture |
| Roadmap sprint | Sprint 1 |
| Written by | System Architect agent |

## In plain words

One answer holds every tower's wall, size and mood; unknowns are fog. S402's sample town uses it too.

## User stories

- **S401-US1.** As the owner, I want the world in one answer, so that it is never half shown.
- **S401-US2.** As a 3D developer, I want one fixed answer shape, so that I draw without guessing.
- **S401-US3.** As the owner, I want unknown facts as fog with a reason, so that nothing invented looks real.
- **S401-US4.** As a reviewer, I want proof the world calls nothing outside, so that it spends no quota.
- **S401-US5.** As the owner, I want one written rule per wall and size, so that I see why.

## Wall and size rules (v1)

Aladdin's tested rules as v1, with a provenance line (rules 3, 9). Each wall's reason line gives the deciding number and edge ("net debt is 1.8x EBITDA (brick: up to 2.5x)" for Pip's Lemonade) or what is missing. A figure that would round onto an edge it is not on shows three decimals, or more until it differs (net debt to EBITDA, cover, equity to assets).

- **Walls.** Funds (no balance sheet): not applicable. The stored sector picks the ladder; none stored: unsurveyed, "sector not stored". Others (latest filed statement): net debt below zero basalt; zero basalt, "cash covers all debt"; net debt to EBITDA up to 1x granite, 2.5x brick, 4x timber, above (or EBITDA zero or below) rotted. Interest cover under 3x, negative too, drops a tier, never below rotted; basalt never drops. No drop with "no interest paid" or "cover not stored". Banks and insurers: equity to assets 10% or more granite, 7% brick, 5% timber, below rotted; negative equity rotted. Unsurveyed: a needed input missing, bank assets zero or below, or paired figures in two currencies.
- **Size.** One tower per company, its positions summed. In order: (1) priced: price and quantity above zero, price within S501's age limit; (2) two price currencies among these: every size unknown ("exchange rates come later"); (3) a price not in its statement's currency: that position unpriced (a fund skips this; another company with no statement is unpriced); (4) under half the companies priced ("too few prices") or a zero priced total: every size unknown; (5) else share (D-021) is its value over the total of priced companies, an exact fraction: 0.15 or more great, 0.07 medium, 0.03 small, below tiny. A company with any unpriced position is unpriced: unknown with a reason, never tiny; the note counts them, naming stale.

## Acceptance criteria

### S401-AC1 (US1): one answer

- **Given** a signed-in owner (S901) and the test town
- **When** the world asks for its state
- **Then** one response holds rule versions, as-of (newest fact), mode `real`, places (D-001, open or later with a reason), a note and one tower per company (size, wall, mood, worth range, price)
- Checked by: API.

### S401-AC2 (US2): fixed shape

- **Given** the response
- **When** checked against the published schema
- **Then** it matches; CI fails on stale generated client types
- Checked by: API.

### S401-AC3 (US3): fog, not defaults

- **Given** in turn: no worth range; a stale price; both; no statement; no price
- **When** the state is built
- **Then** Masked, Asleep, Masked, wall unsurveyed, size unknown, each with a reason; no made-up number
- Checked by: unit.

### S401-AC4 (US1): judged by code only

- **Given** the same inputs and rule versions
- **When** the state is built twice
- **Then** bodies and ETags match; a lint bars src/world and src/plain from rule thresholds and amount comparisons (practice yard: S102)
- Checked by: unit, lint.

### S401-AC5 (US1, US4): reads never fetch, within budget

- **Given** the test town (30 towers); an outside call fails the test
- **When** the state is requested
- **Then** it answers; no world-table write (S901's session bookkeeping excluded); 15 queries or fewer; 150 KB gzipped or less (architecture targets)
- Checked by: API, a CI gate.

### S401-AC6 (US1): quick repeat

- **Given** a client holding the state's ETag
- **When** it asks again with it
- **Then** unchanged: 304, no body; a changed fact or rule version: 200 and a new ETag
- Checked by: API.

### S401-AC7 (US3): sourced or honestly unknown

- **Given** any test town or unit input
- **When** it is built
- **Then** every fact has source and as-of (stored date, not request time), or its unknown form with a reason; never zero or a default (rule 2)
- Checked by: unit.

### S401-AC8 (US3): empty town

- **Given** no positions
- **When** the state is built
- **Then** no towers; the note holds a plain line
- Checked by: unit.

### S401-AC9 (US1): closed when signed out

- **Given** no session, with or without an ETag
- **When** the state is requested
- **Then** 401 with no world data, never 304; S901's route walk lists it closed; real mode here, S402 proves the sample half
- Checked by: API.

### S401-AC10 [manual] (US1): server time

- **Given** the test town on the test stack
- **When** at least 100 requests are timed
- **Then** p95 is 300 ms or less, logged in evidence.md; by hand until S601's nightly job; not a PR gate
- Who looks: Faiz at look-and-judge.

### S401-AC11 (US5): wall rule

- **Given** Pip's Lemonade on and just past every edge; 1.004x, 0.996x; cover 2.9x, 2.996x, 3x, negative, not stored, no interest; equity to assets 9.996%, 6.996%; zero net debt; 2.51x; no sector; mixed currencies; bank assets zero; negative equity; each missing input
- **When** the wall rule runs
- **Then** each wall and reason line is as the wall rule says
- Checked by: unit.

### S401-AC12 (US5): size rule

- **Given** shares of 0.15, 0.149, 0.07, 0.03 and 0.029; one of five unpriced, one stale; a two-position company; zero price, quantity or total; three USD prices and one EUR price, USD statement; two of four companies priced; two of five; price and statement currencies differing
- **When** the size rule runs
- **Then** great, medium, medium, small, tiny; one tower for the two positions; EUR case: "exchange rates come later"; two of four sized; two of five "too few prices"; the rest as the size rule says; shares are exact fractions
- Checked by: unit.

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC8 |
| Unknown data | AC3, AC7, AC11, AC12 |
| Error or offline | AC7 (as-of); last world: S301 |
| First and return visit | AC6, AC9 |
| Phone, portrait | payload, AC5 |
| Reduced motion, screen reader | not applicable: data only |

## Constraints

- Judgement in backend code only; reads never fetch; no LLM.
- Tests use made-up data; the test town is S402's companies as stored rows, sample mode off.
- openapi-typescript: dev only, sends nothing, licence checked by the Compliance and Security Officer before the PR.
- Needs S901 (session), S501 (moods, price age) and S601 (CI contract layer, nightly job).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: stored facts; no alert or visit count. Owner's-mind test: pass |
| **Data check** | Stored facts only; nothing sent; no new runtime vendor |
| **Truth check** | Yes: AC3, AC4, AC7, AC11, AC12 |
| **Name check** | No new names |

## Out of scope

- Loading real positions, prices and statements.
- Damped size (moves only 0.01 past an edge): later, before real-price size.
- The Brain and moat (fog, R11), standing (D-012), the vault (D-001).
- Today's watch: the later journal spec.

## Clarifications log

| # | Date | Question | Answer | By | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-06 | Wall and size rules? | "Reuse Aladdin's tested rules as v1" | Faiz | AC11, AC12 |
| 2 | 2026-12-06 | 300 ms? | Proposed target, measured nightly, not a PR gate | Faiz | AC10 |
| 3 | 2026-12-06 | Budgets in sample mode? | Test town | spec-writer | AC5 |
| 4 | 2026-12-06 | Plan-gate findings | As the rules read; "holdings" means companies; the priced total counts priced companies only | main session (Faiz's delegation) | AC1, AC4, AC5, AC9, AC11, AC12 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-03 | First version, split at Clarify; plan-gate revisions | AC1 to AC12 (rest to S402); AC1, 4 to 7, 9, 11, 12 revised | the spec PR |
| 2 | 2026-12-10 | References to retired S501 criteria point at live ones (AC4: practice yard is S102) | none | the S501 spec PR |
