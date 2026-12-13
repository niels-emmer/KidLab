# AGENTS.md — KidLab operating manual

KidLab is a self-hosted family coding playground: one container serves a React 19
SPA, a Fastify 5 JSON API, a SQLite database, and local media. Kids (Explorer tier
≈6–8, Builder tier ≈9–11) work through **Road to Coding**: six chapters, 19
lessons, 26 gating exercises and 34 challenges. The early lessons are unplugged
and no-typing (turtle, rule-builder, sequence, page boxes); later lessons move
into real HTML/CSS/JS, games, debugging and AI. Four learning-flow sandboxes —
Turtle Studio, Step Sequencer, Rule Playground and Page Builder — sit inside a
20-template Studio. Completed chapters award statuses and printable certificates,
and lesson Q&A is server-capped. There is no telemetry, no analytics, no CDN, and
no outbound call unless the operator configures an OpenAI-compatible LLM or SMTP.

Architecture map:

```
apps/api     Fastify 5 + Drizzle ORM + better-sqlite3. Routes, sandbox, mentor, agent.
apps/web     React 19 + Vite 6 + Tailwind 3 + hand-rolled shadcn/ui primitives. Studio: 20 templates.
site/        GitHub Pages showcase: one page, relative assets, dark app palette.
docker/      Dockerfile (3 stages), docker-compose.yml, .env.example.
data/        Runtime only: ${DATA_DIR}/kidlab.sqlite + ${DATA_DIR}/media. Not in git.
.github/workflows/pages.yml  Deploy site/ to Pages on site/** changes.
```

Start at `docs/README.md` (what each doc owns). Read before changing code:
`docs/ARCHITECTURE.md` (module map, schema, routes),
`docs/INVARIANTS.md` (numbered rules you must not break), `docs/DEBUGGING.md`
(symptom → fix), `docs/DEPLOY.md` (home-server topology, backup, release),
`docs/SECURITY.md` (trust boundaries), `docs/UI-SPEC.md` (frontend design
language), `docs/ROADMAP.md` (current state and future work),
`docs/ROAD-ART.md` (Paper Path art registry), `docs/decisions/` (ADRs).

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
npm run docker:up                        # local/demo compose: publishes 3000, bind-mounts docker/data
docker compose -f docker/docker-compose.homeserver.yml up -d --build
                                         # production: proxy-net, no host port, kidlab-data volume
```

`KIDLAB_API_TARGET` overrides the Vite dev proxy target (default
`http://localhost:3000`); see `apps/web/vite.config.ts`.

## Environment and settings

**No `.env` is required.** Both compose files make their env files optional and
run on defaults. Infrastructure knobs are `KIDLAB_PORT`, `KIDLAB_DATA`,
`PROXY_NETWORK`, `KIDLAB_VOLUME` and `KIDLAB_IMAGE`; a repo-root `.env` (or
`docker/.env`) is an optional override. The installers write one only for proxy
mode and create the external data volume.

Only these are environment-only and read at startup: `PORT`, `DATA_DIR`,
`NODE_ENV`, `WEB_ORIGIN`, `WEB_DIST`, `APP_VERSION`. Everything else — LLM base
URL/key/model, SMTP, `APP_URL`, session TTL/secure cookie, `TRUST_PROXY`,
demo-seed flag, sandbox caps and run/mentor rate limits — can also be set in
**Grown-ups → Settings**. A value in `settings.runtime_config` wins over `.env`
per field and applies on the next request; `TRUST_PROXY` and the demo flag need a
restart. Secrets are write-only (`apiKeySet`/`passSet`, never the value). See
INV-19, INV-22, INV-23 and `docs/DEPLOY.md`. Never put a secret in a doc, commit,
or prompt.

A fresh database prints `KIDLAB FIRST-RUN SETUP TOKEN: …` once per boot while
setup is pending. `POST /api/setup` requires `{setupToken,parentPassword}`; the
token is cleared after setup. `SETUP_TOKEN` pins it for headless installs. Never
return it from an API or render it in the UI (INV-22).

## Verify (definition of done)

A change is done only when all of these pass:

1. `npm --prefix apps/api run typecheck` — clean.
2. `npm --prefix apps/web run typecheck` — clean (strict, noUnusedLocals).
3. `npm --prefix apps/api run build && npm --prefix apps/web run build` — both succeed.
4. Content and contract gates:
   - `npm --prefix apps/api run check:content`
   - `npm --prefix apps/api run check:road`
   - `npm --prefix apps/web run check:art`
   - `npm --prefix apps/web run check:templates`
   - `npm --prefix apps/web run check:flow`
   - `npm --prefix apps/web run check:button-shadow`
5. Tests: `npm --prefix apps/api run test` and `npm --prefix apps/web run test`.
6. Header regression: `npm --prefix apps/web run check:header` after both builds.
   It needs a Chrome binary, so it runs locally, not in the CI job.
7. Live smoke on a **free port** (never 3001 — the Orchestrator daemon owns it):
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
8. `npm audit --omit=dev` in both apps: no new advisories beyond what is recorded in
   the commit history. Do not introduce a dependency to silence one.

Do not claim a fix without the command output that proves it.

## Evidence rules (learned the hard way)

1. **Verify compiled output, not class names.** Tailwind `shadow-[var(--x)]`
   compiles as a shadow *colour* and emits no box-shadow; assert the built CSS.
   `check:button-shadow` is the pattern.
2. **Prove seed/schema changes twice.** Use a fresh DB and a real prior-version DB,
   and record before/after counts for profiles, events, points, progress,
   certificates and `content_revision`. Only the intended field should move.
3. **One source for derived state.** Road, status, certificates and parent stats
   share helpers; never duplicate chapter-complete logic. Count legacy and current
   event kinds (`lesson` + `lesson_mastered`).
4. **Docs must be code-true.** No “never reaches the browser” or “official” claim
   without checking the payload/route. Grading stays server-side.
5. **Screenshots.** 1440×900 @ 2x, light + dark, demo data only, viewport captures
   (a fixed nav in a full-page stitch misleads). Every referenced file exists and
   every file is referenced.
6. **Cutovers are explicit.** Persisted marker vs evidence timestamp, never call
   order; test both a grandfathered and a post-cutover profile.
7. **Release safety.** Backup + integrity + pre/post counts; keep the prior image;
   tag the merged commit; keep root/apps/`APP_VERSION` aligned.
8. **Pages can lose an artifact.** Retry the workflow, then verify the live URL and
   assets, not just the run status.

## File ownership (parallel workers)

Partition by path so two workers never edit the same file:

| Owner | Paths |
| --- | --- |
| API worker | `apps/api/**` (routes, lib, db, data/curriculum.ts, tsconfig) |
| Web worker | `apps/web/**` (pages, components, contexts, lib, css, tailwind config) |
| Platform/docs worker | `docker/**`, `docs/**`, `site/**`, `.github/workflows/**`, `AGENTS.md`, `README.md`, root `package.json`, `.env.example`, `.dockerignore` |

Shared contracts (`apps/web/src/lib/api.ts` types ↔ `apps/api/src/routes/*`) are a
hotspot: change the server shape first, then the client in the same commit, or hand
the other side an explicit spec. Never edit both apps and docker in one branch while
another worker owns one of them.

## Agent conventions

- Do not `git push`, open a PR, or tag unless a human explicitly asks. Commit locally.
- Native review must run on the final head. An earlier approval does not cover later
  commits; request a re-review after a push.
- Merging needs the human's explicit go. A review approval is internal, not a
  GitHub approval; do not merge on review alone.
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
