# S601: Prove the test harness, wake its sleeping layers, hold the clock

| | |
|---|---|
| Spec issue | #31 |
| Area | quality |
| Roadmap sprint | Sprint 1 |
| Written by | spec-writer agent, from the QA lead's seed |

## In plain words

Most test machinery exists, unproven. Each part gets a test with an ID. Three sleeping layers wake: sample-town comparison, signed-in demo stack, real nightly run. The pull-request check stays near ten minutes.

## User stories

- **S601-US1.** As the owner, I want each criterion proven by a test or a written check.
- **S601-US2.** As the owner, I want a pull-request check fast enough that review never waits.
- **S601-US3.** As the owner, I want "CI passed" green only when every gate passed.
- **S601-US4.** As the owner, I want sleeping layers woken once their owners deliver.
- **S601-US5.** As the owner, I want long checks run nightly, and to hear when they fail.

## Acceptance criteria

### S601-AC1 (US1): gaps and wrong IDs fail

- **Given** in turn: ticked task listing an untested criterion; test naming an undefined ID; ID defined twice; ID in another spec's folder; test naming a retired ID
- **When** the coverage check runs
- **Then** it fails naming the task or file and the ID; retired criteria need no test
- Test level: unit; retired cases new

### S601-AC2 (US1): a "done" spec has no gaps

- **Given** a made-up spec flagged "done" (D-061) with one person-checked criterion
- **When** the check runs without its evidence line, then with it
- **Then** fail, then pass; an untested criterion fails; a "done" number with no spec fails
- Test level: unit; no-spec case new

### S601-AC3 (US1): a coverage row per spec

- **Given** a made-up specs folder with two specs
- **When** the coverage summary is written
- **Then** two rows with tested, evidenced and missing counts; without "done" a gap is listed, not failed; an empty folder passes
- Test level: unit; rows, empty folder new

### S601-AC4 [manual] (US2): the pull-request run is fast

- **Given** the first five task pull requests after S601's tasks merge
- **When** each runs from push to "CI passed", timed by its run page
- **Then** the median is under 10 minutes, every run under 12; times and links are its evidence; a miss splits shards, never raises a cap
- Who looks: Faiz, at look-and-judge

### S601-AC5 (US2, US5): time limits hold

- **Given** the CI and browser-test settings, then a 91-second timeout without `@slow`
- **When** a test reads the settings, then that test runs
- **Then** shard steps stop by 8 minutes, under the job's limit, and still upload reports; journeys stop at 90 seconds; any longer untagged timeout fails, naming the tag; nothing waits 8 minutes
- Test level: unit; e2e for the tag

### S601-AC6 (US3): "CI passed" is honest

- **Given** in turn: all gates green; one failed; one cancelled; one skipped on a pull request; the pull-request-only gate skipped on `main`; a new pre-merge job it does not wait for
- **When** "CI passed" decides
- **Then** pass, fail, fail, fail, pass, fail. Gates: every pre-merge job but nightly and report
- Test level: unit

### S601-AC7 (US3): the run page shows the numbers

- **Given** a made-up browser report from this run, then one from another run
- **When** the report job writes the summary
- **Then** draw calls per place against budget, cold-load taps per task against limit, the eight slowest tests; an empty section, or another run's report, shows "not measured", never 0
- Test level: unit

### S601-AC8 (US3): the browser fixtures bite

- **Given** in turn: 3 cold-load taps against a limit of 2; an uncaught page error; an unlisted console error; a demo-stack server error
- **When** an otherwise passing self-test ends in an inner run
- **Then** the inner run fails naming the cause, with each tap listed; the outer run checks exit code and attached list, and stays green
- Test level: e2e, desktop and 390 x 844 touch

### S601-AC9 (US3): the guards bite

- **Given** in turn: banned shown word; unlicensed asset; unregistered new package; changed frozen file; committed throw-away file; test hook in a production build
- **When** CI runs
- **Then** the matching check fails naming the file, word or package
- Test level: unit per guard

