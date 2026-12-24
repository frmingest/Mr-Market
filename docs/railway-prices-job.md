# Set up the weekday price job on Railway

About 10 minutes. Do this after the change that adds `railway.prices.json` is on `main` and the game has redeployed.
You add one more small service to the project you already have. It fetches one price per company each weekday.
Nothing here has been tried on Railway yet. Button names may differ a little.

## What it sends out

It sends Yahoo the ticker symbols of the companies you hold or follow, and the currency pairs, such as `USDNOK=X`.
At 18:30 it also sends the ISIN of each held company that has no price symbol yet, to look one up.
Yahoo also sees the server's address. It never sends quantities, cash, account names or your name.

## When it runs

Railway starts it three times a day. Only the starts at 18:30 and 19:30 Oslo time may fetch.

| Railway (UTC) | Your clock in winter | Your clock in summer |
|---|---|---|
| 16:30 | 17:30, does nothing | 18:30, the run |
| 17:30 | 18:30, the run | 19:30, the retry |
| 18:30 | 19:30, the retry | 20:30, does nothing |

The retry fetches only if the 18:30 run found Yahoo down or rate-limiting.
Saturdays and Sundays do nothing. The summer and winter clock changes need nothing from you.

## Steps

1. railway.com → open the Mr Market project.
2. **+ Create** (or **New**) → **GitHub Repo** → `frmingest/Mr-Market`. This adds another service.
   If Railway starts a first deploy at once, let it fail: with no variables yet it can reach nothing.
3. Click the new service → **Settings**. Rename it to `mr-market-prices`.
4. **Source → Branch:** `main`. **Root Directory:** leave empty.
5. **Config-as-code → Railway Config File:** type `/railway.prices.json`.
   Do this before anything else deploys. Without it, the new service would start a second copy of the game.
6. **Variables** → **New Variable**. Add one:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | a reference to your database: type `${{` and pick `DATABASE_URL` of the Postgres service |

   Add no other variable. Do not add `SAMPLE_MODE`: the job would then fetch and store nothing.
7. Do **not** add a domain under **Networking**. The job serves no page.
8. Press **Deploy** (or **Apply changes**).
9. Back in **Settings**, check that Railway shows:
   - cron schedule `30 16,17,18 * * *`;
   - start command `/app/entrypoint.sh job prices-daily`;
   - no health check path.

Do not start the job by hand. A start in the 18:00 hour, Oslo time, on a weekday counts as that day's run. A start in the 19:00 hour runs only to retry after an outage on a weekday.

## After the first weekday

1. Upload your holdings in the game first, if you have not. With nothing held or followed, the job has nothing to price.
2. Service `mr-market-prices` → open that evening's 18:30 run → **Logs**.
3. A good run shows one long line that starts like this (the date and counts are yours):

   ```
   INFO prices-daily YYYY-MM-DD slot 1: ok, companies=N followed=N no_symbol=N priced=N ...
   ```

4. The other two starts say `no run`.
5. Open the game. Check prices, trading dates and sizes. Send me what you saw, for
   `specs/405-weekday-prices/evidence.md`.

## If something is wrong

| You see | Do this |
|---|---|
| `slot 1: outage` | Wait for the 19:30 retry. If that fails too, send me both lines |
| `failed, ...` | Send me that line. It is not retried that day |
| `no_symbol` or `unknown` above 0 | Some companies got no price. Send me the line |
| Lines about `alembic` or `Uvicorn` | The start command did not apply. Switch the service off (below) and tell me |
| `sample mode is on` | Delete the `SAMPLE_MODE` variable |
| No run at all | Check step 9, then tell me |

## Switch it off

Service → **Settings** → delete the service. Stored prices stay in the database.
The towers fall asleep once their price is more than 5 days old.
