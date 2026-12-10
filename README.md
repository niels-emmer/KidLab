# KidLab

KidLab is a **self-hosted family coding & AI playground**. It is a single
container that serves a React app, a Fastify API, and a SQLite database — with
zero telemetry, zero analytics, and no third-party calls unless *you* configure
an OpenAI-compatible LLM.

Kids follow a **14-module, two-stage curriculum**. Stage 1 (modules 1–8) is
logic *before* syntax: statements, if/then, if/else, and·or·not, sequencing,
events, loops and variables — unplugged and as puzzles, with no markup at all.
Stage 2 then moves into real code: a first screen, a first game, debugging, how
AI learns, prompt engineering, and an agentic build. Kids edit real projects in
the browser, run JavaScript/Python in a sandbox, and ask a mentor for hints that
never dump the full answer. Parents gate settings behind a PIN.

```
┌──────────────────────────────────────────────┐
│  :3000                                       │
│  ├─ /            React SPA (static)           │
│  ├─ /api/*       Fastify JSON API             │
│  └─ /media/*     local videos (HTTP Range)    │
│                                              │
│  DATA_DIR=/data                              │
│  ├─ kidlab.sqlite                            │
│  └─ media/                                   │
└──────────────────────────────────────────────┘
```

---

## Documentation

Start with **[AGENTS.md](AGENTS.md)** — the operating manual: commands, the
definition of done, and file ownership for parallel work.

- [docs/PLAN.md](docs/PLAN.md) — curriculum state: every module, what is built,
  what is next.
- [docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md) — authoring rules for lessons and
  puzzles (seeding and revisions, constraints, check traps, verification).
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — module map, DB schema, API routes,
  startup/seed, Docker and volume layout.
- [docs/INVARIANTS.md](docs/INVARIANTS.md) — numbered, testable rules (sandbox, runner,
  contract shapes, data locations) with where each lives in code.
- [docs/DEBUGGING.md](docs/DEBUGGING.md) — symptom → cause → command → fix.
- [docs/SECURITY.md](docs/SECURITY.md) — trust boundaries, threats, mitigations, and
  honest residual risks.
- [docs/UI-SPEC.md](docs/UI-SPEC.md) — kid-friendly UI refresh spec (tokens, components,
  page-by-page redesign, accessibility, guardrails).
- [docs/decisions/](docs/decisions/) — short ADRs for the load-bearing choices.

---

## Quick start (Docker)

```bash
cp docker/.env.example docker/.env
# Optional: edit docker/.env to add an LLM key/model.

# On Linux, the bind-mounted data dir must be writable by the container's
# non-root user (UID 1000). On macOS/Windows Docker Desktop this is automatic.
mkdir -p docker/data
sudo chown -R 1000:1000 docker/data   # Linux only

docker compose -f docker/docker-compose.yml up --build
```

Open **http://localhost:3000**.

`docker/.env.example` sets `SEED_DEMO_PROFILES=true`, so the first open shows the
Alex/Sam demo profiles. For a real family install, set it to `false` and the
first-run wizard appears instead: create a parent PIN, add 1–4 kids, and you land
on Home.

The image builds `apps/web`, builds `apps/api`, prunes dev dependencies, installs
`python3` in the runtime, and runs as the non-root `node` user. The healthcheck
(`GET /api/health`) reports container health.

> Never mount `/var/run/docker.sock` into this container. The sandbox is a
> teaching tool, not a hardened multi-tenant jail.

---

## Local development

Two processes: the API and the Vite dev server.

```bash
# Terminal 1 — API (defaults to ./data relative to apps/api)
cd apps/api
npm install
npm run dev                 # tsx watch; listens on :3000

# Terminal 2 — web
cd apps/web
npm install
npm run dev                 # Vite on :5173
```

In development the API allows CORS from `http://localhost:5173`
(`WEB_ORIGIN`). In production CORS is disabled (same origin).

