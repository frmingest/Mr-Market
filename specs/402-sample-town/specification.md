# S402: The sample town

| | |
|---|---|
| Spec issue | #15 |
| Area | architecture |
| Roadmap sprint | Sprint 1 |
| Written by | spec-writer, split from S401 |

## In plain words

The world can run on a sample town of 30 made-up companies, Pip's Lemonade among them. One server setting, off by default, turns it on. The 3D team builds every look on it; the owner's facts are never touched.

## Words used here

- **Sample mode.** World requests are answered from the sample town, never the owner's stored facts. One server setting, off by default, shown as `mode` in S401's answer.
- **Sample town.** 30 made-up companies with made-up quantities, prices, statement lines and worth ranges, one written as-of and the reasons for S401's places marked later: inputs only. Every amount is in `COIN`, a made-up code that is not an ISO 4217 code.
- **Made-up name list.** Allowed made-up names and tickers in the compliance folder, owned by the Compliance and Security Officer: at least 30 plus Pip's Lemonade; tickers 2 to 6 capitals, no dot.
- **Statement watcher.** A test hook that fails if any database statement touches a world-facts table (holdings, prices, statements, notes). Session tables are allowed.

## User stories

- **S402-US1.** As the owner, I want a sample town, so that I can try the game before my holdings are in.
- **S402-US2.** As a 3D developer, I want one fixed town covering every case, so that I can build every look without real data.
- **S402-US3.** As the owner, I want sample mode never to touch my stored facts, so that trying the game cannot change or leak them.

## Acceptance criteria

### S402-AC1 (US1): the sample answer

- **Given** a signed-in owner and sample mode on
- **When** the world asks for its state
- **Then** the answer has S401's shape (S401-AC2), mode `sample`, and the town's written as-of and later reasons, S401's places and computed note
- Checked by: API.

### S402-AC2 (US1): off by default

- **Given** a server started with no sample mode setting, in any mode
- **When** the world state is requested
- **Then** mode is `real` and no sample tower is served; no route or screen turns sample mode on. Production with sample mode set never starts (S901-AC4)
- Checked by: API.

### S402-AC3 (US1): the sample town is made up

- **Given** the sample town
- **When** the fixture check runs
- **Then** every name and ticker is on the made-up name list; no string has ET-13's exchange-ticker shape; every amount carries `COIN` and no amount string holds NOK, USD, EUR, kr, $ or € (ET-12); the written as-of equals the newest fact's date (S401-AC1)
- Checked by: unit.

### S402-AC4 (US2): every case is in the town

- **Given** the sample town, judged by S401's rules
- **When** the fixture check counts it
- **Then** exactly 30 towers, Pip's Lemonade among them, at least 15 priced, and at least one of each: S501's six moods; every wall state (basalt, granite, brick, timber, rotted, unsurveyed, not applicable); a bank; a wall dropped a tier by weak interest cover; every size class (great, medium, small, tiny, unknown); each fog case in S401-AC3; an S401 place "later" with a reason. Stale counts from the written as-of (S501-AC19, 5 days), not the request clock
- Checked by: unit.

### S402-AC5 (US2): one sample town everywhere

- **Given** the server's sample builder (the source) and the mocked frontend's world file, generated from it
- **When** the fixture check parses both and compares key by key, as-of included
- **Then** they are equal; with one field changed in the frontend file, the check fails
- Checked by: unit, a CI step S601 turns on.

### S402-AC6 (US3): the real path stays shut

- **Given** sample mode on and the statement watcher running
- **When** the world state is built
- **Then** no statement touches a world-facts table
- Checked by: API (integration).

### S402-AC7 (US3): owner-fact writes refused

