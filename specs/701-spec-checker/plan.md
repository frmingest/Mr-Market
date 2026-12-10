# S701 plan: The spec checker runs in CI on every PR

| | |
|---|---|
| Spec | `specs/701-spec-checker/specification.md`, rev 1 |
| Spec issue | #146 |

## In plain words

One new script, `scripts/check_specs.py`, standard library only, like the AC coverage check beside it. It finds
the spec files a PR changes by comparing with `main`, judges them against the Definition of Ready, and writes a
size table for every spec into the CI run summary. CI runs it in the existing "Specs and hygiene" job, so "CI
passed" needs no new job. Three tasks; only the last touches `ci.yml`. The biggest risk is a false failure that
blocks a good spec PR: the fix is a small PR to the script, and undoing it all is one revert of the CI step.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | One script, `scripts/check_specs.py`, tests in `scripts/tests/test_check_specs.py` | A hook; a pytest plugin; a script | The hygiene job installs nothing; the other checks are scripts with `unittest` tests there | 7 (no new library), 8 |
| 2 | Changed files = `git diff --name-only --diff-filter=d <merge-base>` against `--base` (default `origin/main`), limited to `specs/NNN-*/` | Every file; changed files | Four files are over budget today (clarification 1). Diffing the working tree against the merge base also catches uncommitted edits to tracked files when run by hand (a new untracked file needs `git add` first) | 10 |
| 3 | `--all` judges every spec folder as if changed (AC1's "unless the run asks for all files"; for `/verify` and by hand); CI does not pass it | Always all | Same reason as 2 | 10 |
| 4 | The retired rule is imported from `check_ac_coverage.py` (`RETIRED_TITLE`), not copied | A copy | One rule, one place; both scripts run from `scripts/` so the import resolves | 11 |
| 5 | Words are `len(text.split())`, the same count as `wc -w` | Words outside tables or comments | Every spec PR so far counted with `wc -w` (clarification 4) | 13 |
| 6 | A status line is a line matching `^\s*(\|\s*)?\**Status\**\s*[:|]`, case-sensitive | Any word "status" | Prose may say "status lives on the board"; only a label is a status line | 10 |
| 7 | A task line is `- [ ]` or `- [x]` followed by `SNNN-Tn` or `Tn`; the AC coverage table is the first table under "## AC coverage" | Parse every ID in the file | Free text under a task may name other specs' criteria | 11 |
| 8 | Failure line: `path:line: what is wrong. What to do.` Exit 1 on any failure, 2 when the base cannot be read | One summary line | A builder fixes from the CI log alone (US2) | 13 |
| 9 | `--summary FILE` appends a Markdown table (AC8); a failure list, when there is one, goes above it | A separate job | The coverage check already writes the summary this way | 10 |
| 10 | CI runs the PR's own copy of the script (clarification 3) | Base-branch copy, like `check_pr.py` | T1 adds the script that T3 wires in; a base copy could not judge its own first PR | 11 |

## Data

None. No table, field or migration.

## API contracts

None.

## Frontend and 3D

None.

## Dependencies

- Specs or tasks that must merge first: none. S001's hygiene job and S601's retired rule are on `main`.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

Every test builds a throw-away `specs/` tree in a temporary folder and makes its spec IDs from variables, so no
literal made-up ID trips the coverage check (as `test_check_ac_coverage.py` does). The changed-file tests make a
temporary git repo with a `main` branch.

| AC | Level | Test name (prefix `S701-ACn:`) | Fixture |
|---|---|---|---|
| S701-AC1 | unit | "a changed spec over 1,500 words fails with its count"; "a changed plan over budget fails"; "an unchanged spec over budget passes" | temp git repo |
| S701-AC2 | unit | "a wrong spec number fails"; "a repeated ID fails"; "a live criterion without Then fails"; "a retired criterion needs no Given" | temp tree |
| S701-AC3 | unit | "a Status row fails"; "the word status in prose passes"; "a template comment fails"; "the placeholder number fails" | temp tree |
| S701-AC4 | unit | "a missing section fails"; "an empty states answer fails"; "an empty checks answer fails"; "a spec issue without a number fails" | temp tree |
| S701-AC5 | unit | "a live criterion with no task fails"; "the coverage table alone covers it"; "an unknown ID in a task fails"; "a duplicate task ID fails"; "13 tasks fail"; "tasks without a plan fail"; "a retired ID in a task passes" | temp tree |
| S701-AC6 | unit | "a bad folder name fails"; "two folders with one number fail"; "a folder without a spec fails"; "a -v2 copy fails"; "_templates is skipped" | temp tree |
| S701-AC7 | unit | "each failure line names path, line and fix"; "an unreadable file fails with its path"; "a pass prints the count and exits 0" | temp tree |
| S701-AC8 | unit | "the summary has a row per folder"; "'(over)' and 'N open' show and the run exits 0" | temp tree |
| S701-AC9 | unit | "the hygiene job runs check_specs with origin/main and the summary" (in `test_ci_config.py`); "a missing base exits 2" | `ci.yml`; temp git repo |

A last test, "S701-AC6: the real repo passes", runs the script over the real repo with `--base` set to the current commit, and expects exit 0 and
every folder in the summary.

## Reviewers this plan needs

`constitution-auditor` (rules 7, 10, 11). No `economy-checker`: no shown number or formula. No `player-checker`: no
`frontend/` change.

## Rollback

Revert T3's `ci.yml` step; the script then runs only by hand. Nothing is stored, so no data to undo.

## Risks and open questions

- A false failure blocks a good spec PR. The failure line names the rule, so a small fix PR to the script is quick.
- The next revisions of S401 and S402 must trim about 25 words each, and S101's split must land under budget.
- The checker runs from the PR's own copy, so a PR could weaken it. Faiz reads every change to the script, and
  `constitution-auditor` flags a loosened rule.
- A spec PR's own "Questions for you" section is allowed by AC4: it lists required sections, not a closed set.
