#!/bin/sh
# Web service: runs pending Alembic migrations, then starts the API server (see
# docs/architecture.md §10).
# Cron service: `job <name>` runs one job and exits with its code; it never migrates (§9).
# `alembic upgrade head` is idempotent — safe to run on every container
# start, including scale-out to multiple instances.
# --no-proxy-headers: uvicorn must not rewrite the client address from X-Forwarded-For. The app reads that header
# itself, TRUSTED_PROXY_HOPS entries from the right (S901 plan decision 8), and falls back to the peer.
set -e

# A cron service's start command names this script (railway.jobs.json). If the host appends that
# command to the image's ENTRYPOINT instead of replacing it, the path arrives as the first argument.
if [ "${1:-}" = "$0" ]; then
  shift
fi
if [ "${1:-}" = "job" ]; then
  exec python -m app.jobs "${2:-}"
fi

alembic upgrade head
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --no-proxy-headers
