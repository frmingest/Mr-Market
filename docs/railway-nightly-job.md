# Set up the nightly snapshot job on Railway

About 10 minutes. Do this after the change that adds `railway.jobs.json` is on `main`.
You add one small service to the project you already have. It saves one snapshot of the towers each night.
Nothing here has been tried on Railway yet. Button names may differ a little.

## When it runs

| Railway (UTC) | Your clock in winter | Your clock in summer |
|---|---|---|
| 21:00 and 21:30 | 22:00 and 22:30 | 23:00 and 23:30 |

The second start does nothing if the first one worked. Summer time needs no change from you.

## Steps

1. railway.com → open the Mr Market project.
2. **+ Create** (or **New**) → **GitHub Repo** → `frmingest/Mr-Market`. This makes a second service.
   If Railway starts a first deploy at once, let it fail: with no variables yet it can reach nothing.
3. Click the new service → **Settings**. Rename it to `mr-market-jobs`.
4. **Source → Branch:** `main`. **Root Directory:** leave empty.
5. **Config-as-code → Railway Config File:** type `/railway.jobs.json`.
   Do this before anything else deploys. Without it, the new service would start a second copy of the game.
6. **Variables** → **New Variable**. Add one:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | a reference to your database: type `${{` and pick `DATABASE_URL` of the Postgres service |

   Add no other variable. Do not add `SAMPLE_MODE`: the job would then store nothing.
7. Do **not** add a domain under **Networking**. The job serves no page.
8. Press **Deploy** (or **Apply changes**).
9. Back in **Settings**, check that Railway shows:
   - cron schedule `0,30 21 * * *`;
   - start command `/app/entrypoint.sh job world-frame`;
   - no health check path.

Do not start the job by hand during the day. The first run of a day is the snapshot that stays.

## The next morning

1. Service `mr-market-jobs` → open last night's run → **Logs**.
2. A good night shows a line like this (the date and count are yours):

   ```
   INFO world-frame YYYY-MM-DD: stored, N towers
   ```

   The 21:30 start then says `already stored, nothing changed`.
3. Write what you saw in `specs/403-nightly-frames/evidence.md`, or send the line to me and I add it.

## If something is wrong

| You see | Do this |
|---|---|
| `failed, ...` | Send me that line. That night stays empty; the next night tries again |
| Lines about `alembic` or `Uvicorn` | The start command did not apply. Switch the service off (step below) and tell me |
| `nothing stored, sample mode is on` | Delete the `SAMPLE_MODE` variable |
| No run at all | Check step 9, then tell me |

## Switch it off

Service → **Settings** → delete the service. Saved snapshots stay in the database. The game is not affected.
