# S001: From the kit to a live "hello" page

Status: Draft

| | |
|---|---|
| Spec issue | #3 |
| Area | process (S0xx) |
| Roadmap sprint | Sprint 0 |
| Written by | Scrum Master agent (seed spec) |

## In plain words

The kit made this repo. A "hello" page now goes live through the full gate: task, PR, green checks, Faiz's merge,
deploy, and a read-only live test. Later features then use a road known to work.

## User stories

- **S001-US1.** As the owner, I want the repo to match the kit, so that every guardrail works.
- **S001-US2.** As the owner, I want nothing on `main` without my merge and green CI, so that I stay in control.
- **S001-US3.** As the owner, I want a page live at the real address, so that I know deploys work.
- **S001-US4.** As the owner, I want the live check to name the running commit, so that "deployed" is proven.

## Acceptance criteria

### S001-AC1 (US1): the repo is what the kit makes

- **Given** `main`, made by the kit's one run (PR #2)
- **When** CI runs
- **Then** every guard hook is present, the hook tests pass, and the coverage script runs to the end
- Checked by: CI job "Specs and hygiene"

### S001-AC2 [manual] (US1): the kit's script stays in the kit

- **Given** the bootstrap script, kept in the kit only
- **When** Faiz closes Sprint 0
- **Then** this folder's evidence names the kit run and its test result
- Who looks: Faiz

### S001-AC3 (US2): "CI passed" is honestly green

