# ADR 0003 — One container, no npm workspaces

**Status:** accepted

## Context

There are two apps (`apps/api`, `apps/web`) with different runtimes: the API is
compiled CommonJS with a native module (`better-sqlite3`), the web app is a Vite ESM
bundle. A monorepo tool (workspaces, Turborepo, Nx) would add tooling and hoisting
rules for a two-package repo.

## Decision

Keep two independent `package.json` files, each with its own committed lockfile and
`.npmrc`. The root `package.json` has convenience scripts only (`api:build`,
`web:dev`, `docker:build`, …). Ship one image: a three-stage Dockerfile builds the
SPA, builds the API, then copies pruned `node_modules` + `dist` + `apps/web/dist`
into a `node:22-bookworm-slim` runtime that runs as `USER node`.

## Consequences

- `npm ci` works per app with no hoisting surprises; the native module is built in the
  builder stage where `python3 make g++` exist.
- No shared code package; types are duplicated between `apps/web/src/lib/api.ts` and
  the server routes, which is a documented contract hotspot (`AGENTS.md`).
- Docker layers are simple and cacheable per app.
- Cross-app type checking is manual; the API contract is enforced by review and
  `docs/INVARIANTS.md` INV-1, not by the compiler.
