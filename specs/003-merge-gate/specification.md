# S003: The merge gate stays as set, and every PR closes the right issue

| | |
|---|---|
| Spec issue | #170 |
| Area | quality |
| Roadmap sprint | Sprint 0 |
| Written by | agent (main session, from the roadmap and the S001 evidence) |

## In plain words

Faiz already protects `main`: a PR is needed and "CI passed" must be green. Nobody would notice if that setting
quietly weakened. After this spec, a nightly check reads the protection and goes red when any part of it is gone.
Every PR's check also proves the issue it closes is the right one, open, and readable.

## User stories

- **S003-US1.** As the owner, I want a red night when the protection on `main` weakens, so that a merge never
  slips past a gate I believe is on.
- **S003-US2.** As the owner, I want each PR to close the issue it claims, so that the board shows what was
  really done.
- **S003-US3.** As the owner, I want the rev and the ticked box of a task PR checked by CI, not only by an agent,
  so that a missed tick cannot reach `main`.

## Acceptance criteria

### S003-AC1 (US1): today's protection passes

- **Given** the protection on `main` as GitHub reports it today: a PR is required, "CI passed" is a required
  check, force-push and deletion are refused, the rule set is active, and nobody may bypass it
- **When** the protection check reads it
- **Then** it passes and lists each of those six parts as "on"
- Test level: unit (a copy of today's answer)

### S003-AC2 (US1): each weakening is named

- **Given** an answer with one weakening: no PR rule, "CI passed" missing or renamed, force-push allowed,
  deletion allowed, a rule set in force that is not active, or a bypass entry added
- **When** the protection check reads it
- **Then** it fails and names that part, in plain words, with what it saw
- **And** when no rule is in force on `main` at all (the rule set is off or deleted), it fails with "no
  protection in force on main"
- Test level: unit (one case per part)

### S003-AC3 (US1): an unreadable answer is unknown, never "on"

- **Given** GitHub cannot be reached, answers with an error, or answers something the check cannot read
- **When** the protection check runs
- **Then** it fails and says "protection unknown" with the reason; it never reports the protection as on
- Test level: unit

### S003-AC4 (US1): the check runs every night and on demand

- **Given** the CI workflow
- **When** the nightly run starts, or Faiz starts the check by hand
- **Then** the protection check runs; a red nightly result opens or updates the one "nightly run is red" issue,
  and a red run by hand shows its reasons in that run only
- Test level: unit (CI config test)

### S003-AC5 (US2): a task PR closes its own Task issue

- **Given** a task PR naming `Task: S101-T3` and `Closes #N`
- **When** the PR check runs
- **Then** it passes only if issue N exists, is open, is not a pull request, and its title starts with `S101-T3:`;
  otherwise it fails and names the issue and what is wrong. Every `Closes #N` in the body is judged; a
  `Closes owner/repo#N` form is not accepted
- Test level: unit

### S003-AC6 (US2): a spec PR names its Spec issue

- **Given** a spec or plan PR naming `Spec: S101` and `Closes #N` or `Refs #N`
- **When** the PR check runs
- **Then** it passes only if issue N exists and its title starts with `Spec: S101` followed by a space or the
  end; a bug fix or chore PR's issue must exist, be open and not be a pull request. A docs-only PR, which
  names no issue, is skipped with a one-line note
- Test level: unit

### S003-AC7 (US2): an unreadable issue fails the check

- **Given** GitHub cannot be reached or answers with an error for issue N
- **When** the PR check runs
- **Then** it fails and says the issue could not be read; it never passes on a guess
- Test level: unit

### S003-AC8 (US2, US3): the PR check job runs both new checks

- **Given** the CI workflow
- **When** a PR is opened or edited
- **Then** the PR check job runs the issue check (AC5 to AC7) and, for a task PR, the rev and tick check, each
  taken from the base branch, so a PR cannot weaken its own judge; "CI passed" still needs that job
- Test level: unit (CI config test)

### S003-AC9 (US3): a task PR's rev and tick are judged in CI

- **Given** a task PR whose `rev N` is not the spec's newest Revisions row on the base branch, or whose own box
  in tasks.md is not ticked in the PR
- **When** the rev and tick check runs the way the PR check job calls it
- **Then** it fails and names the rev or the box; a PR body with no `Task:` line skips this check
- Test level: unit

### S003-AC10 (US2, US3): a PR may carry several tasks

- **Given** a task PR naming `Task: S101-T3, S101-T4`
- **When** the PR check runs
- **Then** AC5 and AC9 hold for every named task, all of one spec, each closing its own Task issue
- Test level: unit

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (nothing to show yet) | AC2: no rule set at all fails |
| Unknown data (shows as fog, never a made-up number) | AC3, AC7 |
| Error or offline | AC3, AC7 |
| First visit and return visit | not applicable: no screen |
| Phone, portrait | not applicable: no screen |
| Reduced motion | not applicable: no screen |
| Screen reader | not applicable: no screen |

## Constraints

- Rules 10, 11 and 12. The checks only read GitHub. They never change a setting, an issue or a PR, except the
  existing nightly issue (S601-AC15).
- Turning protection on or off stays Faiz's. Agents never change it.
- Before this spec, S001's criterion AC4 named the classic protection answer, which does not show rule sets.
  S001 rev 3 retires it, replaced by AC1 to AC4 here. That revision lands in S003-T1's PR, because a test file
  that names the old ID must change with it, and a spec PR changes only specs. S001-AC5 stays: its wording names
  no endpoint, and its evidence already quotes the rule set.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** Does this make the owner more likely to trade, check more often, or act on a price move? Yes or unknown blocks the spec | No: process only, nothing a player sees |
| **Data check.** What real data does it show, store or send? Any new field, vendor or library? | Reads public repository settings and issue titles from GitHub. Nothing stored. No new vendor or library |
| **Truth check.** Does every number shown come from tested code, never from an LLM? Does unknown stay unknown? | No numbers. An unreadable answer is "unknown" and fails (AC3, AC7) |
| **Name check.** Any new name, brand-like word or art? Checked against real brands before art is made | None |

## Out of scope

- Turning protection on (Faiz did it; S001 evidence holds the proof).
- The board, labels and issue forms (S002).
- Required reviews: Faiz is the only reviewer, and his merge is the approval.
- Blocking a PR whose issue belongs to another session (duplicate work stays `truth-checker`'s).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-11 | Classic protection or rule set? | Rule set "Protect main" (D-056) | S001 evidence, Faiz 2026-12-06 | AC1, AC2 |
| 2 | 2026-12-11 | Who turns protection on? | Faiz; already on | roadmap | Out of scope |
| 3 | 2026-12-11 | Red protection: block PRs or report? | Red night and the nightly issue; PRs are not blocked by it | main session, rule 12 | AC4 |
| 4 | 2026-12-11 | Bug fix PRs: which issue title? | Any open issue; only task and spec titles are matched | main session | AC6 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-11 | First version | AC1 to AC9 added | the S003 spec PR |
| 2 | 2026-12-24 | Several tasks per PR (#503) | AC10 added | #505's PR |
