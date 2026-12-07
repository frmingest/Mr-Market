#!/bin/sh
# Runs pending Alembic migrations, then starts the API server (see
# docs/architecture.md §4).
# `alembic upgrade head` is idempotent — safe to run on every container
# start, including scale-out to multiple instances.
# --no-proxy-headers: uvicorn must not rewrite the client address from X-Forwarded-For. The app reads that header
# itself, TRUSTED_PROXY_HOPS entries from the right (S901 plan decision 8), and falls back to the peer.
set -e

alembic upgrade head
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --no-proxy-headers