- **Given** the hello PR
- **When** CI finishes
- **Then** "CI passed" is green, CI and pre-commit config hold no FILL marker, and no job was switched off (except D-038's nightly visual report)
- Checked by: unit (FILL search) and CI

### S001-AC4 [manual] (US2): `main` is protected

- **Given** protection switched on by Faiz
- **When** anyone pushes straight to `main`
- **Then** GitHub refuses: a PR is required and "include administrators" is on
- Who looks: Faiz. Evidence: `gh api repos/frmingest/Mr-Market/branches/main/protection` output

### S001-AC5 [manual] (US2): "CI passed" is required

- **Given** a PR whose CI is red or running
- **When** the owner looks at the merge button
- **Then** it stays disabled until "CI passed" is green (D-035)
- Who looks: Faiz. Evidence: the same output

### S001-AC6 (US2): the PR template is enforced

- **Given** a PR body missing the template, `Spec:` or `Task:`
- **When** the PR is opened or edited
- **Then** the PR check fails and names the missing part
- Checked by: unit and CI job "PR check (template, spec link)"

### S001-AC7 (US3): the hello PR names spec and task

- **Given** the hello Task issue, opened after the spec PR merged
- **When** its one PR is opened
- **Then** it names `Spec: S001, rev N` and `Task: S001-T1`, and the PR check is green
- Checked by: CI

### S001-AC8 (US3): the page is live

- **Given** the merge commit pushed to `main`; the smoke polls /version, never Railway's status
- **When** /version names it; the smoke opens the page at 390 x 844
- **Then** https, status 200, no login redirect; the visible text is "hello" (any case); it fetches only its files and /version
- Checked by: e2e smoke

### S001-AC9 (US4): the live app names its commit

- **Given** the live address
- **When** the smoke test sends GET /version, with no login or cookie
- **Then** it gets 200 and `{"commit":"<7 chars>"}` equal to the merge commit's first 7 sha characters
- The value comes from the build, never typed; without one, `"unknown"`
- Checked by: e2e smoke

### S001-AC10 (US3): the smoke test cannot write

- **Given** the smoke test project
- **When** it runs live
- **Then** it sends only GET requests; a contract test fails otherwise
- Checked by: unit

### S001-AC11 [manual] (US3): Faiz sees it

- **Given** the verified live page
- **When** Faiz opens it on his phone
- **Then** he sees "hello" and judges the load time
- Who looks: Faiz

### S001-AC12 [manual] (US4): status words follow checks

- **Given** the hello task merged
- **When** the main session writes status on the Spec issue
- **Then** "merged" until a deploy passes AC8 and AC9, then "deployed"; "verified live" once every criterion is tested or evidenced
- Who looks: `truth-checker` in `/verify`; result: an evidence line

### S001-AC13 (US3): the PR names the current rev

- **Given** the hello PR
- **When** reviewed
- **Then** its `rev N` equals the newest Revisions row on `main`
- Checked by: `spec-checker`

### S001-AC14 (US3): the task box is ticked in the same PR

- **Given** the hello PR
- **When** reviewed
- **Then** it ticks the hello task's box
- Checked by: `spec-checker`

### S001-AC15 (US3): a red smoke names its cause

- **Given** the merge commit pushed to `main`
- **When** 5 minutes after the push the address is silent, /version lacks that commit (deploy failed or not finished), "hello" is missing, or another page check (AC8, AC16) failed
- **Then** the smoke is red, names that one cause, and only reports
- Checked by: unit and e2e smoke

### S001-AC16 (US3): a screen reader can name the page

- **Given** the live page
- **When** the smoke test reads it
- **Then** its title is "Mr Market" and its language "en"
- Checked by: e2e smoke

### S001-AC17 (US2): no secret in the repo

- **Given** the hello PR and full history
- **When** CI runs
- **Then** the gitleaks job and the bundle secret check are green
- Checked by: CI

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | not applicable: one word |
| Unknown data | AC9, AC15 |
| Stale | AC15 |
| Error or offline | AC15, AC12 |
| First run | AC12 |
| First and return visit | not applicable: no state |
| Phone, portrait | AC8, AC11 |
| Reduced motion | not applicable: no motion |
| Screen reader | AC16 |

## Constraints

- Constitution rules 9 to 12. Railway deploys `main` from GitHub (D-044).
- Minimum: one frontend service, version fixed at build. Includes skeleton and Railway config.
- Until S901, the page and /version are public and show only "hello" and the commit: section 5 is deferred, not broken. S901 keeps /version open.
- Keys live only in Railway or repo settings. D-044's Railway checks run beside S001 (row 13).
- S003 owns the merge gate; S001 keeps evidence. The page goes when S301 and S401 land.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. A static word moves nobody to trade |
| **Data check** | Nothing shown or stored. No vendor beyond GitHub and Railway |
| **Truth check** | No numbers. The commit comes from the build; missing stays "unknown" |
| **Name check** | None |

## Out of scope

- Login (S901), API and database (S401), 3D (S301), test harness (S601).
- The kit's bootstrap script; the gate rules (S003); the board (S002).
- Any real holding, price or LLM call.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-03 | Host? | Railway | D-044 | AC8 |
| 2 | 2026-12-03 | Commit where? | /version | US4 | AC9 |
| 3 | 2026-12-03 | Merge commit? | `main` after merge | rule 12 | AC9 |
| 4 | 2026-12-03 | Kit ran as PR #2? | Yes; evidence: its test result | Faiz, chat | AC1, AC2 |
| 5 | 2026-12-03 | Green CI? | No FILL | D-035 | AC3 |
| 6 | 2026-12-03 | Failed deploy? | Named red | rule 10 | AC15 |
| 7 | 2026-12-03 | Red blocks? | Only reports | Faiz, chat | AC15 |
| 8 | 2026-12-03 | AC7 mixed | Split | rule 11 | AC13, AC14 |
| 9 | 2026-12-03 | Protection owner? | S003 | roadmap | AC4, AC5 |
| 10 | 2026-12-03 | Page untestable | Fixed | rule 9 | AC8 |
| 11 | 2026-12-03 | States | Added | skill | AC16 |
| 12 | 2026-12-03 | Secrets? | Added | rule 9 | AC17 |
| 13 | 2026-12-03 | D-044 checks before AC8? | No, beside S001 | Faiz, chat | Constraints |
| 14 | 2026-12-03 | Spec status line? | Decision issue #4 | Faiz, chat | none |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | | First version | | #N |