Build and run the API in production mode locally:

```bash
cd apps/api && npm install && npm run build
DATA_DIR=./data PORT=3000 NODE_ENV=production node dist/index.js
```

The API serves `apps/web/dist` at `/` when it exists (SPA fallback for client
routes), and never intercepts `/api/*`.

---

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DATA_DIR` | `./data` (`/data` in Docker) | SQLite + media location |
| `NODE_ENV` | `development` | `production` disables CORS |
| `LLM_BASE_URL` | *(empty)* | OpenAI-compatible base, e.g. `http://127.0.0.1:11434/v1` |
| `LLM_API_KEY` | *(empty)* | API key. **Required** for LLM mode (dummy value for Ollama) |
| `LLM_MODEL` | *(empty)* | Model id, e.g. `llama3.1` or `gpt-4o-mini` |
| `PARENT_PIN` | *(empty)* | First-boot parent PIN. Empty → a random 6-digit PIN printed once in production, or `1234` in development. Stored salted-hashed |
| `SEED_DEMO_PROFILES` | `false` (prod) / `true` (dev) | Seed the Alex/Sam demo profiles and skip the first-run wizard |
| `WEB_ORIGIN` | `http://localhost:5173` | Allowed CORS origin in dev |
| `RATE_LIMIT_RUN_MAX` | `60` | `/api/run` requests per minute |
| `RATE_LIMIT_MENTOR_MAX` | `30` | `/api/mentor` requests per minute |
| `SANDBOX_TIMEOUT_MS` | `3000` | Sandbox wall-clock timeout |
| `SANDBOX_MAX_MEMORY_MB` | `64` | V8 old-space cap for the JS sandbox |

---

## Configuring an LLM (optional)

KidLab is **100% functional offline**. Without an LLM it returns deterministic,
rule-based mentor hints and runs deterministic agent stages.

To enable the LLM mentor, set `LLM_API_KEY` **and** `LLM_MODEL` (and usually
`LLM_BASE_URL`). The API POSTs to `${LLM_BASE_URL}/chat/completions`.

**Ollama (local):**

```bash
ollama serve
ollama pull llama3.1
```

Then set (`.env` or `docker/.env`):

```dotenv
LLM_BASE_URL=http://127.0.0.1:11434/v1
LLM_API_KEY=ollama          # any non-empty value; Ollama ignores it
LLM_MODEL=llama3.1
```

If the API runs in Docker and Ollama on the host, use
`http://host.docker.internal:11434/v1` (add
`extra_hosts: ["host.docker.internal:host-gateway"]` on Linux).

**OpenAI / compatible cloud:**

```dotenv
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=sk-...
LLM_MODEL=gpt-4o-mini
```

The mentor system prompt **never dumps a full solution on the first request**.
It replies with (1) what is happening, (2) exactly one guiding question/clue,
and (3) at most a 2–4 line snippet only in `hint` mode when explicitly asked.

Each profile has a daily AI limit (`profiles.daily_ai_limit`, default 50). The
cap applies to real LLM calls; exceeding it returns HTTP 429
`{"error":{"code":"ai_limit"}}`. Offline hints are never capped. Parents can edit
the default limit in the parent settings.

---

## First run, onboarding & parent PIN

A fresh database starts in one of two ways:

- **Demo mode** — `SEED_DEMO_PROFILES=true` (the docker example sets this), or any
  non-production install with the flag unset. Alex and Sam exist and setup is
  already complete, so `/` shows the profile picker.
- **Real install** — `SEED_DEMO_PROFILES=false` in production. No profiles exist;
  `GET /api/config` returns `needsSetup: true` and `/` shows a three-step wizard
  (parent PIN → add kids → summary). `POST /api/setup` creates the PIN and 1–4
  profiles atomically, then answers `409 already_setup` forever after.

