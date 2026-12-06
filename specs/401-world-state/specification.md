# S401: One world state, and the sample town

Status: Draft

| | |
|---|---|
| Spec issue | #N (opened by the main session after this spec merges) |
| Area | architecture |
| Roadmap sprint | Sprint 1 (after the walking skeleton) |
| Written by | System Architect agent (seed spec, R3b) |

## In plain words

The world asks the server one question and gets one answer: every tower, its walls, its land and Mr Market's mood, already judged by tested code. Before real data exists, the answer comes from a sample town of made-up companies. The 3D team can build the whole world on it. Real data later uses the same answer.

## Words used here

- **Sample mode.** The server answers every world request from the sample town, never from the owner's stored facts. One server setting turns it on; it is off by default in production. "Demo mode" in older documents means the same thing. This spec says only "sample mode".
- **Sample town.** One fixed set of made-up companies and made-up numbers in coins, with Pip's Lemonade among them.
- **As-of.** The date of a stored fact. Never the time of the request.

## User stories

- **S401-US1.** As the owner, I want the world to load from one request, so that it opens fast and never shows half a picture.
- **S401-US2.** As the owner, I want a sample town with made-up companies, so that I can try the game before my own holdings are in.
- **S401-US3.** As a 3D developer, I want one fixed shape of answer, so that I can draw it without guessing.
- **S401-US4.** As the owner, I want unknown facts shown as fog with a reason, so that nothing invented looks real.
- **S401-US5.** As a reviewer, I want proof that the page never calls the outside world, so that opening the game cannot spend quota or change data.

## Answer shape

Top-level keys:

| Key | Plain meaning | Source |
|---|---|---|
| rule versions | The version of each rule that judged this answer | The one rules package |
| as-of | The newest as-of among the facts used. In sample mode, the date written in the sample town | Stored facts |
| mode | `sample` or `real` | The sample mode setting |
| places | Each v1 place (D-001: practice yard, courtyard, holding lands, Book) with "open", or "later" and a reason | The places rule |
| towers | One entry per holding; empty when there is none | Stored positions, or the sample town |
| note | A plain line for the whole town (for example the empty town), or null | The world's words file |

Each tower: id, name, size, wall state, mood, worth range, price. Every fact field (size, wall state, mood, worth range, price) carries its own source and as-of, or is null with a plain reason.

- **Size**: the size class from the holding's share of the town by value (D-021). Unknown when price or quantity is missing.
- **Wall state**: the wall rule's label for the company's debt against its earnings, from filed statements. Unknown when the statement is missing.
- **Mood**: one of S501's six: Gloomy, Glum, Cheery, Giddy, or the unknown forms Masked and Asleep, each with its reason.
- **Worth range**: low, middle and high, with currency (D-006, S501).
- **Price**: amount, currency and date of the stored price.
- **Land** is not a separate fact. The ground round a tower takes the tower's size class.

## Acceptance criteria

### S401-AC1 (US1): one answer

- **Given** a signed-in owner (S901) and sample mode on
- **When** the world asks for the world state
- **Then** one response holds every top-level key in "Answer shape", with mode `sample`
- Test level: API.

### S401-AC2 (US3): fixed shape

- **Given** the world state response
- **When** it is checked against the published schema
- **Then** it matches, and the client types generated from that schema are current (CI fails on a stale file)
- Test level: contract.

### S401-AC3 (US2): sample town is made up

- **Given** the sample town
- **When** the fixture check runs
- **Then** every company name and ticker is on the made-up name list, no string has the shape of an exchange ticker, and every amount is in coins with no currency code or symbol (ET-12, ET-13)
- Test level: unit.

### S401-AC4 (US2): one sample town everywhere

- **Given** the world built by the server in sample mode, and the world file the mocked frontend API serves
- **When** the fixture check compares them
- **Then** they are equal field for field, as-of included, and any difference fails CI
- Test level: unit, and a CI step.

### S401-AC5 (US2): the real path stays shut

- **Given** sample mode on
- **When** the world state is built
- **Then** no query reads or writes the owner's stored holdings, prices or statements, and the database-access watcher proves it
- Test level: integration.

### S401-AC6 (US4): fog, not defaults

