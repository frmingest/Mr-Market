# S403 plan: One saved snapshot of every tower, each night

| | |
|---|---|
| Spec | `specs/403-nightly-frames/specification.md`, rev 2 |
| Spec issue | #201 |

## In plain words

A nightly command builds the world as the game does, keeps moods, walls and report dates, and saves one row. A second Railway service from the same image starts it at 21:00 and 21:30 UTC; the second start does nothing if the first worked. Two read addresses give one night or the newest. Risk: how Railway starts a command in our image, checked on the first live night. Undo: switch the service off and revert.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | One row per night, `world_frames`, the entries as one JSON payload, unique on `day` | A row per tower per night | Architecture section 5 names this table; a read is one row; the unique day makes "once a night" a database fact | 8 |
| 2 | The job calls `RealSource(session, today=lambda: day).inputs()` and `build_world`, then a pure `frame_from_world(world, day)` keeps the six facts | A second builder that reads tables | One rule path: a frame cannot disagree with the world answer (AC1) | 1, 2, 8 |
| 3 | `frame_v1.py` defines its own fact models (known: value, source, as-of; fog: value or fog word, reason), copied from `world_v1.py`, not imported. Known facts drop S401's reason line. Unmeasured facts are fog, "Not measured yet". Its hash goes into `.claude/frozen-versions.sha256` in T1's PR, before any frame is stored | Import S401's models | A later edit to the unfrozen `world_v1.py` cannot change a stored shape; no deciding number reaches a frame (AC2) | 2, 3 |
| 4 | A command `python -m app.jobs world-frame`; Railway cron `0,30 21 * * *` on a second service built from the root `Dockerfile` | The `run-due` runner and `job_runs` (architecture section 9); a GitHub Actions schedule | Railway's cron docs (read 2026-12-11) say: UTC, at least 5 minutes apart, may slip a few minutes, and a start is skipped while one runs. Two starts cover a skipped one. The runner comes with the second job | 7 |
| 5 | Frame day is the UTC date at the run; no time-zone library | `zoneinfo` with Europe/Oslo | 21:00 to 21:59 UTC is Oslo's same date in summer and winter; no new dependency (rule 7) | 7 |
| 6 | Insert only, in one transaction that rolls back on any error. A duplicate day is caught as an integrity error and logged as "already stored". A failure logs the exception's class name only, no message or traceback, and exits 1 | Check, then insert | Two starts can race; the unique key decides (AC4). No partial frame (AC6); no holdings in logs (AC12, rule 9) | 8, 9 |
| 7 | The entrypoint gains one branch: only `$1 = job` skips migrations and runs `python -m app.jobs "$2"`; anything else keeps today's path | A second Dockerfile | Same image; the job never migrates (architecture section 9) | 7, 8 |
| 8 | No pruning: `retention_v1.py` stays unused | Turn on retention now | About 11,000 small entries a year; deleting needs its own spec and `confirm=true` thinking | 8 |

## Data

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `world_frames`: `id`, `day` (date, unique), `frame_version`, `world_rules_version`, `mood_version`, `built_at` (UTC timestamp), `payload` (`sa.JSON`, works on SQLite and Postgres: list of entries) | new | Yes: derived tiers, moods and dates of real holdings. No amount, price or name | `0003_world_frames`; up/down/up in CI |

An entry is `{"tower": <company id>, "mood": MoodFact, "wall": Fact, "statement_date": Fact, "returns_record": Fact, "thesis_flag": Fact, "analysis_date": Fact}`. The statement date's value is the wall's as-of (ISO date), with the wall's source and as-of; fog when the wall is fog or has no as-of. A Masked or Asleep mood stays fog with its reason. Kept until a thinning spec. `docs/compliance/data-map.md` gains the row in T2.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/frames/latest` | none | 200 `FrameV1` | 404 "No snapshots yet"; 404 "No snapshots in sample mode" | session |
| `GET /api/frames/{day}` | `day` as `YYYY-MM-DD` | 200 `FrameV1` | 404 "No snapshot that night"; 404 sample mode as above; 422 not a date | session |

`FrameV1`: `frame_version`, `day`, `rules_version` (S401's `RulesVersion`), `entries`. `Cache-Control: private, no-cache`. Both routes join `export_openapi.py`, so the client types regenerate (S401-AC2's check). One select per read.

## Frontend and 3D

None. S105's plan reads these routes.

## Files

