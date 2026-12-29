# Set up the weekend report job on Railway

About 10 minutes, plus reading Newsweb's terms. Do this after the change that adds `railway.reports.json` is on
`main` and the game has redeployed. You add one more small service to the project you already have.
It reads your Oslo companies' yearly reports each weekend. Your towers then get real walls, and a worth range or
the reason there is none. As its last step it asks Yahoo for each company's business, such as "Consumer Staples".
Nothing here has been tried on Railway yet. Button names may differ a little.

## Before you start: Newsweb's terms

The job reads reports from Newsweb, the Oslo exchange's announcement site, by an address the site does not document.
No terms page that covers automatic reading was found. Please look for one yourself:

1. Open https://newsweb.oslobors.no and look for terms or a disclaimer, usually at the foot of the page.
2. If they forbid automatic reading, stop here and tell me. Nothing runs until you do the steps below.
3. If they allow it, or say nothing about it, whether to go on is your call.

Set up the price job first (`docs/railway-prices-job.md`) and let it run once. This job asks only about companies
that have an Oslo price symbol, and the price job finds those symbols.

## What it sends out

It sends Newsweb the short Oslo codes of your companies, a date range and announcement numbers.
It sends Yahoo the ticker symbols of the companies with a report, to ask about share splits.
It also sends Yahoo the price symbols of your held companies, Oslo or not, to ask for their business. It asks at most
once a year for one whose answer is a business the game knows. Others are asked again each run. It skips funds and any business you have picked yourself.
Both also see the server's address. It never sends quantities, cash, account names or your name.

## When it runs

| Railway (UTC) | Your clock in winter | Your clock in summer |
|---|---|---|
| Saturday 06:00 | 07:00 | 08:00 |
| Sunday 06:00 | 07:00 | 08:00 |

Sunday tries again whatever failed on Saturday. A report that was read, or refused as unusable, is not downloaded
again.
Summer time needs no change from you.

## Steps

1. railway.com → open the Mr Market project.
2. **+ Create** (or **New**) → **GitHub Repo** → `frmingest/Mr-Market`. This adds another service.
   If Railway starts a first deploy at once, let it fail: with no variables yet it can reach nothing.
3. Click the new service → **Settings**. Rename it to `mr-market-reports`.
4. **Source → Branch:** `main`. **Root Directory:** leave empty.
5. **Config-as-code → Railway Config File:** type `/railway.reports.json`.
   Do this before anything else deploys. Without it, the new service would start a second copy of the game.
6. **Variables** → **New Variable**. Add one:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | a reference to your database: type `${{` and pick `DATABASE_URL` of the Postgres service |

   Add no other variable. Do not add `SAMPLE_MODE`: the job would then fetch and store nothing.
7. Do **not** add a domain under **Networking**. The job serves no page.
8. Press **Deploy** (or **Apply changes**).
9. Back in **Settings**, check that Railway shows:
   - cron schedule `0 6 * * 6,0`;
   - start command `/app/entrypoint.sh job reports-weekly`;
   - no health check path.

You do not need to start it by hand. A start by hand does a full run on any day, but only one run a day counts.

## After the first weekend

1. Service `mr-market-reports` → open Saturday's run → **Logs**.
2. A good run shows one long line that starts like this (the date and counts are yours). The `business_` counts in
   it say how many businesses were asked for, stored and failed:

   ```
   INFO reports-weekly YYYY-MM-DD: ok, companies=N fund=N not_asked=N ...
   ```

3. Open **Metrics** and note the highest memory use during the run. One very large report can need several hundred MB.
4. Open the game. Compare one tower's wall with the company's own yearly report.
5. Send me the line, the memory number and what you saw, for `specs/407-yearly-reports/evidence.md`.

## If something is wrong

| You see | Do this |
|---|---|
| `: failed, companies=` | Every company failed, or the worth step did. Wait for Sunday's run. If that fails too, send me both lines |
| `: failed,` and one word or `no database configured` | The job could not use the database. Check step 6, then send me the line |
| `errors.` or `worth_not_judged=` above 0 | Something failed for some companies. Sunday tries again. If it stays, send me the line |
| `business_failed=` above 0 | Yahoo did not answer for some businesses. The next run asks again. You can pick one yourself on the card |
| `business_asked=` above 0 with `business_stored=0` | Yahoo gave no business the game knows, or did not answer. The next run asks again |
| `refused=` or `failed=` above 0 | Some reports could not be read. Send me the line |
| `not_asked` plus `fund` equals `companies` | No company has an Oslo price symbol yet. Check the price job first |
| The run stops with no such line | It may have run out of memory. Send me the memory number |
| Lines about `alembic` or `Uvicorn` | The start command did not apply. Switch the service off (below) and tell me |
| `sample mode is on` | Delete the `SAMPLE_MODE` variable |
| No run at all | Check step 9, then tell me |

## Switch it off

Service → **Settings** → delete the service. Stored figures stay in the database.
Once a worth range is more than 180 days old, Mr Market's mood is Masked. A wall goes
once the year it covers ended over 18 months ago.
