## What

<!-- What changed, in one or two sentences? -->

## Why

<!-- The problem, issue, or curriculum goal this addresses. -->

## How

<!-- The approach, and anything a reviewer should look at closely. -->

## Checklist

- [ ] `npm --prefix apps/api run typecheck` passes
- [ ] `npm --prefix apps/web run typecheck` passes
- [ ] `npm --prefix apps/api run build` passes
- [ ] `npm --prefix apps/web run build` passes
- [ ] `npm audit --omit=dev --audit-level=high` passes in both apps
- [ ] Smoke-tested a production build on a free port (not 3001)
- [ ] The API contract and sandbox rules in `docs/INVARIANTS.md` still hold
- [ ] Behaviour changes are reflected in the matching docs
      (`INVARIANTS`, `ARCHITECTURE`, `DEBUGGING`, `UI-SPEC`)
- [ ] No telemetry, analytics, external fonts, CDNs, or new runtime third-party calls
- [ ] Commits are focused and use conventional messages

## Known risks / follow-ups

<!-- Anything not covered, or deliberately left for later. Security issues belong in SECURITY.md, not here. -->
