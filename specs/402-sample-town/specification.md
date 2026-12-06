# S402: The sample town

Status: Draft

| | |
|---|---|
| Spec issue | #15 |
| Area | architecture |
| Roadmap sprint | Sprint 1 |
| Written by | spec-writer, split from S401 at Clarify |

## In plain words

Before real data exists, the world can run on a sample town of 30 made-up companies, Pip's Lemonade among them. One server setting turns it on; it is off by default in production. The 3D team can build every look on it, and the owner's stored facts are never touched while it is on.

## Words used here

- **Sample mode.** The server answers every world request from the sample town, never from the owner's stored facts. One server setting turns it on, off by default in production, shown as `mode` in S401's answer. No in-app switch. "Demo mode" in older documents means the same.
- **Sample town.** One fixed set of 30 made-up companies with made-up inputs (quantities, prices, statement lines, worth ranges) in coins, and one written as-of date. The server judges them with S401's rules, as it would real data.
- **Made-up name list.** The allowed made-up company names and tickers, kept in the compliance folder and owned by the Compliance and Security Officer. It does not exist yet; the plan adds it.

## User stories

- **S402-US1.** As the owner, I want a sample town, so that I can try the game before my holdings are in.
- **S402-US2.** As a 3D developer, I want one fixed town covering every case, so that I can build every look without real data.
- **S402-US3.** As the owner, I want sample mode never to touch my stored facts, so that trying the game cannot change or leak them.

## Acceptance criteria

### S402-AC1 (US1): the sample answer

- **Given** a signed-in owner and sample mode on
- **When** the world asks for its state
- **Then** the answer has S401's shape (S401-AC2), mode `sample`, and the as-of written in the sample town
- Checked by: API.

### S402-AC2 (US1): off by default

- **Given** a server started with no sample mode setting
- **When** the world state is requested
- **Then** mode is `real` and no sample tower is served; no route or screen turns sample mode on
- Checked by: API.

### S402-AC3 (US1): the sample town is made up

- **Given** the sample town
- **When** the fixture check runs
- **Then** every company name and ticker is on the made-up name list, no string has the shape of an exchange ticker, and every amount is in coins with no currency code or symbol (ET-12, ET-13)
- Checked by: unit.

### S402-AC4 (US2): every case is in the town

- **Given** the sample town, judged by S401's rules
- **When** the fixture check counts it
- **Then** it has exactly 30 towers, including Pip's Lemonade, and at least one of each: S501's six moods (Gloomy, Glum, Cheery, Giddy, Masked, Asleep); every wall state (basalt, granite, brick, timber, rotted, unsurveyed, not applicable); a bank; a wall dropped a tier by weak interest cover; every size class (great, medium, small, tiny, unknown); and each fog case in S401-AC3
- Checked by: unit.

### S402-AC5 (US2): one sample town everywhere

- **Given** the world the server builds in sample mode, and the world file the mocked frontend serves
- **When** the fixture check compares them
- **Then** they are equal field for field, as-of included; any difference fails CI
- Checked by: unit, a CI step.

### S402-AC6 (US3): the real path stays shut

- **Given** sample mode on
- **When** the world state is built
- **Then** the database-access watcher sees no query that reads or writes the owner's stored holdings, prices or statements
- Checked by: API (integration).

### S402-AC7 (US3): writes refused

- **Given** sample mode on
- **When** any write route is called
- **Then** it is refused (403) with a plain message, and nothing is stored
- Checked by: API.

### S402-AC8 [manual] (US1): it reads as a town

- **Given** the sample town drawn in the world (S301)
- **When** Faiz walks it
- **Then** he sees towers of different sizes, walls in different states and at least one fogged tower, and the names read as made up
- Who looks: Faiz at look-and-judge.

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | not applicable: the sample town is never empty (AC4); the empty real town is S401-AC8 |
| Unknown data | AC4 (every fog case) |
| Error or offline, signed out | S401-AC7 and S401-AC9, in both modes |
| First and return visit | S401-AC6 |
| Phone, portrait; reduced motion; screen reader | not applicable: data only |

## Constraints

- Made-up data only (constitution rule 9; D-009, D-031, ET-12, ET-13).
- Sample mode changes where facts come from, never how they are judged: S401's rules, same code.
- One written price per tower: the sample town has no price swings.

## Dependencies

- **S401**: the answer shape and the wall, size and fog rules. S401's real-mode tests load this town's companies as stored rows (its "test town").
- **S501**: the six moods. **S901**: the session. **S301**: draws the town.
- **S601**: runs the CI contract layer; S402 delivers the comparison in AC5.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** Does this make the owner more likely to trade, check more often, or act on a price move? | No. Made-up companies, prices that never move, no alert. |
| **Data check.** What real data does it show, store or send? | None. One new server setting. No new vendor or library. |
| **Truth check.** Does every number come from tested code? Does unknown stay unknown? | Yes: the same rules as real data (S401), and every fog case is present (AC4). |
| **Name check.** Any new name, brand-like word or art? | Made-up company names only, checked in AC3 and against real brands before art. |

## Out of scope

- An in-app switch for sample mode.
- Price swings, history or more than one sample town.
- Real positions, prices and statements (S401 and later specs).
- Drawing the world (S301).

## Clarifications log

| # | Date | Question | Answer | By | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-06 | How is sample mode switched? | Faiz accepted the recommendation: one server setting, off in production, shown as `mode`, no in-app toggle. The architecture document's "toggled in the session" is corrected by the plan | Faiz | AC1, AC2 |
| 2 | 2026-12-06 | Split from S401? | Faiz agreed: the sample town is its own spec | Faiz | all; old S401-AC3, 4, 5, 11, 12, 14 are AC3, AC5, AC6, AC7, AC8, AC4 |
| 3 | 2026-12-06 | Which made-up list, and who owns it? | A list in the compliance folder, owned by the Compliance and Security Officer (D-009, D-031) | spec-writer | AC3 |

## Questions for you

None open.

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-06 | First version, split from S401 at Clarify; criteria renumbered (never approved) | AC1 to AC8 | #N |
