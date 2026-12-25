# S003 plan: The merge gate stays as set, and every PR closes the right issue

| | |
|---|---|
| Spec | `specs/003-merge-gate/specification.md`, rev 1 |
| Spec issue | #170 |

## In plain words

Two small scripts, standard library only, like the other checks in `scripts/`. The first reads how GitHub
protects `main` and fails when any part is gone; a new nightly job runs it, and a red result opens the existing
"nightly run is red" issue. The second reads the issue a PR closes and checks it is the right one. The PR check
job runs it, and also runs the rev and tick check that today only an agent runs. Four tasks. The biggest risk is
a GitHub outage turning a PR red: a re-run fixes it, and undoing it all is one revert of the CI steps.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | `scripts/check_protection.py` reads `GET repos/{repo}/rules/branches/main` (the rules in force), then `GET repos/{repo}/rulesets/{id}` for each `ruleset_id` it names | The classic `branches/main/protection`; a fixed ruleset id | The classic answer does not show rule sets (S001 evidence, D-056). Following `ruleset_id` keeps working if Faiz recreates the rule set | 10, 12 |
| 2 | The six parts (AC1): a `pull_request` rule; a `required_status_checks` rule whose contexts include `CI passed`; a `non_fast_forward` rule; a `deletion` rule; every named rule set `enforcement == "active"`; every named rule set `bypass_actors == []` | Also check review counts and merge methods | Faiz is the only reviewer (spec, out of scope); these six are what S001-AC4 and AC5 promised | 12 |
| 3 | The pure function `judge(rules, rulesets) -> Verdict(parts, problems, unknown)` takes parsed JSON; only `main()` touches the network, through `urllib.request` with `GH_TOKEN` when set | `gh` CLI in CI | Unit tests need no network; `nightly_issue.py` already calls the REST API this way | 8 |
| 4 | An empty rule list fails as "no protection in force on main" (GitHub lists only rules of rule sets in force, so a disabled set shows up this way). Any network error, non-200 answer, non-JSON body, or missing key (such as `bypass_actors`) makes the verdict unknown (a rule set whose `bypass_actors` the job's token cannot see is read once more with no token; the repository is public): exit 1, first line `protection unknown: <reason>` | Retry, then pass | Rule 2's spirit for process checks: unknown is never "on" (AC3) | 10 |
| 5 | A new job `nightly-protection`, on `schedule` and `workflow_dispatch`, `permissions: contents: read`, 2-minute timeout. `nightly-alert` gains it in `needs` and keeps its `schedule`-only `if`, so a by-hand run never opens the issue. The `nightly` prefix keeps it out of `ci-passed` (`scripts/ci_passed.py` exempts it); a `test_ci_passed.py` case proves a PR run still passes | A job named `protection`; a step in `hygiene` | A non-`nightly` id would turn "CI passed" red on every PR. A PR must not go red because Faiz changed a setting (clarification 3) | 10, 12 |
| 6 | `scripts/check_linked_issue.py`: pure `judge_issue(kind, spec, task, number, issue)`; `main()` reads the body file, finds `Closes #N` (else `Refs #N`) and fetches `GET repos/{repo}/issues/{N}` | Fold it into `check_pr.py` | `check_pr.py` is also the local hook, which must stay fast and offline; this check needs the network, so it runs in CI only | 8, 11 |
| 7 | Title rules: task PR, title starts with `<Task ID>:`; spec or plan PR, title starts with `Spec: <Spec ID>` (open or closed: a revision may refer to a closed Spec issue); every other kind, the issue is open. An answer with `pull_request` set fails in every case | Match labels | Titles are what the board shows and every issue so far follows them; labels change by hand | 11 |
| 8 | Docs-only PRs (no `Closes`, per `check_pr.py`) are skipped with a one-line note (AC6); `check_pr.py` already fails any other PR with no issue. Every `Closes #N` is judged; with none, the first `Refs #N` | Fail them | One judge per rule; no double failures | 11 |
| 9 | The PR check job gains two steps after `check_pr.py`: the issue check, and `scripts/pr_links.py --base origin/<base_ref>` when the body has a `Task:` line (the step's shell tests it with `grep`; `pr_links.py` itself has no Kind logic). Both scripts come from the base branch with `git show`, like `check_pr.py`. The job gets `issues: read` | A new job | "CI passed" already needs `pr-check`; no new required check or setting | 11, 12 |
| 10 | No change to `pr_links.py` in T4 (T5 does: row 11). AC9's tests run the CI step's exact command against a temporary git repo with a base branch: stale rev fails, unticked box fails, no `Task:` line skips | Re-test `check_links` only | It already judges rev and tick (S001-AC13, AC14); what is new is the call from CI | 11 |
| 11 | AC10: all three checkers read every ID on the `Task:` line | First ID only | An unread ID would pass unchecked | 11 |

## Data

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| none | none | no | none |

## API contracts

none (the app's API does not change; the scripts read GitHub's public REST answers)

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| none | none | none |

## Dependencies

- Specs or tasks that must merge first: this spec PR. T2 after T1; T4 after T3 and T2 (both edit `ci.yml`).
- T1 carries S001 rev 3 (AC4 retired), with S001 tasks.md rows for AC4 and AC5 and the made-up ID in `test_pr_links.py`.
- New libraries or services: none. GitHub is already a vendor (S001).
- Settings or env vars Faiz must set: none. The jobs use the built-in `GITHUB_TOKEN`.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S003-AC1 | unit | "S003-AC1: today's protection passes with six parts on" | `scripts/tests/fixtures/protection/today.json`, today's two answers trimmed to the fields read (no ids of people or apps) |
| S003-AC2 | unit | "S003-AC2: each weakening is named" (one subtest per part, seven cases) | today's copy with one part removed or changed in the test |
| S003-AC3 | unit | "S003-AC3: unreadable answer is unknown, never on" | fake fetcher raising, a 500, non-JSON, a missing key |
| S003-AC4 | unit | "S003-AC4: protection job runs nightly and by hand and alerts" | `scripts/tests/test_ci_config.py` reads `ci.yml` |
| S003-AC5 | unit | "S003-AC5: task PR closes its own task issue" | made-up issue answers built in the test |
| S003-AC6 | unit | "S003-AC6: spec PR names its spec issue; other kinds need an open issue" | as above |
| S003-AC7 | unit | "S003-AC7: unreadable issue fails the check" | fake fetcher raising, a 404, a 500 |
| S003-AC8 | unit | "S003-AC8: PR check runs issue and links checks from the base branch" | `test_ci_config.py` |
| S003-AC9 | unit | "S003-AC9: stale rev or unticked box fails as CI calls it" | temporary git repo built in `test_pr_links.py` |
| S003-AC10 | unit | "S003-AC10: every named task is judged" | made-up bodies |

The made-up task and spec IDs in tests are built at run time (`f"S{n}-T1"`), as `test_check_ac_coverage.py`
does (S001 plan), so the coverage scan never sees an ID no spec defines. The S601-AC15 test that
pins `nightly-alert`'s `needs` is updated in T2 to include `nightly-protection`.

## Reviewers this plan needs

`constitution-auditor` (rules 8, 10, 11, 12). No `economy-checker`: no number or mapping. No `player-checker`:
nothing a player sees. No compliance register change: no new vendor, library or stored field.

## Rollback

Revert T2's or T4's PR to remove a CI step; the scripts can stay unused. Nothing is stored, so nothing to clean
up. Protection itself is never touched by this spec.

## Risks and open questions

- GitHub's API may be slow or down during a PR run: the issue check fails and says why (AC7); a re-run fixes it.
  Expected cost: under 2 seconds per PR when GitHub is up.
- If GitHub renames a rule type, the nightly check goes red with "unknown" until the script follows. That is the
  wanted failure.
- An unauthenticated read of the rule set showed `bypass_actors` as an empty list (truth-checker, this spec PR).
  Whether the job's `GITHUB_TOKEN` sees it too is checked by T2's first by-hand run. It was hidden (#258): the
  script now reads that rule set again with no token; still hidden, AC3 makes the night red, never green.
- The PR check gains about two seconds per run while GitHub is up; not a criterion.