Existing databases migrate silently: if `setup_complete` is missing but profiles
and a parent PIN exist, boot marks setup complete. Only a genuinely fresh,
non-demo database gets the wizard. Demo profiles are never deleted from an
existing database.

The parent PIN is read **once, on first boot**, and stored only as a salted
`scrypt` hash (`settings.parent_pin`) — the raw PIN never touches disk. Boot
chooses it as follows:

| Situation | Effective PIN |
| --- | --- |
| `PARENT_PIN` set | that value |
| unset, `NODE_ENV=production` | a random 6-digit PIN, printed once to the log |
| unset, non-production | `1234` (dev convenience; setup still applies on a fresh non-demo database) |

The generated production PIN is printed exactly once, on the first boot only:

```
FIRST-BOOT PARENT PIN: 482913 — change it in Grown-ups → Settings
```

Only its hash is stored, so it cannot be recovered later — save it. A production
install that still verifies as `1234` logs a `SECURITY WARNING` on every boot.

Parent routes require the header `X-Parent-Pin: <pin>`. Change the PIN in
**Grown-ups → Settings → Change parent PIN** (`PUT /api/parent/pin`); it verifies
the current PIN, re-hashes the new one, and the browser updates its cached PIN.
`GET /api/parent/settings` reports `pinIsDefault: true` while the stored PIN still
verifies as `1234`, and the dashboard shows a dismissible banner that links to
the form.

Changing `PARENT_PIN` or `SEED_DEMO_PROFILES` later does **not** rewrite an
existing database. To start over, stop the app and delete `DATA_DIR/kidlab.sqlite`
(this also resets profiles, projects, and lessons to the seed state). See
`docs/DEBUGGING.md` §16 for the forget-the-PIN recovery path.

---

## Data directory & local media

```
DATA_DIR/
├─ kidlab.sqlite        # profiles, lessons, projects, logs, usage, settings
└─ media/               # local MP4s / images served at /media/*
```

**Adding videos:** drop an `.mp4` (or `.webm`, `.mp3`, images) into
`DATA_DIR/media/`, then reference it from a lesson's `videoPath` as
`/media/your-file.mp4`. Media is served with **HTTP Range** support, so the
browser can stream and scrub large MP4s.

Example:

```bash
cp my-lesson.mp4 docker/data/media/how-loops-work.mp4
# lesson.videoPath = "/media/how-loops-work.mp4"
```

`GET /api/config` returns `media: true` when the media directory exists.

---

## API overview

All responses are JSON under `/api`. Errors are `{"error":{"code","message"}}`.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | `{status,uptime,version}` |
| GET | `/api/config` | LLM status, defaults, templates, media, `needsSetup` |
| GET | `/api/profiles` | Profiles with `aiUsedToday` |
| POST/PATCH/DELETE | `/api/profiles[/:id]` | Profile CRUD |
| GET | `/api/profiles/:id/projects` | Project summaries |
| GET/POST/PUT/DELETE | `/api/projects[/:id]` | Projects; PUT auto-snapshots (≤1/min) |
| GET/POST | `/api/projects/:id/versions` | Version history / manual snapshot |
| POST | `/api/projects/:id/versions/:versionId/restore` | Restore a version |
| GET | `/api/lessons[/:slug]` | `?tier=explorer\|builder` |
| POST/PUT/DELETE | `/api/lessons[/:id]` | **Parent** |
| GET | `/api/challenges[/:slug]` | `?tier=explorer\|builder` |
| POST | `/api/challenges/:slug/simulate` | Rule-world trace for the live preview |
| POST | `/api/challenges/:slug/check` | Deterministic server-side grading |
| POST | `/api/run` | Sandboxed JS/Python; rate limited |
| POST | `/api/mentor` | Offline or LLM mentor; daily cap |
| GET | `/api/mentor/logs?profileId=` | **Parent** |
| POST | `/api/agent` | `plan` / `diff` / `test` stages |
| POST | `/api/setup` | One-time first-run setup `{parentPin, children}`; `409 already_setup` after |
| POST | `/api/parent/login` | `{pin} -> {ok}` |
| PUT | `/api/parent/pin` | **Parent**; change PIN `{currentPin, newPin}` |
| GET/PUT | `/api/parent/settings` | **Parent**; includes `pinIsDefault` |

