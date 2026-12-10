# AGENTS.md — KidLab operating manual

KidLab is a self-hosted family coding playground: one container serves a React 19
SPA, a Fastify 5 JSON API, a SQLite database, and local media. Kids (Explorer tier
≈6–8, Builder tier ≈9–11) work through a 14-module, two-stage curriculum: Stage 1
(modules 1–8) is logic before syntax — statements, if/then, and·or·not, sequencing,
events, loops, variables — unplugged and as declarative puzzles; Stage 2 moves into
real HTML/CSS/JS, games, debugging and AI. They edit projects in the browser, run
JavaScript or Python in a sandbox, and ask a mentor for hints. There is no telemetry, no analytics, no CDN, and no outbound call unless
the operator configures an OpenAI-compatible LLM.

Architecture map:

```
apps/api     Fastify 5 + Drizzle ORM + better-sqlite3. Routes, sandbox, mentor, agent.
apps/web     React 19 + Vite 6 + Tailwind 3 + hand-rolled shadcn/ui primitives.
docker/      Dockerfile (3 stages), docker-compose.yml, .env.example.
data/        Runtime only: ${DATA_DIR}/kidlab.sqlite + ${DATA_DIR}/media. Not in git.
```

Read before changing code: `docs/ARCHITECTURE.md` (module map, schema, routes),
`docs/INVARIANTS.md` (numbered rules you must not break), `docs/DEBUGGING.md`
(symptom → fix), `docs/SECURITY.md` (trust boundaries), `docs/UI-SPEC.md` (frontend
design language), `docs/decisions/` (ADRs).

## Commands

```bash
# install (each app has its own lockfile; there are NO npm workspaces)
npm --prefix apps/api install
npm --prefix apps/web install
# or the root convenience scripts
npm run api:install && npm run web:install

# dev — two terminals
npm --prefix apps/api run dev     # tsx watch, API on :3000
npm --prefix apps/web run dev     # Vite on :5173, proxies /api and /media to :3000

# build / typecheck
npm --prefix apps/api run build          # tsc -> apps/api/dist
npm --prefix apps/web run build          # tsc --noEmit && vite build -> apps/web/dist
npm --prefix apps/api run typecheck      # tsc --noEmit
npm --prefix apps/web run typecheck      # tsc --noEmit

# api in production mode locally
cd apps/api && npm run build && DATA_DIR=./data PORT=3000 NODE_ENV=production node dist/index.js

# docker
npm run docker:build                     # docker build -f docker/Dockerfile -t kidlab:local .
npm run docker:up                        # docker compose -f docker/docker-compose.yml up --build
```

`KIDLAB_API_TARGET` overrides the Vite dev proxy target (default
`http://localhost:3000`); see `apps/web/vite.config.ts`.

## Verify (definition of done)

A change is done only when all of these pass:

1. `npm --prefix apps/api run typecheck` — clean.
2. `npm --prefix apps/web run typecheck` — clean (strict, noUnusedLocals).
3. `npm --prefix apps/api run build && npm --prefix apps/web run build` — both succeed.
4. Live smoke on a **free port** (never 3001 — the Orchestrator daemon owns it):
   ```bash
   DATA_DIR=$(mktemp -d) PORT=3100 NODE_ENV=production node apps/api/dist/index.js
   curl -fsS localhost:3100/api/health          # {"status":"ok",...}
   curl -fsS localhost:3100/api/config          # needsSetup:true on a fresh DB
   # create the parent account, then use the session cookie:
   curl -fsS -c /tmp/kidlab.jar -X POST localhost:3100/api/setup \
     -H 'Content-Type: application/json' -d '{"parentPassword":"blue-frog-jumps"}'
   curl -fsS -b /tmp/kidlab.jar localhost:3100/api/profiles        # []
   curl -fsS 'localhost:3100/api/lessons?tier=explorer' | head -c 300
   curl -fsS 'localhost:3100/api/challenges?tier=builder' | head -c 300
   ```
   With `apps/web/dist` present, `curl -fsS localhost:3100/ | head -c 200` must return
   the SPA shell, and `curl -fsS localhost:3100/learn` must fall back to `index.html`.
5. `npm audit --omit=dev` in both apps: no new advisories beyond what is recorded in
   the commit history. Do not introduce a dependency to silence one.

Do not claim a fix without the command output that proves it.

## File ownership (parallel workers)

Partition by path so two workers never edit the same file:

| Owner | Paths |
| --- | --- |
| API worker | `apps/api/**` (routes, lib, db, data/curriculum.ts, tsconfig) |
| Web worker | `apps/web/**` (pages, components, contexts, lib, css, tailwind config) |
| Platform/docs worker | `docker/**`, `docs/**`, `AGENTS.md`, `README.md`, root `package.json`, `.env.example`, `.dockerignore` |

Shared contracts (`apps/web/src/lib/api.ts` types ↔ `apps/api/src/routes/*`) are a
hotspot: change the server shape first, then the client in the same commit, or hand
the other side an explicit spec. Never edit both apps and docker in one branch while
another worker owns one of them.

## Agent conventions

- Do not `git push`, open a PR, or tag unless a human explicitly asks. Commit locally.
- Keep commits focused; conventional commit messages (`fix(api): …`, `feat(web): …`).
- Preserve the API contract. `{html,css,js}` in, `{reply,provider,usage,logId}` out,
  agent stages `plan|diff|test` — see `docs/INVARIANTS.md` INV-1.
- Never weaken the sandbox: no `allow-same-origin`, no shell, no inherited env, no
  Docker socket. If a feature seems to need it, stop and ask.
- Never add telemetry, analytics, external fonts, CDNs, or runtime third-party calls.
- Lockfiles are authoritative. Run `npm ci` in each app after a dependency change; if
  it fails, fix the lockfile rather than deleting it. `.npmrc` sets `package-lock=true`
  in both apps on purpose.
- Do not commit `data/`, `*.sqlite*`, `.env`, or `node_modules/`.
- Leave running dev servers alone; do not kill processes you did not start.
- When behaviour changes, update the matching doc (`INVARIANTS`, `ARCHITECTURE`,
  `DEBUGGING`, `UI-SPEC`) in the same change.
