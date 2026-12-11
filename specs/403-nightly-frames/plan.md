# S403 plan: One saved snapshot of every tower, each night

| | |
|---|---|
| Spec | `specs/403-nightly-frames/specification.md`, rev 1 |
| Spec issue | #201 |

## In plain words

A small nightly command builds the world exactly as the game does, keeps only moods, walls and report dates, and saves that as one row for the night. A second Railway service, from the same image, starts it at 21:00 and 21:30 UTC; the second start does nothing if the first worked. Two read addresses give one night, or the newest. The biggest risk is how Railway starts a command in our image; we check it on the first live night. To undo: switch the scheduled service off and revert; stored rows harm nothing.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | One row per night, `world_frames`, the entries as one JSON payload, unique on `day` | A row per tower per night | Architecture section 5 names this table; a read is one row; the unique day makes "once a night" a database fact | 8 |
| 2 | The job calls `RealSource(session, today=lambda: day).inputs()` and `build_world`, then a pure `frame_from_world(world, day)` keeps the six facts | A second builder that reads tables | One rule path: a frame cannot disagree with the world answer (AC1) | 1, 2, 8 |
| 3 | `frame_v1` reuses S401's `Fact` and `MoodFact` models; the three unmeasured facts are `Fact(value=None, reason="Not measured yet")` | Leave them out until measured | A fixed shape, frozen once (rule 3); fog keeps unknown visible (AC3) | 2, 3 |
| 4 | A command `python -m app.jobs world-frame`; Railway cron `0,30 21 * * *` on a second service built from the root `Dockerfile` | The `run-due` runner and `job_runs` (architecture section 9); a GitHub Actions schedule | Railway cron is UTC, at least 5 minutes apart, may slip a few minutes, and skips a start while one runs ([docs](https://docs.railway.com/reference/cron-jobs)). Two starts cover a skipped one. The runner comes with the second job | 7 |
| 5 | Frame day is the UTC date at the run; no time-zone library | `zoneinfo` with Europe/Oslo | 21:00 to 21:59 UTC is Oslo's same date in summer and winter; no new dependency (rule 7) | 7 |
| 6 | Insert only. A duplicate day is caught as an integrity error and logged as "already stored" | Check, then insert | Two starts can race; the unique key decides (AC4) | 8 |
| 7 | The entrypoint gains one branch: `job <name>` skips migrations and runs `python -m app.jobs <name>` | A second Dockerfile | Same image; the job never migrates (architecture section 9) | 7, 8 |
| 8 | No pruning: `retention_v1.py` stays unused | Turn on retention now | About 11,000 small entries a year; deleting needs its own spec and `confirm=true` thinking | 8 |

## Data

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `world_frames`: `id`, `day` (date, unique), `frame_version`, `world_rules_version`, `mood_version`, `built_at` (UTC timestamp), `payload` (JSON: list of entries) | new | Yes: derived tiers, moods and dates of real holdings. No amount, price or name | `0003_world_frames`; up/down/up in CI |

An entry is `{"tower": <company id>, "mood": MoodFact, "wall": Fact, "statement_date": Fact, "returns_record": Fact, "thesis_flag": Fact, "analysis_date": Fact}`. The statement date is known with the wall's source and as-of, or fog with the wall's reason. Kept until a thinning spec. `docs/compliance/data-map.md` gains the row in T2.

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
| `backend/tests/statement_watch.py` | also watches `world_frames` |

Reuse: Aladdin's nightly frame idea, through `backend/app/config/settings.py` lines 144 to 148 (a frame per day, one hour after inputs) and `backend/app/engine/tables/retention_v1.py`; no Aladdin frame code is in `reuse-parts/`.

## Dependencies

- Merged first: S401 (world answer), S501 (moods), S105 (#180, on `main`).
- New libraries or services: no library. One Railway cron service from the same image (rule 7: named here; sees `DATABASE_URL` only).
- Settings Faiz sets: the new service's config file path `/railway.jobs.json` and variable `DATABASE_URL` (reference to the Postgres service). Names only.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S403-AC1 | integration | "S403-AC1: the job stores one frame whose moods and walls match the world answer" | `seed_town`, a fixed `now` |
| S403-AC2 | unit | "S403-AC2: an entry has exactly the tower id and six facts" | sample town world |
| S403-AC3 | unit | "S403-AC3: unmeasured facts and an unsurveyed wall's date are fog" | sample town |
| S403-AC4 | integration, unit | "S403-AC4: a second run stores nothing and leaves the row unchanged"; "S403-AC4: no update or delete names world_frames" (source scan) | SQLite |
| S403-AC5 | API, integration | "S403-AC5: a missing night answers no snapshot and is never back-filled" | rows for D-2 and D |
| S403-AC6 | integration | "S403-AC6: a failing build stores no frame and exits non-zero" | build patched to raise |
| S403-AC7 | integration, API | "S403-AC7: sample mode stores and reads no frame" | `SAMPLE_MODE` on, statement watcher |
| S403-AC8 | API | "S403-AC8: a day and the newest frame are returned in three queries or fewer" | rows, query counter |
| S403-AC9 | API | "S403-AC9: frame routes are closed when signed out" | route walk |
| S403-AC10 | API | "S403-AC10: world and frame reads write no frame" | statement watcher |
| S403-AC11 | unit | "S403-AC11: the frame day is the run's UTC date" | 21:00 30 June, 21:30 30 December |
| S403-AC12 | unit | "S403-AC12: job log lines hold day, count and outcome only" | `caplog`, sample town names |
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