| File | Change |
|---|---|
| `backend/app/schemas/frame_v1.py` | new, frozen after T1 |
| `backend/app/frames/build.py` | new: `frame_day(now)`, `frame_from_world(world, day)` |
| `backend/app/frames/store.py` | new: `store_frame`, `read_frame`, `read_latest` |
| `backend/app/models/world_frames.py`, `backend/alembic/versions/0003_world_frames.py` | new |
| `backend/app/jobs/__init__.py`, `__main__.py`, `world_frame.py` | new |
| `backend/app/api/frames.py`, `backend/app/main.py` | new router, one include line |
| `docker/backend-entrypoint.sh` | the `job` branch |
| `railway.jobs.json` | new: same build, `cronSchedule`, `restartPolicyType` `NEVER`, start `job world-frame` |
| `backend/tests/statement_watch.py` | a separate `FRAME_TABLES = ("world_frames",)` joins the watched names; `WORLD_TABLES` stays the seven (its migration tests assert exactly those). Job tests (AC1, AC4, AC6) run without the watcher, since the job inserts |

Reuse: the daily frame job entry in `reuse-parts/backend/app/jobs/runs.py` lines 177 to 180 (its "not stored while demo mode is on" rule is AC7) and the history settings in `backend/app/config/settings.py` lines 144 to 149. The writer those name (`app/services/game/history.py`) is not in this repo, so it is built new.

## Dependencies

- Merged first: S401 (world answer), S402 (sample mode), S501 (moods). S105 (spec on `main`, no plan) is the later reader.
- New libraries or services: no library. One Railway cron service from the same image (rule 7: named here; sees `DATABASE_URL` only). T5 adds it to the Railway row of `docs/compliance/third-party-register.md`.
- Settings Faiz sets: the new service's config file path `/railway.jobs.json` and variable `DATABASE_URL` (reference to the Postgres service). Names only.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S403-AC1 | integration | "S403-AC1: the job stores one frame whose moods and walls match the world answer, Masked and Asleep as fog" | `seed_town`, a fixed `now` |
| S403-AC2 | unit | "S403-AC2: an entry has exactly the tower id and six facts; a wall's deciding number is dropped" | sample town world |
| S403-AC3 | unit | "S403-AC3: unmeasured facts, a fog or dateless wall's date, and Masked or Asleep moods stay fog" | sample town |
| S403-AC15 | integration, unit | "S403-AC15: a second run stores nothing and leaves the row unchanged"; "S403-AC15: only the owner's full delete removes a frame" (source scan) | SQLite |
| S403-AC5 | API, integration | "S403-AC5: a missing night answers no snapshot and is never back-filled" | rows for D-2 and D |
| S403-AC6 | integration | "S403-AC6: a failing build stores no frame and exits non-zero" | build patched to raise |
| S403-AC7 | integration, API | "S403-AC7: sample mode stores and reads no frame" | `SAMPLE_MODE` on, statement watcher |
| S403-AC8 | API | "S403-AC8: a day and the newest frame are returned in three queries or fewer" | rows, query counter |
| S403-AC9 | API | "S403-AC9: frame routes are closed when signed out" | route walk |
| S403-AC10 | API | "S403-AC10: world and frame reads write no frame" | statement watcher |
| S403-AC11 | unit | "S403-AC11: the frame day is the run's UTC date" | 21:00 30 June, 21:30 30 December |
| S403-AC12 | unit | "S403-AC12: job log lines hold day, count and outcome only, a failure its class name" | `caplog`, sample town names, an error whose message holds a name |
| S403-AC13 | unit | "S403-AC13: an empty town stores a frame with no entries" | empty inputs |
| S403-AC14 | manual | look-and-judge, `evidence.md` | the live service |

## Reviewers this plan needs

`constitution-auditor` (rules 2, 3, 7, 8, 9). No formula changes, so no `economy-checker`. `player-checker`: no screen.

## Rollback

Switch the scheduled service off in Railway, then revert the task PRs. `0003` down drops `world_frames` and its rows; nothing else reads them until S105.

## Risks and open questions

- How Railway passes a start command to an image with an `ENTRYPOINT` is not checked here. T5 checks it on the first live night (AC14).
- A cron start during a deploy may find `0003` not yet applied: that night fails and stays a gap (AC6).
- S105's plan must say whether fog in both frames counts as "equal" for the three unmeasured facts; otherwise every card answers "Can't tell yet" until S505 and S104.
