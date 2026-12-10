# ADR 0001 — SQLite + Drizzle instead of a server database

**Status:** accepted

## Context

KidLab is a single-family, single-container app. Expected load is a handful of
profiles and projects on a home server, with no ops team and no managed database.
The data is small (JSON file blobs of a few KB), mostly read by one process, and must
survive restarts without a migration service.

## Decision

Use `better-sqlite3` with WAL mode and Drizzle ORM over a single file at
`${DATA_DIR}/kidlab.sqlite`. The schema lives in `apps/api/src/db/schema.ts` as the
source of truth for query shapes, while `apps/api/src/db/ddl.ts` holds idempotent
`CREATE TABLE IF NOT EXISTS` statements executed on every boot.

## Consequences

- Zero external services; the whole app is a file plus a process. Backup = copy the
  data directory.
- Synchronous queries are simple and fast at this scale, but block the event loop.
- Single writer only: two replicas on one volume will hit `SQLITE_BUSY`. Scaling out
  requires a real database.
- No migration framework. Schema changes are additive DDL or a manual migration; a
  column type change needs a fresh data dir or a hand-written migration.
- DDL and Drizzle schema can drift — they are kept in sync by review, not by tooling.
