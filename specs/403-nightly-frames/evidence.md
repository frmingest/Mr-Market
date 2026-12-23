# S403 evidence

One line per manual check: its criterion ID, the date, who looked, and what they saw. Faiz or `truth-checker` adds
each line when the check is true, never before. The coverage script counts a manual criterion as covered when any
line here names its ID, so this header names none.

## What to record after the first live night (criterion 14 of the spec)

Set the service up first: `docs/railway-nightly-job.md`. The next morning, open the service's log in Railway.
Add one line under "Lines" with:

- the criterion's full ID, as it is written in `specification.md`;
- today's date and your name;
- the night the frame is for (the date in the log line);
- the log line as printed, and the tower count;
- the time Railway shows for that line, and whether a second start logged "already stored".

The log line holds a date, a count and an outcome only. Copy no other log text here.

If there is no line, or it says `failed`, or it shows the web server starting, the check has not passed.
Write no line here; tell the main session what you saw.

## Lines
