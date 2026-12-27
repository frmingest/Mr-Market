# syntax=docker/dockerfile:1.7
# Reused from Aladdin's frontend and backend Dockerfiles; changed for Mr Market: ONE image, one service (S901 plan decision 2).
# FastAPI serves the Vite build (pages and /assets), /version, the probes and /api. There is no nginx.
#
# Build context is the REPOSITORY ROOT:
#   docker build --build-arg RAILWAY_GIT_COMMIT_SHA=<full sha> -t mr-market .
# Railway: Root Directory = repo root, config file = railway.json (it names this Dockerfile).
# The image takes no key and no API address (constitution rule 9): any value Vite reads from a VITE-prefixed variable is
# inlined into the bundle. Secrets (SESSION_SECRET, OWNER_PASSPHRASE_HASH, DATABASE_URL) are runtime settings only.
# GET /version is answered by the backend from RAILWAY_GIT_COMMIT_SHA (first 7 characters; "unknown" when unset).
# Railway sets that variable at run time too; the ENV below only makes a local `docker build` image name its commit.
#
# Railway's builder has been seen to fail resolving a build-context file that only a later stage copies ("failed to
# calculate checksum of ref ...: not found"). Here every COPY reads straight from the repository-root context, and the
# one cross-stage copy takes the build output, not a context file.

FROM node:20-alpine AS web
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Railway passes its commit as a build argument; vite.config.ts reads it from the environment (S001-AC9).
ARG RAILWAY_GIT_COMMIT_SHA
RUN npm run build

FROM python:3.12-slim AS runtime
# psycopg2-binary ships a prebuilt wheel for this base image, so no build-essential or libpq-dev is needed.
WORKDIR /app

COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend/app backend/app
COPY backend/alembic backend/alembic
COPY backend/alembic.ini backend/alembic.ini
# The Genie's question and the banned-words list its lines are checked against (S408), laid out as in the repository.
COPY backend/prompts backend/prompts
COPY docs/compliance/banned-words.txt docs/compliance/banned-words.txt
COPY --from=web /app/dist frontend/dist

RUN useradd --create-home --uid 1000 app && chown -R app:app /app
USER app

WORKDIR /app/backend

ARG RAILWAY_GIT_COMMIT_SHA
ENV RAILWAY_GIT_COMMIT_SHA=${RAILWAY_GIT_COMMIT_SHA}
ENV FRONTEND_DIST_DIR=/app/frontend/dist

# Railway (and most PaaS targets) inject PORT; default to 8000 to match local dev (see README).
ENV PORT=8000
EXPOSE 8000

COPY --chown=app:app docker/backend-entrypoint.sh /app/entrypoint.sh
ENTRYPOINT ["/app/entrypoint.sh"]
