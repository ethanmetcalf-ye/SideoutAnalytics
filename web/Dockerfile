# Build from the repo root, because the Caddyfile lives in deploy/:
#   docker build -f web/Dockerfile .
FROM node:24-slim AS build
WORKDIR /web
# dependencies first, so a source change reuses the installed layer
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web ./
RUN npm run build

FROM caddy:2.11.9
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /web/dist /srv
