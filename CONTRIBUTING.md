# Contributing to KidLab

Thanks for helping make a local, ad-free coding playground for kids. This is a
small project with a deliberately narrow scope: **self-hosted, offline-first, no
telemetry, no third-party runtime calls.**

## Before you start

- Read [AGENTS.md](AGENTS.md) — the operating manual (commands, definition of
  done, file ownership).
- Read [docs/INVARIANTS.md](docs/INVARIANTS.md) — numbered rules you must not
  break (sandbox, runner, API contract shapes, data locations).
- For curriculum work, read [docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md).
- For UI work, read [docs/UI-SPEC.md](docs/UI-SPEC.md).

## Development setup

There are **no npm workspaces**; each app has its own lockfile.

```bash
npm --prefix apps/api install
npm --prefix apps/web install

# Terminal 1 — API on :3000
npm --prefix apps/api run dev

# Terminal 2 — Vite on :5173 (proxies /api and /media to :3000)
npm --prefix apps/web run dev
```

## Checks before opening a PR

A change is done only when all of these pass:

```bash
npm --prefix apps/api run typecheck
npm --prefix apps/web run typecheck
npm --prefix apps/api run build
npm --prefix apps/web run build
npm audit --omit=dev --audit-level=high   # in both apps
```

Then smoke-test a production build on a free port (never 3001 — the Orchestrator
daemon owns it):

```bash
DATA_DIR=$(mktemp -d) PORT=3100 NODE_ENV=production node apps/api/dist/index.js
curl -fsS localhost:3100/api/health
curl -fsS localhost:3100/api/profiles
```

Mention the commands you ran in the PR description.

## Conventions

- **Keep changes scoped.** No drive-by refactors, no new dependencies for a single
  utility function, no telemetry, analytics, external fonts, or CDNs.
- **Preserve the API contract.** `{html,css,js}` in, `{reply,provider,usage,logId}`
  out; agent stages are `plan` / `diff` / `test`. See `docs/INVARIANTS.md`.
- **Never weaken the sandbox.** No `allow-same-origin`, no shell, no inherited
  environment, no Docker socket. If a feature seems to need it, stop and ask.
- **Lockfiles are authoritative.** If you change a dependency, update the lockfile
  in the same change; do not delete it.
- **Commit style:** conventional commits (`fix(api): …`, `feat(web): …`,
  `docs: …`). Keep commits focused.
- **Docs move with code.** When behaviour changes, update the matching doc
  (`INVARIANTS`, `ARCHITECTURE`, `DEBUGGING`, `UI-SPEC`) in the same change.
- **Kid-safe copy and UI.** Large touch targets, plain language, no dark patterns,
  no timers or scores that shame.

## Pull requests

- Branch from `main`, keep the diff focused, and fill in the PR template.
- CI runs typecheck, build, and a dependency audit. Keep it green.
- Describe what changed, why, how you verified it, and any known risk.
- By contributing you agree your work is licensed under the [MIT License](LICENSE).
- Releases and deployment are maintainer steps; see [docs/DEPLOY.md](docs/DEPLOY.md)
  for the home-server topology and release flow.

## Security issues

Do **not** open a public issue. Follow [SECURITY.md](SECURITY.md) and use GitHub's
private vulnerability reporting.

## Code of conduct

Participation is covered by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Be kind;
this project exists for children.
