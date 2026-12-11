# S002 plan: The board's labels and sprint milestones live in files

| | |
|---|---|
| Spec | `specs/002-board/specification.md`, rev 1 |
| Spec issue | #171 |

## In plain words

A JSON file lists every label. A check in the existing "Specs and hygiene" job keeps the forms, scripts and the
workflow's label table inside that list. A second script reads the label file, the roadmap and the spec folders,
compares them with GitHub and prints what it would change; with `--apply` it makes those changes through `gh api`.
It only ever adds or updates, so the worst case is a wrong label or milestone, which Faiz removes in one click
and a fix PR stops from coming back. Three code tasks, then Faiz builds the Project views once. Undo is one revert
of the CI step; labels and milestones made by the apply stay until removed by hand.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | Label list in `.github/labels.json`: a list of `{name, color, description}` | YAML (needs a parser), a Python constant | Standard library reads JSON; GitHub's own label fields; sits beside the forms | 7 |
| 2 | Pure rules in `scripts/board_rules.py`; the offline check in `scripts/check_board.py`; the live plan and apply in `scripts/board.py` | One script | Rules testable with no network (rule 8); the CI check never imports the network half; `board_rules.py` splits into `board_labels.py` and `board_plan.py` if it passes 350 lines | 8 |
| 3 | Labels named elsewhere are found by: `labels:` lines in `.github/ISSUE_TEMPLATE/*.yml`; backticked names in `config.yml` comments; `LABEL = "..."` constants and `labels=` query values in `scripts/*.py`; every backticked token in the first cell of each row of the table under workflow.md's "## Board and labels"; in `config.yml`, every backticked token on a comment line. Other mentions (such as `no-issue` in hooks) do not count | Grep every backticked word | A fixed list of places gives no false failures; a new place is one line in the check | 11 |
| 4 | Sprints come from `docs/handbook/07-process/roadmap.md`: a heading `## Sprint N: name` followed by paragraphs starting `**Goal.**` and `**Done test.**`; one trailing bracket group ("(M0)", "(M0 groundwork)", "(M1 close)") is dropped from the title; an existing milestone matches by its `Sprint N:` prefix | A second sprints file | One copy (clarification 2) | 10 |
| 5 | Milestone description = `Goal. ...` then a blank line then `Done test. ...`, bold marks removed | Full section text | GitHub milestone descriptions are short plain text | 13 |
| 6 | Kind from the title: `^Spec: S\d{3}` spec, `^S\d{3}-T\d+:` task, `^Bug:` bug, `^Decide:` decision. Spec number = the first `S\d{3}` in the title | Read the body | Titles come from the forms; bodies vary | 11 |
| 7 | Area by the hundreds digit (clarification 1): 0, 6, 7, 8 `area:ci-ops`; 1, 2 `area:game`; 3 `area:3d`; 4 `area:backend`; 5 `area:economy`; 9 `area:compliance`. An issue that already has any `area:` label gets none added | Labels per range | Uses workflow.md's existing seven labels; Faiz's hand wins | 10 |
| 8 | Sprint of an issue: its spec folder `specs/NNN-*/specification.md`, the "Roadmap sprint" row, first `Sprint (\d+)`; the milestone whose title starts `Sprint N:`. Bug and Decision issues get no milestone; one with no spec number is "not placed" for its area | Milestone from labels | A fact already in the repo (clarification 4) | 2 (unknown is "not placed", never guessed) |
| 9 | Transport is `gh api` in a subprocess, pages walked with `per_page=100&page=N` until a short page; tests pass a fake | `urllib` with a token | `gh` is signed in on Faiz's box and in sessions; no token handling in the script | 9 |
| 10 | Apply order: create labels, update labels, create milestones, update milestones, then per issue one `POST .../issues/N/labels` (adds, never replaces) and one `PATCH` with `milestone` only when it was empty | `PATCH labels` | `POST labels` cannot drop Faiz's labels. Tests assert each PATCH body's keys: issues `milestone` only; labels `color`, `description`; milestones `description` (never `state`, `title`, `due_on`) | 12 |
| 11 | Plan lines: `create label area:3d`, `update label spec (colour)`, `extra label wontfix`, `create milestone Sprint 2: The practice yard`, `#161 add area:3d`, `#161 milestone Sprint 2`, `#170 not placed: no spec number`. Exit 0 with no changes or after a full apply; 1 on a refused request; 2 when the roadmap breaks AC3 | JSON output | Faiz reads it in the PR and evidence | 13 |
| 12 | Colours compared case-insensitively without `#` | Exact text | GitHub returns lower case | none |

