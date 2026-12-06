# S001 evidence

One line per manual check: its criterion ID, the date, who looked, and what they saw. Faiz or `truth-checker` adds
each line when the check is true, never before. The coverage script counts a manual criterion as covered when any
line here names its ID, so this header names none.

Which lines are still to come, and when, is in `tasks.md` (section "AC coverage").

## Lines

- S001-AC2, 2026-12-06, Claude (main session), confirmed by Faiz's merge of this line: the kit run was PR #2
  (merged 2026-12-03, merge commit 7992fff). Its session reported hook tests 30 of 30, tool tests 44 of 44, and the AC
  coverage script ran to the end. CI on PR #2 was red as expected (no frontend yet, 12 FILL markers open); "Specs
  and hygiene", "Backend" and "Secret scan" were green.
- S001-AC4, 2026-12-06, Claude (main session), confirmed by Faiz's merge of this line: `main` is protected by the
  repository ruleset "Protect main" (id 28697033, active since 2026-12-03, D-056). `gh api
  repos/frmingest/Mr-Market/rules/branches/main` shows: `pull_request` required, `non_fast_forward`, `deletion`.
  `bypass_actors` is empty and `current_user_can_bypass` is `never`, so administrators are included. The
  `branches/main/protection` endpoint named in AC4 reads classic protection only and does not show rulesets.
- S001-AC5, 2026-12-06, Claude (main session), confirmed by Faiz's merge of this line: the same output has
  `required_status_checks` with the one context "CI passed" (GitHub Actions). PRs #10 to #13 each had "CI passed"
  green on their head commit before merge.
