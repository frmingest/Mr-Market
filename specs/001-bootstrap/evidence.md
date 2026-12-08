# S001 evidence

One line per manual check: its criterion ID, the date, who looked, and what they saw. Faiz or `truth-checker` adds
each line when the check is true, never before. The coverage script counts a manual criterion as covered when any
line here names its ID, so this header names none.

Which lines are still to come, and when, is in `tasks.md` (section "AC coverage").

## Lines

- S001-AC2, 2026-12-06, Faiz (his sign-off is merging the PR that adds this line; recorded by Claude): the kit run
  was PR #2 (merged 2026-12-03, merge commit 7992fff). Its session reported hook tests 30 of 30, tool tests 44 of 44,
  and the AC coverage script ran to the end. CI on PR #2 was red as expected (no frontend yet, FILL markers open);
  "Specs and hygiene", "Backend" and "Secret scan" were green.
- S001-AC4, 2026-12-06, Faiz (his sign-off is merging the PR that adds this line; recorded by Claude): `main` is
  protected by the repository ruleset "Protect main" (D-056). `gh api repos/frmingest/Mr-Market/rules/branches/main`
  shows `pull_request` required, `non_fast_forward` and `deletion`. `gh api
  repos/frmingest/Mr-Market/rulesets/28697033` shows enforcement `active`, `bypass_actors` empty and
  `current_user_can_bypass` `never`, so administrators are included. This replaces the `branches/main/protection`
  output named in AC4, which shows classic protection, not rulesets; Faiz chose this substitute on 2026-12-06.
- S001-AC5, 2026-12-06, Faiz (his sign-off is merging the PR that adds this line; recorded by Claude): the same
  output has `required_status_checks` with the one context "CI passed". PRs #10 to #13 each had "CI passed" green on
  their head commit before merge.
- S001-AC11, 2026-12-06, Faiz, iPhone 17 Pro (the web app in the phone's browser), his sign-off is merging the PR
  that adds this line: asked to look at the live hello page and judge the load time, he answered "verified" in chat.
  The smoke run on `main` 8473df8 was green at the time
  (https://github.com/frmingest/Mr-Market/actions/runs/47685927502).
- S001-AC12, 2026-12-06, truth-checker (run by the main session): the status word on the Spec issue (#3, comment
  of 2026-12-06 18:52 UTC) is "deployed". It matches git (`main` at 8473df8) and the smoke run on that commit, which
  passed. The live URL itself was not fetched in this session; the smoke run is the live check. "Verified live"
  follows only when this line and AC11 are merged.
