# S601 evidence

One line per manual check: its criterion ID, the date, who looked, and what they saw. Faiz or `truth-checker` adds
each line when the check is true, never before. The coverage script counts a manual criterion as covered when any
line here names its ID, so this header names none.

Which lines are still to come, and when, is in `tasks.md` (section "AC coverage").

## Lines

- S601-AC4, 2026-12-14, Faiz (his sign-off is merging the PR that adds this line; recorded by Claude): the first five
  task pull requests merged after S601-T10, the last S601 code task (PR #147, merged 2026-12-11 04:59 UTC), each timed from the push that
  started its last CI run (the run's start) to the "CI passed" job's end, read from the run's jobs through the
  GitHub API. Median 3 min 0 s (target under 10); slowest 6 min 54 s (limit 12). No shard was split, no cap raised.

| PR | Task | CI run | Push to "CI passed" |
|---|---|---|---|
| #152 | S701-T1 | [48717840128](https://github.com/frmingest/Mr-Market/actions/runs/48717840128) | 3 min 0 s |
| #163 | S303-T1 | [48753189324](https://github.com/frmingest/Mr-Market/actions/runs/48753189324) | 2 min 38 s |
| #162 | S701-T2 | [48751382207](https://github.com/frmingest/Mr-Market/actions/runs/48751382207) | 2 min 44 s |
| #165 | S303-T2 | [48830534593](https://github.com/frmingest/Mr-Market/actions/runs/48830534593) | 3 min 1 s |
| #164 | S701-T3 | [48830347889](https://github.com/frmingest/Mr-Market/actions/runs/48830347889) | 6 min 54 s |

Order is by merge time. Each run is the one on the PR's final head commit, all first attempts. Not checked: any
earlier run on an older commit of the same PR, and time a run spent queued before GitHub created it.