### S601-AC10 (US4): the sample-town comparison gates

- **Given** S402's comparison is merged
- **When** a test reads the backend job's settings
- **Then** the "skipped" guard is gone, so a missing comparison fails; S402's own criterion proves a difference fails
- Test level: unit

### S601-AC11 (US4): browser tests run signed in

- **Given** S401's API, S901-AC1's login and S901-AC7's test passphrase (sample mode only, no login skip)
- **When** a browser shard starts
- **Then** it signs in through the real login; every pre-merge test starts signed in; no "not started" warning; a failed sign-in is one named setup failure before any browser test
- Test level: e2e

### S601-AC12 (US5): no slow journey fails the night

- **Given** no `@slow` test, in an inner nightly run
- **When** its slow step starts
- **Then** it fails naming the missing slow journeys; the outer test checks exit code and message, staying green
- Test level: e2e, nightly

### S601-AC13 (US5): the nightly run times the world

- **Given** the sample town (S402) on a new real-server nightly leg (database, server, sample mode)
- **When** a nightly test sends 100 or more world-state requests
- **Then** the summary shows p95 in milliseconds against 300, report-only; under 100 shows "not measured"
- Test level: e2e, nightly; feeds S401's server-time check

### S601-AC14 (US5): the first slow journey

- **Given** the demo stack
- **When** the nightly run starts
- **Then** S601's `@slow` journey runs in one go: sign in, open the world answer, sign out; its report uploads
- Test level: e2e, nightly

### S601-AC15 (US5): a red night reaches the board

- **Given** a failed nightly run with no open issue, then another
- **When** each ends
- **Then** one GitHub issue is opened, then updated with the run link; no alert beyond GitHub's own
- Test level: unit

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC3, AC7, AC12 |
| Unknown data | AC2, AC7, AC13 |
| Error or offline | AC5, AC8, AC11, AC15 |
| Visits, reduced motion, screen reader | none: no player screen |
| Phone, portrait | AC8 |

## Constraints

- Rules 2, 9, 11 and 12; the test strategy sets layers and the 8-minute, 12-minute and 90-second limits.
- An existing test proving a case is renamed with its criterion ID, not rewritten. The "CI passed" decision, run summary and test-hook check move into tested code.
- Handoffs: S402 sample town and comparison; S901-AC1 login and S901-AC7 passphrase (API tests make sessions in test code); S401 API and 300 ms target; S301 draw-call budgets. Demo-stack sign-in setup is S601's (AC11).
- AC10, AC11, AC13 start only once S402, S901, S401 merge.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: nothing reaches the player; owner's-mind test passes |
| **Data check** | No real data; no new vendor or library |
| **Truth check** | Yes: numbers from this run's report, else "not measured" |
| **Name check** | None |

## Out of scope

- CI spec and PR-body checks (S701, S001); branch protection and after-deploy smoke (S001); visual baselines as a gate (D-038).
- The newcomer playtest (Clarification 2).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-06 | Ten minutes: median or every run? | Median of five under 10; each under 12 | open: Faiz confirms at spec PR | AC4 |
| 2 | 2026-12-06 | Newcomer playtester (Aladdin #492)? | Open; not in S601 | open: Faiz | Out of scope |
| 3 | 2026-12-06 | Seed read a status line | The "done" flag | D-061 | AC2 |
| 4 | 2026-12-06 | Seed protection, calibration, guards? | S001, S301, six guards | S001, roadmap, test strategy | AC9 |
| 5 | 2026-12-06 | Demo stack sign-in? | S901-AC1 and S901-AC7; setup is S601's | open: Faiz confirms at spec PR | AC11, Constraints |
| 6 | 2026-12-06 | Checker rounds 1-2 | Working answers, in the criteria | open: Faiz confirms at spec PR | AC1 to AC15 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-06 | First version | AC1 to AC15 added | the spec PR |