- **Given** a tower input with, in turn: no worth range; a price older than S501's age limit; both of those; a missing statement; a missing price
- **When** the world state is built
- **Then** each missing field is null with a plain reason. Mood follows S501: Masked with no range, Asleep with an old price, Masked when both. Wall state is null with a missing statement; size is null with a missing price. No number is made up
- Test level: unit, one case each.

### S401-AC7 (US1): judged by code only

- **Given** the same inputs and rule versions
- **When** the world state is built twice
- **Then** both bodies and their ETags are identical. A lint over the browser's world folder bans importing rule thresholds or any helper that compares an amount or ratio; the shared format module stays allowed. The backend rules and economy code the builder calls are not affected
- Test level: unit, plus the lint.

### S401-AC8 (US5): reads never fetch

- **Given** the world state route
- **When** it runs with the market data provider (prices and FX), the filings provider and the rates provider each replaced by one that fails the test if called
- **Then** it answers, calls no provider, and the database-access watcher sees no row inserted, changed or deleted
- Test level: integration.

### S401-AC9 (US1): query and size budgets

- **Given** the sample town (30 towers)
- **When** the world state is requested
- **Then** it uses 15 database queries or fewer, and the body is 150 KB gzipped or less
- Test level: integration, a CI gate.

### S401-AC10 (US1): quick repeat

- **Given** a signed-in client that holds a world state with its ETag (a hash of the body)
- **When** it asks again with that ETag
- **Then** the answer is 304 with no body if the body is unchanged; a changed fact or rule version gives 200 with a new ETag; a signed-out request gets 401, never 304
- Test level: API.

### S401-AC11 (US2): writes refused in sample mode

- **Given** sample mode on
- **When** any write route is called
- **Then** it is refused (403) with a plain message, and nothing is stored
- Test level: API.

### S401-AC12 [manual] (US2): the sample town reads as a town

- **Given** the sample town drawn in the world (S301)
- **When** the owner walks it
- **Then** it has towers of different sizes, walls in different states and at least one fogged tower, and the made-up names read as made up
- Who looks: Faiz at look-and-judge.

### S401-AC13 (US4): every fact is sourced or honestly unknown

- **Given** any world state, sample or test input
- **When** it is built
- **Then** every fact field has a source and an as-of date, or is null with a reason; never zero or a default (constitution rule 2, ET-3, ET-4)
- Test level: unit, walking every field.

### S401-AC14 (US2, US4): the sample town covers every case

- **Given** the sample town
- **When** the fixture check counts it
- **Then** it has exactly 30 towers, including Pip's Lemonade, each of the four moods, every wall state and size class, and at least one tower for each case in S401-AC6
- Test level: unit.

### S401-AC15 (US4): the empty town

- **Given** world inputs with no positions
- **When** the world state is built
- **Then** towers is an empty list, and the note holds a plain line from the world's words file; no tower is invented
- Test level: unit.

### S401-AC16 (US1): closed when signed out

- **Given** no session
- **When** the world state is requested
- **Then** the answer is 401 with no world data, and the route is closed in S901's route walk (S901-AC3)
- Test level: API.

### S401-AC17 [manual] (US1): server time

- **Given** the sample town on the test stack
- **When** server time is measured over at least 100 requests
- **Then** p95 is 300 ms or less, written as one line in this spec's evidence file
- Who looks: Faiz at look-and-judge, reading the nightly measurement. Proposed target (Questions, 2).

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (nothing to show yet) | S401-AC15 |
| Unknown data | S401-AC6, AC13 |
| Error or offline | S401 guarantees an as-of on every fact (AC13). Showing the last world with its age is S301's. Signed out: AC16 |
| First visit and return visit | S401-AC10 |
| Phone, portrait | not applicable: data only; payload budget in S401-AC9 |
| Reduced motion | not applicable: data only |
| Screen reader | not applicable here; the same world state feeds the Plain page (S301-AC10) |

## Constraints

- Constitution: arithmetic and judgement in backend code only; every fact carries source and as-of; reads never fetch; no LLM in v1.
- Thresholds come from the one rules package and its generated contract (S501). This spec does not restate them.
- Made-up data only (D-009, D-031, ET-13). The made-up name list does not exist yet; the plan adds it to the compliance folder, owned by the Compliance and Security Officer.
- Budgets (15 queries, 150 KB, 300 ms) come from the architecture document's world state section. No standard sets them, so they are proposed targets.