## Data

None in the database. GitHub objects written: labels (create, update colour and description) and milestones
(create, update description); issues get labels added and an empty milestone set. Nothing is deleted.

## API contracts

None in the app. GitHub REST calls used, repo-scoped only:

| Method and path | Use |
|---|---|
| `GET repos/{repo}/labels`, `POST repos/{repo}/labels`, `PATCH repos/{repo}/labels/{name}` | AC2, AC5 |
| `GET repos/{repo}/milestones?state=all`, `POST repos/{repo}/milestones`, `PATCH repos/{repo}/milestones/{n}` | AC3, AC5 |
| `GET repos/{repo}/issues?state=open`, `POST repos/{repo}/issues/{n}/labels`, `PATCH repos/{repo}/issues/{n}` | AC4, AC5 |

`--repo` defaults to `frmingest/Mr-Market`.

## Frontend and 3D

None.

## Dependencies

- Specs or tasks that must merge first: none.
- New libraries or services: none. `gh` is already the session's and Faiz's tool.
- Settings or env vars Faiz must set: none. AC7 asks him to create the Project views once.

## Test plan

All unit tests use `unittest`, in `scripts/tests/`, run by the hygiene job's "Hook and script tests" step.

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S002-AC1 | unit | "S002-AC1: a form label missing from the list fails", "... duplicate name", "... bad colour", "... the repo as it is passes" | temp repo trees; the real repo |
| S002-AC2 | unit | "S002-AC2: plans create, update and extra; never a delete" | label lists in the test |
| S002-AC3 | unit | "S002-AC3: one milestone per sprint heading", "... changed goal plans an update", "... missing done test fails", "... never closes or renames" | a small roadmap text; the real roadmap parses to seven sprints |
| S002-AC4 | unit | "S002-AC4: kind, area and sprint from the title", "... keeps Faiz's labels and milestone", "... not placed with a reason", "... pull requests skipped" | issue dicts; a temp `specs/` tree |
| S002-AC5 | unit | "S002-AC5: no write without apply", "... apply order", "... refused request stops", "... second plan is empty" | a fake `gh` recording calls |
| S002-AC6 | unit | "S002-AC6: task form uses unpadded IDs", "... each form sets one kind label" | the real forms |
| S002-AC7 | manual | evidence.md line with the plan output after apply | Faiz's look |

## Reviewers this plan needs

`constitution-auditor` (rules 8, 9, 12: no delete, no token in code). No `economy-checker` (no numbers) and no
`player-checker` (no frontend). `docs/compliance/` does not change: no new library or stored field.

## Rollback

Revert the CI step to stop the check. Labels and milestones already made stay; Faiz removes any he does not want,
and nothing re-adds them unless the apply is run again.

## Risks and open questions

- A spec's "Roadmap sprint" row can be out of date (S302's says Sprint 1). The plan follows the row;
  Faiz can set the milestone by hand and it is kept. Fixing the row is that spec's revision.
- GitHub limits milestone description length; today's longest goal and done test is about 400 characters. A refusal stops the apply (AC5) and names the sprint.
- GitHub's issue list includes pull requests; decision 8's filter drops items with `pull_request`.
- `gh api` in sessions is proxied and rate-limited; one plan is about 6 GET calls.
