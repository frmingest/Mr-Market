"""Scheduled jobs, started as `python -m app.jobs <name>` (S403 plan decisions 4 and 7).

Each job is a plain function with its clock, settings and session factory passed in, so tests
run it without a scheduler. The jobs are `world-frame` and `prices-daily`; the second keeps its
retry memory in `job_runs` (S405 plan decision 3).
"""
