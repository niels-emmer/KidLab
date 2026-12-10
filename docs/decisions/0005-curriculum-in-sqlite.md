# ADR 0005 — Seed the curriculum into SQLite instead of shipping Markdown files

**Status:** accepted

## Context

The curriculum (19 lessons, 34 challenges) is authored content: Markdown,
starter code, diagrams, hints, and automated checks. Parents can add and edit lessons.
Options were: read Markdown from disk at request time, or seed rows into the database.

## Decision

Define the curriculum as typed seeds in `apps/api/src/data/` — the Stage 0
`precode-curriculum.ts`, the `htmllab-curriculum.ts` bridge, the Stage 1
`logic-curriculum.ts`, and the Stage 2 `curriculum.ts` — and insert
them into `lessons` / `challenges` on first boot, guarded by the `settings.seeded_v1`
sentinel and `ON CONFLICT DO NOTHING`. Parents edit rows through `POST/PUT/DELETE
/api/lessons`; challenges are read-only from the API (no write route).

## Consequences

- One storage mechanism for authored and parent-created content; no file-watching,
  no path handling, no read-only mount.
- The seed is one-shot: editing `curriculum.ts` does not update an existing DB. Dev
  resets by deleting the data dir; production needs an explicit migration (documented
  in `docs/DEBUGGING.md` §12).
- Checks and hints are JSON columns, so the deterministic checker engine
  (`apps/api/src/lib/checks.ts`) works the same for seeded and custom content.
- Curriculum changes are code changes and go through review.
