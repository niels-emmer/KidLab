# KidLab

> A self-hosted family coding & AI playground: one container, one SQLite file, and a
> fourteen-module curriculum that teaches kids to think before they type.

[![CI](https://github.com/niels-emmer/KidLab/actions/workflows/ci.yml/badge.svg)](https://github.com/niels-emmer/KidLab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 22+](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](apps/api/package.json)
[![Docker](https://img.shields.io/badge/docker-compose-2496ED?logo=docker&logoColor=white)](docker/docker-compose.yml)

## 1. What is KidLab?

KidLab is a **self-hosted coding playground for families**. It runs on your own
computer or home server as a single container: a React app, a Fastify API, and a
SQLite database, with **no telemetry, no analytics, no CDN, and no outbound call**
unless *you* configure an OpenAI-compatible LLM.

It is built for two kinds of people:

- **Kids aged roughly 6–11.** Explorer tier (≈6–8) uses big controls, read-aloud
  text, and visual puzzles. Builder tier (≈9–11) types real HTML, CSS, and
  JavaScript in an editor with a live preview.
- **A parent or operator** who wants a safe, local, ad-free place for that learning
  — with a PIN-protected grown-ups area, per-child AI limits, and no accounts in
  the cloud.

The curriculum has **14 modules in two stages**. Stage 1 is logic *before* syntax:
statements, if/then, if/else, and·or·not, sequencing, events, loops and variables —
unplugged and as declarative puzzles, with no markup at all. Stage 2 moves into
real code: a first screen, a first game, debugging, how AI models learn, prompt
engineering, and an agentic build.

## 2. Screenshots

<p align="center">
  <img src="docs/screenshots/launch.png" alt="KidLab profile picker: choose Alex the Builder or Sam the Explorer" width="860">
</p>

<p align="center"><em>Pick a player — every child gets their own progress, projects, and AI limits.</em></p>

| Home base | Learn |
| --- | --- |
| <img src="docs/screenshots/home.png" alt="KidLab home page with Learn, Play and Make destinations" width="420"> | <img src="docs/screenshots/learn.png" alt="The KidLab curriculum: fourteen lessons across two stages" width="420"> |

| Play | Make |
| --- | --- |
| <img src="docs/screenshots/challenge-ruleworld.png" alt="A rule-world logic puzzle, The Cat and the Door" width="420"> | <img src="docs/screenshots/studio-editor.png" alt="The KidLab Studio editor with live preview and console" width="420"> |

<p align="center">
  <img src="docs/screenshots/parent.png" alt="PIN-protected parent dashboard with profiles, lessons, AI logs and settings" width="860">
</p>

<p align="center"><em>The grown-ups area: profiles, lessons, mentor logs, AI limits and PIN settings.</em></p>

## 3. Features

- **A real curriculum, not a sandbox demo.** 14 modules across Explorer and Builder
  tiers, from "what is a statement?" to a first game, debugging, prompt engineering
  and an agentic build. Lessons combine short explanations, diagrams, and runnable
  code.
- **Three kinds of challenge.** Multiple-choice (`choice`), declarative logic
  puzzles simulated over every fixture world (`ruleworld`), and code challenges
  graded server-side with deterministic checks (`code`). Answer keys never reach the
  browser.
- **A kid-friendly Studio.** Five starter templates, HTML/CSS/JS editors with
  CodeMirror, a sandboxed live preview, a console, and version history with
  automatic snapshots (at most one per minute) plus manual restore.
- **A mentor that hints, never spoils.** Works fully offline with deterministic,
  rule-based hints. Point it at Ollama, LM Studio, OpenAI, or any compatible API and
  it replies with what is happening, one guiding question, and only a small snippet
  when the child asks for one. Per-profile daily AI caps apply.
- **An agent workflow.** `plan` → `diff` → `test` stages let kids see how an agent
  breaks a build into steps instead of dumping a finished answer.
- **A PIN-protected parent dashboard.** Create and edit child profiles, author or
  revise lessons, read mentor logs, set daily AI limits, and change the parent PIN.
- **First-run onboarding.** A fresh install walks through parent PIN → add 1–4 kids
  → summary. Demo profiles (Alex and Sam) are available for a zero-friction look.
- **A teaching sandbox, honestly labelled.** JS and Python run in a child process
  with a 3-second timeout, a 64 MB V8 cap, an empty environment, and a throwaway
  working directory.
- **Local media.** Drop MP4s or images into `DATA_DIR/media/` and stream them with
  HTTP Range support — no external video host.
- **Private by default.** No telemetry, analytics, external fonts, or CDNs. It runs
  on a trusted home network; it is not hardened for the public internet.

## 4. How to install

### The easy way: clone, configure, run with Docker

Requirements: **Git**, **Docker**, and Docker Compose v2.

```bash
git clone https://github.com/niels-emmer/KidLab.git
cd KidLab

# 1. Configure (safe defaults; edit to add a PIN or an LLM)
cp docker/.env.example docker/.env

# 2. Give the container's non-root user a writable data directory
mkdir -p docker/data
sudo chown -R 1000:1000 docker/data   # Linux only; automatic on macOS/Windows

# 3. Build and start
docker compose -f docker/docker-compose.yml up --build
```

Open **http://localhost:3000**.

The image builds the SPA, builds the API, prunes dev dependencies, installs
`python3` for the Python sandbox, and runs as the non-root `node` user. A
healthcheck polls `GET /api/health`.

**Demo or real install?** `docker/.env.example` ships with
`SEED_DEMO_PROFILES=true`, so the first open shows the Alex/Sam profile picker.
For a real family install set it to `false`: the first-run wizard appears, you
choose a parent PIN, and you add your own kids.

**The parent PIN** is read once, on first boot, and stored only as a salted
`scrypt` hash. If you leave `PARENT_PIN` empty in production, a random 6-digit PIN
is printed **once** to the container log — save it. You can change it later in
**Grown-ups → Settings**. Changing the env var afterwards does not rewrite an
existing database.

**Optional LLM mentor.** KidLab is 100% functional offline. To enable a real
model, set these in `docker/.env` (Ollama example):

```dotenv
LLM_BASE_URL=http://host.docker.internal:11434/v1
LLM_API_KEY=ollama
LLM_MODEL=llama3.1
```

Use `http://host.docker.internal:11434/v1` when Ollama runs on the host and KidLab
in Docker. On Linux, add
`extra_hosts: ["host.docker.internal:host-gateway"]` to the compose service. Any
OpenAI-compatible endpoint works (`https://api.openai.com/v1` + a real key, LM
Studio, vLLM, …).

### Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DATA_DIR` | `./data` (`/data` in Docker) | SQLite database + media location |
| `NODE_ENV` | `development` | `production` disables CORS |
| `PARENT_PIN` | *(empty)* | First-boot parent PIN; empty → random PIN in production, `1234` in development |
| `SEED_DEMO_PROFILES` | `false` in production, `true` in development | Seed Alex/Sam and skip the first-run wizard |
| `LLM_BASE_URL` | *(empty)* | OpenAI-compatible base URL |
| `LLM_API_KEY` | *(empty)* | API key; **required** for LLM mode (any non-empty value for Ollama) |
| `LLM_MODEL` | *(empty)* | Model id, e.g. `llama3.1` or `gpt-4o-mini` |
| `WEB_ORIGIN` | `http://localhost:5173` | Allowed CORS origin in development |
| `RATE_LIMIT_RUN_MAX` | `60` | `/api/run` requests per minute |
| `RATE_LIMIT_MENTOR_MAX` | `30` | `/api/mentor` requests per minute |
| `SANDBOX_TIMEOUT_MS` | `3000` | Sandbox wall-clock timeout |
| `SANDBOX_MAX_MEMORY_MB` | `64` | V8 old-space cap for the JS sandbox |

## 5. Other things: build, expand, troubleshoot

### Build and run without Docker

```bash
npm --prefix apps/api install
npm --prefix apps/web install

npm --prefix apps/api run typecheck
npm --prefix apps/web run typecheck
npm --prefix apps/api run build
npm --prefix apps/web run build

# Production-style single process on :3000
DATA_DIR=./data PORT=3000 NODE_ENV=production node apps/api/dist/index.js
```

The API serves `apps/web/dist` at `/` when it exists (with SPA fallback for client
routes) and never intercepts `/api/*`.

For development, run two processes:

```bash
# Terminal 1 — API on :3000 (tsx watch)
npm --prefix apps/api run dev

# Terminal 2 — Vite on :5173, proxying /api and /media to :3000
npm --prefix apps/web run dev
```

`KIDLAB_API_TARGET` overrides the Vite proxy target (default
`http://localhost:3000`).

Docker users can also build without Compose:

```bash
npm run docker:build   # docker build -f docker/Dockerfile -t kidlab:local .
```

### Expand it

- **Add or rewrite lessons and challenges.** The curriculum is seeded from
  `apps/api/src/data/` (`logic-curriculum.ts` for Stage 1, `curriculum.ts` for
  Stage 2). Read [docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md) first: seeding is
  idempotent, authored-text updates are gated by a `CONTENT_REVISION` counter, and
  check traps have their own rules.
- **Author lessons in the app.** Parents can create or edit lessons from the
  dashboard; they appear to kids immediately.
- **Add local video.** Drop a file into `DATA_DIR/media/` and set a lesson's
  `videoPath` to `/media/your-file.mp4`. Range requests are supported, so long
  videos stream and scrub.
- **Add starter templates.** Templates live in `apps/web/src/lib/templates.ts`
  (HTML/CSS/JS plus a title, tier, and emoji) and surface in the Studio.
- **Change the look.** Design tokens and page-by-page guidance are in
  [docs/UI-SPEC.md](docs/UI-SPEC.md); Tailwind config and tokens are under
  `apps/web/`.

### API at a glance

All responses are JSON under `/api`; errors are
`{"error":{"code","message"}}`.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | `{status,uptime,version}` |
| GET | `/api/config` | LLM status, defaults, templates, media, `needsSetup` |
| GET/POST/PATCH/DELETE | `/api/profiles[/:id]` | Profile CRUD |
| GET | `/api/profiles/:id/projects` | Project summaries |
| GET/POST/PUT/DELETE | `/api/projects[/:id]` | Projects; PUT auto-snapshots (≤1/min) |
| GET/POST | `/api/projects/:id/versions` | Version history / manual snapshot |
| POST | `/api/projects/:id/versions/:versionId/restore` | Restore a version |
| GET | `/api/lessons[/:slug]` | `?tier=explorer` or `?tier=builder` |
| GET/POST | `/api/challenges[/:slug]` | Challenge list and detail |
| POST | `/api/challenges/:slug/simulate` | Rule-world trace for the live preview |
| POST | `/api/challenges/:slug/check` | Deterministic server-side grading |
| POST | `/api/run` | Sandboxed JS/Python; rate limited |
| POST | `/api/mentor` | Offline or LLM mentor; daily cap |
| POST | `/api/agent` | `plan` / `diff` / `test` stages |
| POST | `/api/setup` | One-time first-run setup; `409 already_setup` after |
| POST | `/api/parent/login` | `{pin} → {ok}` |
| GET/PUT | `/api/parent/settings` | **Parent**; includes `pinIsDefault` |

Routes marked **Parent** require the header `X-Parent-Pin: <pin>`. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the schema and module map.

### Troubleshoot

| Symptom | Fix |
| --- | --- |
| `EADDRINUSE` / port already in use | Another process owns the port. Set `PORT` to a free value or stop the other process. |
| App loads but every API call fails | The API is not running, or the Vite proxy target is wrong. Check `curl localhost:3000/api/health` and `KIDLAB_API_TARGET`. |
| Docker: permission denied writing `/data` (Linux) | `sudo chown -R 1000:1000 docker/data`, then restart the container. |
| Forgot the parent PIN | See [docs/DEBUGGING.md](docs/DEBUGGING.md) §16. A fresh start means deleting `DATA_DIR/kidlab.sqlite` (this resets profiles, projects and lessons). |
| Mentor returns 429 | The profile hit `daily_ai_limit`. Raise it in the parent settings; offline hints are never capped. |
| Media returns 404 | The file must be inside `DATA_DIR/media/` and referenced as `/media/<name>`. |
| Lesson edits don't appear | Seeding only inserts missing rows and text updates need a `CONTENT_REVISION` bump — see the content guide. |
| Blank SPA in production | Build `apps/web` first; the API serves `apps/web/dist` only when it exists. |

The full symptom → cause → command → fix list is in
[docs/DEBUGGING.md](docs/DEBUGGING.md).

### Security and limitations

KidLab is a **teaching sandbox, not a security boundary**. `/api/run` spawns a
child process with an empty environment, a temporary working directory, a
timeout, and a memory cap — but a determined program may still escape via
language-runtime features. **Do not expose KidLab to untrusted internet users**,
never mount the Docker socket into the container, and run it on a trusted home
network.

The preview iframe uses `sandbox="allow-scripts"` without `allow-same-origin`, the
parent area is PIN-protected, the LLM endpoint comes from server environment only,
and every request body is capped at 2 MB. The full threat model, residual risks,
and accepted risks are in [docs/SECURITY.md](docs/SECURITY.md) and
[SECURITY.md](SECURITY.md).

`npm audit` reports advisories in transitive dependencies (`drizzle-orm`, `zod`,
and `@fastify/static`'s `glob`/`minimatch`). They are fixed only by major-version
upgrades; KidLab's usage does not exercise the vulnerable paths. Review and
upgrade deliberately before exposing the app beyond a trusted network.

### Documentation

- [AGENTS.md](AGENTS.md) — operating manual: commands, definition of done, file
  ownership for parallel work.
- [docs/PLAN.md](docs/PLAN.md) — curriculum state: every module, what is built,
  what is next.
- [docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md) — authoring rules for lessons and
  puzzles.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — module map, database schema, API
  routes, startup and seed, Docker and volume layout.
- [docs/INVARIANTS.md](docs/INVARIANTS.md) — numbered, testable rules with where
  each lives in code.
- [docs/DEBUGGING.md](docs/DEBUGGING.md) — symptom → cause → command → fix.
- [docs/SECURITY.md](docs/SECURITY.md) — trust boundaries, threats, mitigations and
  residual risks.
- [docs/UI-SPEC.md](docs/UI-SPEC.md) — kid-friendly UI specification.
- [docs/decisions/](docs/decisions/) — ADRs for the load-bearing choices.

### Project layout

```
.
├─ apps/
│  ├─ api/        Fastify 5 + Drizzle + better-sqlite3
│  │  └─ src/data/   seeded curriculum
│  └─ web/        React 19 SPA, built separately and served by the API
├─ docs/          architecture, invariants, security, UI spec, ADRs
├─ docker/        Dockerfile (3 stages) + docker-compose.yml + .env.example
├─ data/          runtime only: SQLite + media (not in git)
├─ README.md
└─ LICENSE
```

## 6. Credits

- **Created and maintained by** [Niels Emmer](https://github.com/niels-emmer).
- **AI pair-programmers.** KidLab was built with heavy AI assistance: coding agents
  running in [OpenCode](https://opencode.ai) inside an
  Orchestrator-managed multi-agent workflow — including **DeepSeek V4.1 Flash**,
  which captured the screenshots, wrote the community files and restructured this
  README. All product direction, curriculum decisions, and review stayed with the
  human maintainer.
- **Built with** [React](https://react.dev), [Vite](https://vite.dev),
  [Tailwind CSS](https://tailwindcss.com), [Fastify](https://fastify.dev),
  [Drizzle ORM](https://orm.drizzle.team), [better-sqlite3](https://github.com/WiseLibs/better-sqlite3),
  [CodeMirror](https://codemirror.net), [Radix UI](https://www.radix-ui.com), and
  [lucide](https://lucide.dev). The UI primitives are hand-rolled in the spirit of
  [shadcn/ui](https://ui.shadcn.com).
- **Docs conventions** from [Keep a Changelog](https://keepachangelog.com) and
  [Semantic Versioning](https://semver.org); the
  [Contributor Covenant](https://www.contributor-covenant.org) for the code of
  conduct.
- **Thanks to every kid** who tested a puzzle, found a bug, and asked "but why?".

## License

[MIT](LICENSE) © 2026 Niels Emmer
