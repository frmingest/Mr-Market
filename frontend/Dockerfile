# syntax=docker/dockerfile:1.7
# Reused from Aladdin frontend/Dockerfile; changed for Mr Market: no key or API argument, a /version file.
# Production image for the frontend: a Vite build served as static files
# (see docs/architecture.md §10). Not used by local dev, which runs `npm run dev`
# directly (see the dev script in frontend/package.json).
#
# Build context is frontend/ itself:
#   docker build -f frontend/Dockerfile --build-arg RAILWAY_GIT_COMMIT_SHA=<full sha> -t mr-market-web frontend
# The image takes no key and no API address (constitution rule 9): any value Vite reads from a VITE-prefixed variable is inlined into the bundle.
# GET /version returns the file Vite writes at build, {"commit":"<7 chars>"}; "unknown" if the argument is unset.

FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Railway passes its commit as a build argument; vite.config.ts reads it from the environment (S001-AC9).
ARG RAILWAY_GIT_COMMIT_SHA
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html

# The nginx config is written inline with COPY <<EOF, in this Dockerfile, not as a separate file in the build
# context. Railway's builder (multi-stage Dockerfile + a custom Root Directory) has been seen to fail resolving a
# plain build-context file referenced only in a later stage ("failed to calculate checksum of ref ...: not found")
# even though the file is present in the repo. Baking the config in sidesteps that context-snapshot lookup.
#
# gzip and long-lived caching for /assets/ are set below, so the built JS and CSS are not sent uncompressed
# and are not fetched again on every visit.
COPY <<EOF /etc/nginx/templates/default.conf.template
server {
    listen \${PORT};
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/xml application/javascript application/json
        application/xml application/xml+rss image/svg+xml font/woff2;

    # The build writes version.json (vite.config.ts). An exact match: without it the SPA fallback below
    # would answer /version with index.html and status 200. Public, no cookie, never cached.
    location = /version {
        default_type application/json;
        add_header Cache-Control "no-store";
        try_files /version.json =404;
    }

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # SPA fallback — client-side routing owns every unknown path.
    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF

# Railway (and most PaaS targets) inject PORT; nginx's templating
# (docker-entrypoint.d, built into the nginx image) substitutes it into the
# listen directive at container start.
ENV PORT=8080
EXPOSE 8080
