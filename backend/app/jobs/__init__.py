"""Scheduled jobs, started as `python -m app.jobs <name>` (S403 plan decisions 4 and 7).

Each job is a plain function with its clock, settings and session factory passed in, so tests
run it without a scheduler. The first job is `world-frame`; the `run-due` runner and
`job_runs` (architecture section 9) come with the second job.
"""