**Parent** routes require `X-Parent-Pin`. Challenges come in three kinds:

- `code` — an editor + preview, graded by `includes`, `notIncludes`, `regex`,
  `jsEval` (Node `vm` + stub DOM) and `custom` checkers. All deterministic and
  browser-free.
- `ruleworld` — a declarative logic puzzle (things, worlds, rules, goal) graded
  by simulating the learner's rule order over every fixture world.
- `choice` — multiple choice, optionally around a code snippet.

Rule-world and choice answer keys are stripped server-side before the payload is
sent to the browser.

---

## Sandbox security — and its limits

`POST /api/run` uses `child_process.spawn` (**never** `sh -c`) with:

- a 3-second timeout (killed with `SIGKILL`),
- `--max-old-space-size=64` for JavaScript,
- an **empty environment** and a throwaway temp working directory (deleted after),
- only pipes for stdin/stdout/stderr (no inherited file descriptors).

JavaScript runs inside a harness that captures `console.*` and uncaught errors;
it disables `fetch`, `WebSocket`, `XMLHttpRequest`, and `process.getBuiltinModule`.
Python runs behind a prelude that blocks `open()`, `os`, `socket`, `subprocess`,
`requests`, `urllib`, `http`, `ctypes`, and similar modules, plus a best-effort
address-space limit.

**Residual limitation (read this):** this is a *teaching* sandbox, not a
security boundary. A determined program may still escape via language runtime
features (dynamic imports, engine bugs, native escapes). Do not expose KidLab to
untrusted internet users, and never give the container the Docker socket or
extra privileges. Run it on a trusted home network.

---

## Project layout

```
.
├─ apps/
│  ├─ api/        Fastify 5 + Drizzle + better-sqlite3 (this worker)
│  │  └─ src/data/   seed curriculum (logic-curriculum.ts, curriculum.ts)
│  └─ web/        React SPA (built separately, served by the API)
├─ docs/
│  ├─ PLAN.md          curriculum state and next steps
│  ├─ CONTENT-GUIDE.md authoring rules for lessons and puzzles
│  ├─ ARCHITECTURE.md  module map, schema, routes, startup
│  ├─ INVARIANTS.md    numbered, testable rules
│  ├─ DEBUGGING.md     symptom -> cause -> fix
│  ├─ SECURITY.md      trust boundaries and residual risks
│  ├─ UI-SPEC.md       kid-friendly UI refresh spec
│  └─ decisions/       ADRs 0001-0006
├─ docker/
│  ├─ Dockerfile
│  ├─ docker-compose.yml
│  └─ .env.example
├─ .env.example
├─ .dockerignore
└─ README.md
```

The database schema is created with idempotent DDL on boot and seeded in
generations (the optional demo profiles, then the always-seeded 14-module
curriculum and its 18 challenges, then content revisions). Re-running the app is always safe: seeding inserts only
what is missing, and authored-text updates are gated by a `CONTENT_REVISION`
counter so a rewritten lesson reaches an existing install exactly once. See
`docs/CONTENT-GUIDE.md` § Seeding.

---

## Known dependency advisories

`npm audit` reports advisories in transitive dependencies (`drizzle-orm`,
`zod`, and `@fastify/static`'s `glob`/`minimatch`). They are fixed only by
major-version upgrades. KidLab's usage does not exercise the vulnerable paths
(no dynamic SQL identifiers; bounded, validated inputs; no attacker-controlled
glob patterns), and every request body is capped at 2 MB. Review and upgrade
deliberately before exposing the app beyond a trusted network.
