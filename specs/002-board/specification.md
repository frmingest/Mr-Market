# S002: The board's labels and sprint milestones live in files

| | |
|---|---|
| Spec issue | #171 |
| Area | process (S0xx, label `area:ci-ops`) |
| Roadmap sprint | Sprint 0 |
| Written by | main session, from #171 |

## In plain words

Every open issue shows its kind, its part of the game and its sprint. A file holds the labels, the roadmap holds
the sprints, and a tested script makes GitHub match them. It never deletes a label or overrides Faiz's sprint.

## User stories

- **S002-US1.** As the owner, I want one label list that every form and script uses, so no label goes missing.
- **S002-US2.** As the owner, I want one milestone per roadmap sprint with its goal and done test.
- **S002-US3.** As the owner, I want each open issue labelled and placed in its sprint from repo facts, so
  the board's views work without hand sorting.
- **S002-US4.** As a builder, I want to see every change before the script makes it.

## Acceptance criteria

### S002-AC1 (US1): one label list, and nothing names a label outside it

- **Given** the label list in the repo (name, colour, description for each label)
- **When** the board check runs in CI
- **Then** it fails if an issue form, the issue chooser config, a script or the workflow's label table names a label
  the list lacks, if the workflow's label table leaves out a label the list has, if two entries share a name (case
  ignored), or if a colour is not six hex digits
- **And** each failure names the file, the label and the fix
- Test level: unit

### S002-AC2 (US1): the label plan

- **Given** the label list and the labels GitHub has now
- **When** the board plan is made
- **Then** it lists each label to create, each label whose colour or description to change, and each label GitHub
  has that the list lacks ("extra")
- **And** an extra label is only listed: nothing ever deletes or renames a label
- Test level: unit

### S002-AC3 (US2): one milestone per roadmap sprint

- **Given** the roadmap, where each sprint is a heading "Sprint N: name" followed by a goal and a done test
- **When** the board plan is made
- **Then** it plans one milestone titled "Sprint N: name" for each sprint heading (a trailing bracket such as
  "(M0)" dropped), with the goal and the done test as its description
- **And** an existing milestone whose title starts "Sprint N:" is that sprint's, whatever follows; it gets a
  description change when the roadmap's text differs, never a second milestone
- **And** it never closes, reopens, renames or deletes a milestone, and never sets a due date: those stay Faiz's
- **And** a sprint heading without a goal or a done test fails the plan with the heading's line, and no change is made
- Test level: unit

### S002-AC4 (US3): each open issue's labels and sprint, from repo facts only

- **Given** an open issue whose title has the form's shape ("Spec: S303 ...", "S303-T7: ...", "Bug: ...",
  "Decide: ...")
- **When** the board plan is made
- **Then** it plans the missing kind label from the title's shape, the missing area label from the spec number's
  range, and, for a Spec or Task issue with no milestone, the milestone of the first "Sprint N" in its spec's
  "Roadmap sprint" row
- **And** it never removes a label and never changes a milestone already set
- **And** a Bug or Decision issue with no spec number gets its kind label only, silently
- **And** an issue it cannot place (a title of no known shape, a Spec or Task issue whose spec has no folder, a row
  with no "Sprint N" such as S101's "Sprint N", or a sprint with no heading) is listed as "not placed" with the
  reason, never guessed
- **And** a pull request is never planned
- Test level: unit

### S002-AC5 (US4): look first, then apply

- **Given** a board plan
- **When** the script runs without the apply flag
- **Then** it prints every planned change, one line each, and makes no request that changes GitHub
- **When** it runs with the apply flag
- **Then** it makes exactly the planned changes, labels and milestones before issues, printing each as done
- **And** the first refused request stops the run, naming the change and GitHub's answer, and the exit is 1
- **And** a second plan straight after a full apply has no change to make; "extra" and "not placed" lines are
  notes, not changes, and leave the exit at 0
- Test level: unit

### S002-AC6 (US1): the forms speak the checkers' ID shapes

- **Given** the Task issue form
- **When** a builder opens a Task issue
- **Then** its title and task ID placeholders use the unpadded shape every tasks file uses (S101-T3, not S101-T03)
- **And** the Spec, Task, Bug and Decision forms each set exactly one kind label
- Test level: unit

### S002-AC7 [manual] (US3): the board shows it

- **Given** a full apply on the live repo
- **When** Faiz opens the repo's Project board
- **Then** it auto-adds the repo's issues and pull requests and has workflow.md's four views (Sprint, Needs Faiz,
  Backlog, History)
- **And** every open issue there shows its kind and area label, and every placed one its sprint
- Who looks: Faiz, once, after the apply; the plan's output goes in this folder's evidence

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (nothing to show yet) | No open issue: AC4 plans nothing; nothing to change: AC5's second plan |
| Unknown data (shows as fog, never a made-up number) | An issue the rules cannot place is "not placed" with a reason (AC4) |
| Error or offline | A refused request stops the run and names it (AC5); a broken roadmap heading fails (AC3) |
| First visit and return visit | First apply creates; a second plan is empty (AC5) |
| Phone, portrait | Not applicable: no screen; Faiz's board is GitHub's own page |
| Reduced motion | Not applicable: no screen |
| Screen reader | Not applicable: no screen; output is plain lines |

## Constraints

- Rule 10: a milestone holds a goal and done test, never a status. Rule 12: nothing merges, closes or deletes.
- Standard library only; the live plan uses the repo's own REST API. Faiz's hand wins: his labels and milestones stay.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: process files and GitHub labels; nothing a player sees |
| **Data check.** | Reads repo files, issue titles, labels and milestones of this repo; writes labels and milestones there; no new library |
| **Truth check.** | No number reaches a player; placements come from repo facts or are "not placed" |
| **Name check.** | No new name or art |

## Out of scope

- Project fields such as a hand-moved column: agents cannot set them (workflow.md "Board and labels").
- Creating the Project and its views: GitHub's page, for Faiz to do once (AC7).
- Deleting GitHub's default labels other than `bug` (on no issue today): listed as extra; Faiz removes them if he wants.
- The `no-issue` exemption in the PR check and the linked-issue check: S003.
- Closing a sprint's milestone: Faiz, at look-and-judge.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-11 | Which area label for each spec range? | The seven area labels workflow.md already names, one per range (plan decision 7); `area:docs` only by hand | main session; Faiz confirms by merge | AC4 |
| 2 | 2026-12-11 | Where does a sprint's goal come from, a second file or the roadmap? | The roadmap, so there is one copy | main session; Faiz confirms by merge | AC3 |
| 3 | 2026-12-11 | Delete GitHub's default labels other than `bug`? | No: listed as extra; deleting is Faiz's click | main session; Faiz confirms by merge | AC2 |
| 4 | 2026-12-11 | Does a Task issue get its spec's sprint? | Yes, the same row, so a sprint view shows its tasks | main session; Faiz confirms by merge | AC4 |
| 5 | 2026-12-11 | The roadmap says "milestone for Sprint 1"; one or all? | All seven sprints, from the roadmap; closing one stays Faiz's | main session; Faiz confirms by merge | AC3 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-11 | First version | AC1 to AC7 added | #175 |
