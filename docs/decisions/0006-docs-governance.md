# ADR 0006 — Treat docs as executable governance, not prose

**Status:** accepted

## Context

The app has non-obvious safety properties (sandbox attributes, empty-env runner, no
telemetry, parent-role session). These are easy to break silently because nothing
fails loudly when an invariant is violated. The codebase is also worked on by
parallel agents and humans who need one authoritative operating manual.

## Decision

Keep a small, imperative documentation set at the repo root and in `docs/`:
`AGENTS.md` (commands, definition of done, file ownership), `INVARIANTS.md` (numbered
rules with rationale and location), `ARCHITECTURE.md`, `DEPLOY.md`, `DEBUGGING.md`,
`SECURITY.md`, `UI-SPEC.md`, and short ADRs here. Every invariant names the file that implements it so
a reviewer can verify the claim. Docs are excluded from the Docker image
(`.dockerignore` ignores `*.md` except `README.md`), so they cost nothing at runtime.

## Consequences

- A change that alters behaviour must update the matching doc in the same commit.
- Reviewers can point at a rule number (e.g. "this breaks INV-3") instead of arguing.
- Docs can drift; the mitigation is that each claim cites a path and the verification
  section in `AGENTS.md` is runnable.
- Not a substitute for tests — invariants describe intent, tests (when added) enforce it.
