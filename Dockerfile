# The `manifests` context holds the root package.json and lockfile with the version fixed, so a version bump
# does not invalidate the install layers. `npm run compose` provides it. Plain `docker compose` falls back to the repo root.
FROM node:26.13.1-alpine3.24 AS deps
WORKDIR /app
COPY --from=manifests package.json package-lock.json .npmrc ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY web/package.json web/
COPY scripts/package.json scripts/
RUN --mount=type=cache,target=/root/.npm npm ci

FROM deps AS build
COPY tsconfig.base.json ./
COPY shared shared
COPY server server
COPY web web
RUN npm run build

# --ignore-scripts: the root `prepare` script runs husky, a dev dependency absent here.
FROM node:26.13.1-alpine3.24 AS prod-deps
WORKDIR /app
COPY --from=manifests package.json package-lock.json .npmrc ./
COPY shared/package.json shared/
COPY server/package.json server/
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts --workspace shared --workspace server --include-workspace-root=false

FROM node:26.13.1-alpine3.24 AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules node_modules
COPY --chown=node:node package.json ./
COPY --from=build --chown=node:node /app/shared/package.json shared/package.json
COPY --from=build --chown=node:node /app/shared/dist shared/dist
COPY --from=build --chown=node:node /app/server/package.json server/package.json
COPY --from=build --chown=node:node /app/server/dist server/dist
COPY --from=build --chown=node:node /app/server/drizzle server/drizzle
COPY --from=build --chown=node:node /app/web/dist web/dist
ARG APP_VERSION=dev
ARG GIT_COMMIT=unknown
ENV APP_VERSION=$APP_VERSION GIT_COMMIT=$GIT_COMMIT
USER node
# PORT comes from .env at run time; busybox wget exits non-zero on the 503 the endpoint returns when the DB is down.
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -q -O /dev/null "http://127.0.0.1:$PORT/api/health" || exit 1
CMD ["node", "server/dist/main.js"]