- **Given** sample mode on, and each route in S901's route walk that writes holdings, prices, statements or notes; deleting counts as writing
- **When** it is called signed out, then signed in
- **Then** signed out gets 401 before any 403; signed in gets 403 with a plain message; no owner-fact row is added, changed or deleted. Only login and logout are exempt (S901's list)
- Checked by: API.

### S402-AC8 [manual] (US1): it reads as a town

- **Given** the sample town drawn in the world (S301)
- **When** Faiz walks it
- **Then** he sees towers of different sizes, walls in different states, at least one fogged tower, and names that read made up
- Who looks: Faiz at look-and-judge.

### S402-AC9 (US3): signed out sees no sample town

- **Given** sample mode on
- **When** the world is requested with no session, an ended session or a made-up cookie, each with and without an ETag
- **Then** 401, no town data, never 304
- Checked by: API.

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | never empty (AC4); empty real town is S401-AC8 |
| Unknown, stale | AC4 |
| Error, offline; signed out | S401-AC7; AC9 |
| First and return visit | S401-AC6, both modes |
| Phone, reduced motion, screen reader | not applicable: data only |

## Constraints

- Made-up data only (constitution rule 9; D-009, D-031, ET-12, ET-13).
- Sample mode changes where facts come from, never how they are judged.

## Dependencies

- **S401**: answer shape, rules, ETag check; its real-mode tests load this town as rows.
- **S501**: moods, price-age limit (S501-AC19). **S901**: session, route walk, start guard (AC4).
- **S301** needs a revision: a criterion, needed before AC8, draws S401's towers and shows Practice when mode is `sample` (ET-12). S501-AC20 accepts `COIN`, so moods, not Masked.
- **S601**: runs the CI contract layer; S402 delivers AC5's comparison.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** Does this make the owner more likely to trade, check more often, or act on a price move? | No. Made-up companies, prices that never move, no alert. |
| **Data check.** What real data does it show, store or send? | None. One new server setting; no new vendor. |
| **Truth check.** Does every number come from tested code? Does unknown stay unknown? | Yes: S401's rules; every fog case present (AC4). |
| **Name check.** Any new name, brand-like word or art? | Made-up names only (AC3), checked against real brands before any art. |

## Out of scope

- An in-app or live demo switch.
- Price swings, history or a second sample town.
- Real holdings data (S401 onward).

## Clarifications log

Rows 4 to 8: Faiz said "you decide"; the main session decided.

| # | Date | Question | Answer | By | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-06 | How is sample mode switched? | Faiz accepted the recommendation: one server setting, off in production, shown as `mode`, no in-app toggle | Faiz | AC1, AC2 |
| 2 | 2026-12-06 | Split from S401? | Faiz agreed: its own spec | Faiz | all; old S401-AC3, 4, 5, 11, 12, 14 are AC3, AC5, AC6, AC7, AC8, AC4 |
| 3 | 2026-12-06 | Which made-up list; who owns it? | A list in the compliance folder, owned by the Compliance and Security Officer (D-009, D-031) | spec-writer | AC3 |
| 4 | 2026-12-08 | Refused writes; signed out? | Owner-fact writes and deletes from S901's route walk, session routes exempt, 401 before 403; signed out gets 401, never 304 | main session | AC7, AC9 added |
| 5 | 2026-12-08 | Price age; currency? | Stale is measured from the written as-of by S501's price-age limit (S501-AC19, 5 days); made-up `COIN`, mixed currency stays in S401 | main session | AC3, AC4 |
| 6 | 2026-12-08 | Smaller choices? | 30 names plus Pip's Lemonade; server builder is the source; watcher is a statement hook; S301 shows Practice, S901-AC4 guards; at least half priced | main session | AC1 to AC6 |
| 7 | 2026-12-08 | Plan gate | Town holds inputs only; only login, logout exempt; COIN not ISO 4217; S301, S501 revisions | main session | AC1, AC3, AC7, AC8 |
| 8 | 2026-12-08 | Places: from S401 or the town? | S401's list (D-001's four); the town holds only later reasons, at least one | main session | AC1, AC4 |

## Questions for you

None open.

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-06 | First version, split from S401; Clarify answers applied | AC1 to AC9 | the spec PR |
| 2 | 2026-12-10 | References to retired S501 criteria point at live ones: price age S501-AC19, `COIN` S501-AC20 | none | the S501 spec PR |
