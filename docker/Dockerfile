# syntax=docker/dockerfile:1

# --------------------------------------------------------------------------
# Stage 1 — build the React SPA (apps/web, owned by the web worker)
# --------------------------------------------------------------------------
FROM node:22-bookworm-slim AS web-builder
WORKDIR /app
# Copy source first (node_modules/dist are excluded by .dockerignore).
COPY apps/web ./apps/web
RUN cd apps/web && (npm ci || npm install) && npm run build

# --------------------------------------------------------------------------
# Stage 2 — build the API (apps/api)
# --------------------------------------------------------------------------
FROM node:22-bookworm-slim AS api-builder
# Build tools so better-sqlite3 can compile if no prebuilt binary matches.
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY apps/api ./apps/api
RUN cd apps/api && (npm ci || npm install) && npm run build && npm prune --production

# --------------------------------------------------------------------------
# Stage 3 — runtime
# --------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# API runtime: pruned node_modules + compiled dist.
COPY --from=api-builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=api-builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=api-builder /app/apps/api/dist ./apps/api/dist

# Built SPA, served at / by the API process.
COPY --from=web-builder /app/apps/web/dist ./apps/web/dist

# Data volume (SQLite + media). Chown so the non-root user can write.
RUN mkdir -p /data && chown -R node:node /data /app

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/api/dist/index.js"]
