# S701: The spec checker runs in CI on every PR

| | |
|---|---|
| Spec issue | #146 |
| Area | process |
| Roadmap sprint | Sprint 1 |
| Written by | main session, from #146 |

## In plain words

CI checks every spec, plan and tasks file a PR changes against the Definition of Ready: the word budget, criteria
with Given, When and Then, no status line, filled tables and a task for every criterion. A spec that breaks a rule
fails "CI passed", so it never reaches Faiz's merge by accident.

## User stories

- **S701-US1.** As the owner, I want a spec PR to fail when a spec breaks a rule a machine can check, so my review
  time goes to whether it is the right problem.
- **S701-US2.** As a builder, I want each failure to name the file, line and fix, so I repair it in one pass.
- **S701-US3.** As the owner, I want every spec's size in each CI run, so I see which specs need a split.

## Words used here

| Word | Meaning |
|---|---|
| Changed file | A spec folder's file that differs from `main` in this PR (added or edited, not deleted) |
| Live criterion | An acceptance criterion whose title does not start with "retired" (the coverage check's rule, S601) |
| Word count | Words separated by spaces or line breaks, as `wc -w` counts them, over the whole file |
| Task line | A ticked or unticked box in `tasks.md` whose text starts with a task ID (`S701-T1` or `T1`) |

## Acceptance criteria

### S701-AC1 (US1): word budget

- **Given** a PR that changes a `specification.md` or a `plan.md`
- **When** the spec checker runs
- **Then** it fails if that file is over 1,500 words, and names the file, its count and the limit
- **And** an unchanged file never fails for its size (the report shows it, AC8)
- Test level: unit

### S701-AC2 (US1): criteria have an ID and Given, When, Then

- **Given** a PR that changes a `specification.md`
- **When** the checker runs
- **Then** it fails if a criterion heading's ID is not `SNNN-ACn` with the folder's number, if an ID appears in two
  headings, or if a live criterion lacks a **Given**, a **When** or a **Then** line
- **And** a retired criterion needs no Given, When or Then
- Test level: unit

### S701-AC3 (US1): no status line, no template leftovers

- **Given** a PR that changes any `specification.md`, `plan.md` or `tasks.md`
- **When** the checker runs
- **Then** it fails if the file holds a line or table row labelled "Status" (constitution rule 10, D-061), an
  HTML comment left from the template, or the template's placeholder spec number (S and three zeros)
- Test level: unit

### S701-AC4 (US1): sections and tables are filled

- **Given** a PR that changes a `specification.md`
- **When** the checker runs
- **Then** it fails if one of the template's sections is missing (In plain words, User stories, Acceptance criteria,
  States that are easy to forget, Checks every spec answers, Out of scope, Clarifications log, Revisions)
- **And** it fails if a row of the states table or of the checks table has an empty answer, or if the "Spec issue"
  row names no issue number
- Test level: unit

### S701-AC5 (US1): every live criterion has a task

- **Given** a PR that changes a `specification.md` or a `tasks.md` in a folder that has a `tasks.md`
- **When** the checker runs
- **Then** it fails if a live criterion appears in no task line and not in the AC coverage table, if a task line
  names an ID the spec does not define, if two task lines share an ID, or if there are more than 12 task lines
- **And** a `tasks.md` in a folder without a `plan.md` fails: the plan comes before the tasks
- **And** a task line may name a retired criterion: finished work keeps its history
- Test level: unit

### S701-AC6 (US1): one folder per spec, no copies

- **Given** any PR or push to `main`
- **When** the checker runs over the whole `specs/` folder
- **Then** it fails if a folder other than `_templates` is not named `NNN-slug` in lower case, if two folders share
  a number, if a folder has no `specification.md`, or if any file or folder name holds a copy suffix such as `-v2`
- Test level: unit

### S701-AC7 (US2): each failure says where and what to do

- **Given** any failure from AC1 to AC6
- **When** the checker prints it
- **Then** it prints one line per failure (path, line where there is one, the rule broken and the fix) and exits
  non-zero
- **And** with no failure it prints how many files it judged and exits 0
- Test level: unit

### S701-AC8 (US3): the size report

- **Given** any CI run of the checker
- **When** it writes the run summary
- **Then** the summary holds one row per spec folder: spec words, plan words, task lines and open rows in the
  Clarifications log (an "Answered by" cell that is empty or starts with "open")
- **And** a file over budget and an open row are marked in the table, but the report alone never fails the run
- Test level: unit

### S701-AC9 (US1): it runs on every PR and every push to main

- **Given** CI's "Specs and hygiene" job, on a PR or a push to `main`
- **When** the job runs
- **Then** the checker runs against `origin/main`, and a failure from AC1 to AC6 fails the job and so "CI passed"
- **And** if `origin/main` cannot be read, the checker fails and says so, never passing on an empty list of changes
- Test level: unit (CI config test)

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (nothing to show yet) | No spec file changed: AC6 still runs, the report shows (AC8), AC7's pass line |
| Unknown data (shows as fog, never a made-up number) | No base branch: AC9 fails, never a silent pass |
| Error or offline | A file that cannot be read fails with its path (AC7) |
| First visit and return visit | Not applicable: no screen |
| Phone, portrait | Not applicable: no screen |
| Reduced motion | Not applicable: no screen |
| Screen reader | Not applicable: no screen; the report is a plain Markdown table |

## Constraints

- Rule 10: the report shows sizes, never a status. Rule 13: failure lines are plain sentences.
- Standard library only, like the other hygiene scripts; under 2 seconds on this repo.
- Form only. Whether a builder would have to guess stays the `spec-checker` agent's job.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: a process check on repo files; nothing a player sees |
| **Data check.** | Reads only files under `specs/`; stores and sends nothing; no new library |
| **Truth check.** | No number reaches a player; the counts come from tested code |
| **Name check.** | No new name or art |

## Out of scope

- Judging meaning, such as ambiguity or testability (the `spec-checker` agent).
- The PR body and spec link (`check_pr.py`) and a test per criterion (`check_ac_coverage.py`).
- Whether a plan's test plan names every criterion: merged plans write short IDs (`AC1`).
- A local hook: editing `.claude/` needs Faiz's click.
- Shrinking today's over-budget files (S101, S401 and S402 specs, S001 plan): each trims at its next revision.
- Naming this check in constitution rule 11: a constitution PR.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-10 | Judge every spec, or only changed files? | Changed files: four files are over budget today and would fail every PR. The report shows all | main session; Faiz confirms by merge | AC1, AC8 |
| 2 | 2026-12-10 | Does an open clarification fail? | No, report only: merged specs keep rows that Faiz's merge answers | main session; Faiz confirms by merge | AC8 |
| 3 | 2026-12-10 | Run from the base branch, like the PR check? | No: the PR's copy, like the frozen-file check, so a task can extend it | main session | AC9 |
| 4 | 2026-12-10 | Count words how? | As `wc -w`, as every spec PR has | practice | AC1 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-10 | First version | AC1 to AC9 added | the spec PR |