## Dependencies

- **S901**: the session check is used, not rebuilt.
- **S501**: the mood function and its age limit for a price (5 days, S501-AC4).
- **S601**: runs the CI contract layer. S401 delivers the sample town and the comparison in AC4.
- **S301**: draws the answer, and shows the last world with its age when a request fails.
- Wall and size rules: no spec sets them yet (Questions, 3).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** Does this make the owner more likely to trade, check more often, or act on a price move? | No. It shows facts already stored. No alert, no count of visits. |
| **Data check.** What real data does it show, store or send? | Sample mode: none. Real mode: stored facts only, nothing sent out. One new server setting (sample mode). No new vendor or library. |
| **Truth check.** Does every number shown come from tested code? Does unknown stay unknown? | Yes, S401-AC6, AC7 and AC13. |
| **Name check.** Any new name, brand-like word or art? | Made-up company names only, checked in S401-AC3. |

## Out of scope

- Real positions, prices and statements (later specs).
- Tower detail, siege what-if, practice outcomes and records routes.
- Saved daily frames and history.
- The Brain and any moat judgement (fog in v1, R11).
- Drawing the world (S301).
- A standing level (scrapped, D-012), the vault (later, D-001) and today's watch (needs journal and tripwires; Questions, 4).
- An in-app switch for sample mode.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-06 | Is the sample town a per-session toggle or a server setting? | Question for Faiz. Recommended: one server setting, off by default in production, reported as `mode`; no in-app toggle | open | AC1, AC4, AC5, AC11 |
| 2 | 2026-12-06 | What does each key mean, and where does it come from? | "Answer shape". Standing scrapped (D-012), vault later (D-001, places catalogue), land drawn from size. Today's watch: Question for Faiz | spec-writer, from sources | AC1, AC13 added |
| 3 | 2026-12-06 | Which made-up list, who owns it, how is "made up" tested? | A list in the compliance folder, owned by the Compliance and Security Officer; ticker shape and coins tests (ET-12, ET-13, D-009, D-031). Fixed at 30 towers | spec-writer, from sources | AC3, AC14 added |
| 4 | 2026-12-06 | What is a wall, and its unknown form? Which mood wins? | Wall state is null with a reason. Mood follows S501-AC3 to AC5; Masked wins. S501 sets the price age limit at 5 days | spec-writer, from S501 | AC6 |
| 5 | 2026-12-06 | What does an empty town look like? | Empty tower list and a plain note. The vault is out of v1 | spec-writer | AC15 added |
| 6 | 2026-12-06 | What are as-of and the ETag? | As-of is a stored fact's date; ETag is a hash of the body; signed out is 401 | spec-writer | AC4, AC7, AC10 |
| 7 | 2026-12-06 | Who shows the last world when offline? | S301. S401 only guarantees as-of. Signed out is 401 | spec-writer, from S901 | AC16 added, States |
| 8 | 2026-12-06 | Which standard sets the budgets? | None; the architecture document proposes them. Queries and size gate CI; time is a measured line. 300 ms: Question for Faiz | spec-writer | AC8, AC9, AC17 added |
| 9 | 2026-12-06 | What is demo mode, what does AC4 compare, what does the lint ban? | Demo mode is sample mode. AC4 compares the server's world with the mocked frontend file. Lint as in AC7; placement in the plan | spec-writer | AC4, AC7 |

## Questions for you

1. **How is sample mode switched?** Recommended: one server setting, off by default in production, shown as `mode`, no in-app toggle. The architecture document says "toggled in the session"; it would change to match.
2. **Is 300 ms p95 the right server-time target?** Recommended: yes, as a proposed target measured nightly, not a pull-request gate.
3. **Who owns the wall and size rules?** No spec sets their thresholds. Recommended: an economy spec, merged before S401's plan.
4. **Does today's watch belong in S401?** Recommended: no. The spec that adds journal and tripwires adds it.
5. **S901 calls the walking skeleton S400, and S601 calls it S401. It is S001.** Recommended: fix both in their own clarify passes.

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-03 | First version (AC13 to AC17 added at Clarify, 2026-12-06) | | #N |
