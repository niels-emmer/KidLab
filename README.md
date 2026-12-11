# KidLab

> A self-hosted family coding & AI playground: one container, one SQLite file, and a
> nineteen-module curriculum that teaches kids to think before they type.

[![CI](https://github.com/niels-emmer/KidLab/actions/workflows/ci.yml/badge.svg)](https://github.com/niels-emmer/KidLab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 22+](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](apps/api/package.json)
[![Docker](https://img.shields.io/badge/docker-compose-2496ED?logo=docker&logoColor=white)](docker/docker-compose.yml)

## 1. What is KidLab?

KidLab is a **self-hosted coding playground for families**. It runs on your own
computer or home server as a single container: a React app, a Fastify API, and a
SQLite database, with **no telemetry, no analytics, no CDN, and no outbound call**
unless *you* configure an OpenAI-compatible LLM or an SMTP server for invite and
reset email.

It is built for two kinds of people:

- **Kids aged roughly 6–11.** Explorer tier (≈6–8) uses big controls, read-aloud
  text, and visual puzzles. Builder tier (≈9–11) types real HTML, CSS, and
  JavaScript in an editor with a live preview. Each kid has their own account,
  projects, progress, and AI limits.
- **A parent or operator** who wants a safe, local, ad-free place for that learning
  — with a parent account, invite-only onboarding for kids, per-child AI limits,
  and no accounts in the cloud.

The curriculum has **19 modules in three stages**. Stage 0 is *before code*: four
unplugged lessons and twelve no-typing puzzles where a child builds a rule with
drag-and-drop chips, drives a turtle with command blocks, and puts steps in order.
One more no-typing lesson, **HTML Is Boxes**, then bridges into markup: drag
element chips into header, main and footer boxes, nest a card, build a list, and
watch the real page render. Stage 1 is logic *before* syntax: statements,
if/then, if/else, and·or·not, sequencing, events, loops and variables — unplugged
and as declarative puzzles, with no markup at all. Stage 2 moves into real code:
a first screen, a first game, debugging, how AI models learn, prompt engineering,
and an agentic build.

## 2. Screenshots

<p align="center">
  <img src="docs/screenshots/launch.png" alt="KidLab sign-in on an illustrated Explorer classroom backdrop" width="860">
</p>

<p align="center"><em>Sign in with a username and password — every kid gets their own account, progress, projects, and AI limits.</em></p>

| Home base | Learn |
| --- | --- |
| <img src="docs/screenshots/home.png" alt="Alex's Builder home with the illustrated workshop hero, trophies and recent project" width="420"> | <img src="docs/screenshots/learn.png" alt="The illustrated KidLab curriculum across three stages" width="420"> |

| Play | Make |
| --- | --- |
| <img src="docs/screenshots/challenge-ruleworld.png" alt="A rule-world logic puzzle, The Cat and the Door, on the illustrated Play screen" width="420"> | <img src="docs/screenshots/studio-editor.png" alt="The KidLab Studio editor with live preview and console" width="420"> |

<p align="center">
  <img src="docs/screenshots/parent.png" alt="The parent-only grown-ups dashboard with profiles, lessons, mentor logs and settings" width="860">
</p>

<p align="center"><em>The grown-ups area, reachable only from the parent account: profiles, invites, lessons, mentor logs, AI limits and settings.</em></p>

## 3. Features

- **A real curriculum, not a sandbox demo.** 19 modules and 34 challenges across
  Explorer and Builder tiers, from "what is a statement?" to a first game,
  debugging, prompt engineering and an agentic build. Lessons combine short
  explanations, diagrams, and runnable code.
- **Seven kinds of challenge.** Multiple-choice (`choice`), drag-and-drop rule
  composition (`builder`), a Logo-style command turtle (`turtle`), step ordering
  (`sequence`), drag-elements-into-page-boxes HTML (`htmllab`), declarative logic
  puzzles simulated over every fixture world (`ruleworld`), and code challenges
  graded server-side with deterministic checks (`code`). The no-typing kinds are
  sized for Explorer. Answer keys never reach the browser.
- **Multi-user accounts with roles.** One parent account plus any number of kid
  accounts, each with a username and password. Passwords are salted `scrypt` hashes
  checked against an age-appropriate policy (length, no common passwords, no
  personal details, no trivial repeats or sequences) with live, kid-level feedback
  in the UI. Sessions are httpOnly cookies with a rolling 30-day lifetime; logout
  ends one session, a password reset ends them all, and login locks for 15 minutes
  after repeated failures.
- **Kid-friendly onboarding.** A fresh install opens the setup wizard; the parent
  creates the one **parent account**, then invites kids with single-use codes
  (7-day expiry) created in **Grown-ups → Invites** — optionally emailed when SMTP
  is configured. The kid opens `/join/<code>` or types the code, picks a username
  and password, and gets their own profile. Parents can also create passwordless
  profiles and hand out claim codes.
- **Password reset.** "Forgot your password?" emails a one-hour, single-use link
  when SMTP is set up, with the same response whether or not the account exists.
  Accounts without an email can have a password set by the parent.
- **Legacy PIN migration.** An install upgrading from the old PIN-based release is
  detected automatically (`needsMigration`): the parent enters the old PIN once and
  a new parent password, then each existing child gets a one-time claim code so they
  can pick a username and password without losing their work. The PIN system is
  gone — there is no `PARENT_PIN` and no PIN-gated dashboard any more.
- **A kid-friendly Studio.** Twenty starter templates, from a one-finger sound
  machine to a platformer and the four learning-flow sandboxes (Turtle Studio,
  Step Sequencer, Rule Playground, Page Builder), with per-template Explorer
  controls where they fit.
  HTML/CSS/JS editors with CodeMirror, a sandboxed live preview, a console, and
  version history with automatic snapshots (at most one per minute) plus manual
  restore.
- **An illustrated Sunny UI.** Tier-aware Explorer classroom and Builder workshop
  backdrops that follow day/night, a painted three-pose Byte mascot, and hand-drawn
  artefact icons for lessons, puzzles, the Studio, the mentor and trophies. All
  artwork is bundled locally — no CDN, external fonts, or runtime third-party calls.
- **A mentor that hints, never spoils.** Works fully offline with deterministic,
  rule-based hints. Point it at Ollama, LM Studio, OpenAI, or any compatible API and
  it replies with what is happening, one guiding question, and only a small snippet
  when the child asks for one. Per-profile daily AI caps apply.
- **An agent workflow.** `plan` → `diff` → `test` stages let kids see how an agent
  breaks a build into steps instead of dumping a finished answer.
- **Server-side progress.** Lesson and challenge completion is stored per profile in
  SQLite and served through `/api/progress`, so a kid's progress follows their
  account across devices instead of living in the browser.
- **A family trophy board.** Lessons, challenges, projects, saved changes and
  agent tests earn server-awarded points; active days add a small streak bonus and
  a closed week crowns one champion. **Trophies** shows a weekly/monthly/all-time
  leaderboard, a per-day story, and a badge shelf. Points never go down, and a
  parent can switch the family board off in Settings while each kid keeps their
  own score. See [docs/GAMIFICATION.md](docs/GAMIFICATION.md).
- **A teaching sandbox, honestly labelled.** JS and Python run in a child process
  with a 3-second timeout, a 64 MB V8 cap, an empty environment, and a throwaway
  working directory.
- **Local media.** Drop MP4s or images into `DATA_DIR/media/` and stream them with
  HTTP Range support — no external video host.
- **Private by default.** No telemetry, analytics, external fonts, or CDNs. It runs
  on a trusted home network; it is not hardened for the public internet.

## 4. Install

KidLab is **zero-config to first run**: no `.env` file is required. The installer
clones the repo, builds the container, starts it, and prints the one-time setup
token. Everything else (LLM, SMTP, public URL) can be set later in
**Grown-ups → Settings**.

Requirements: Docker Engine/Desktop with **Compose 2.24+** (needed for optional
`env_file` entries) and git.

### One-command install

macOS / Linux / WSL:

```bash
curl -fsSL https://raw.githubusercontent.com/niels-emmer/KidLab/main/install.sh | bash
```

Windows (PowerShell 5.1+ / 7+):

```powershell
irm https://raw.githubusercontent.com/niels-emmer/KidLab/main/install.ps1 | iex
```

That installs to `~/kidlab` (`%USERPROFILE%\kidlab`), publishes port 3000, and
prints the URL and the first-run token:

```
KidLab is starting at http://192.168.1.20:3000
KidLab first-run setup token: 7K2M-9QXA-4WPD-6RTC
```

Open the URL, enter the token, create the parent account, then invite kids. The
installer is safe to re-run: it pulls `main`, rebuilds, and never deletes the data
directory or volume. If the app is already set up it says so and does not print a
stale token.

Prefer to inspect first? Clone and run it locally:

```bash
git clone https://github.com/niels-emmer/KidLab.git kidlab
cd kidlab
./install.sh --port 3000
```

Installer options (identical on both platforms):

| Option | Default | Meaning |
| --- | --- | --- |
| `--dir PATH` | `~/kidlab` / `%USERPROFILE%\kidlab` | Install directory |
| `--port N` | `3000` | LAN port to publish |
| `--lan` | default | Serve directly on the LAN |
| `--proxy` | — | Run behind a reverse proxy, no host port |
| `--proxy-network NAME` | `proxy-net` | External proxy network |
| `--data PATH` | `<dir>/data` | LAN data directory (SQLite + media) |
| `--create-network` | off | Create `--proxy-network` if missing |
| `--no-start` | off | Clone/configure only |
| `--help` | — | Show usage |

The scripts require git; they do not download a tarball when git is missing.

### Install behind a proxy

For an always-on home server, run KidLab on an external Docker network and let
Nginx Proxy Manager (or Caddy/Traefik) terminate TLS:

```bash
./install.sh --proxy --proxy-network proxy-net
```

The script checks that the external network exists (creating it only with
`--create-network`), writes an optional `.env` with `TRUST_PROXY=1`,
`PROXY_NETWORK=<name>`, and `KIDLAB_VOLUME=kidlab-data`, creates the external
data volume, and starts the home-server compose file. It publishes **no host
port**.

- Reverse-proxy target: **`http://kidlab:3000`**
- Data volume: external `kidlab-data` (override with `KIDLAB_VOLUME`)
- Network: `proxy-net` (override with `--proxy-network` / `PROXY_NETWORK`)
- Image: `${KIDLAB_IMAGE:-kidlab:local}` (set e.g. `KIDLAB_IMAGE=kidlab:1.5.0`)

After setup, set **APP_URL** (e.g. `https://kidlab.example.org`) and
**COOKIE_SECURE** in **Grown-ups → Settings**; `APP_URL=https://…` turns on Secure
cookies automatically. If you set them in `.env` instead, restart the container.

> **Complete the setup wizard before exposing KidLab publicly.** The first-run
> token is what stops a stranger from claiming a fresh install. See
> [docs/DEPLOY.md](docs/DEPLOY.md) for the full topology.

### First-run setup token

While no parent account exists, KidLab prints a one-time token to the server log:

```
KIDLAB FIRST-RUN SETUP TOKEN: 7K2M-9QXA-4WPD-6RTC
```

Enter it on the setup screen together with the new parent password. It is stored
only as a salted hash, is never returned by the API or shown in the browser, and
is deleted when setup completes. It is printed **once per boot** while setup is
pending; restarting the container before setup issues a **new** token, so always
use the most recent line:

```bash
docker compose -f docker/docker-compose.yml logs kidlab | grep 'KIDLAB FIRST-RUN SETUP TOKEN'
```

For a headless installer, set `SETUP_TOKEN` to a value of your choosing; it is
used (and printed) until setup completes. `POST /api/setup` without the right
token returns `401 {"error":{"code":"bad_setup_token"}}`; after setup it stays
`409 already_setup`.

### Back up and restore

Everything KidLab stores lives in one place:

- **LAN mode:** the data directory from `--data` (default `<dir>/data`).
- **Proxy mode:** the external `kidlab-data` named volume (override with `KIDLAB_VOLUME`).

Stop the container and archive that directory or volume; restore it to the same
place and start the same compose file. The WAL-safe live-backup and restore
commands are in
[docs/DEPLOY.md § Backup and restore](docs/DEPLOY.md#backup-and-restore).

### Advanced: optional `.env` overrides

You do **not** need a `.env`. If you want infrastructure overrides, copy the
template to the repository root:

```bash
cp .env.example .env
```

Only infrastructure keys are read there:

```dotenv
KIDLAB_PORT=3000          # LAN host port
KIDLAB_DATA=./data        # LAN host data directory
PROXY_NETWORK=proxy-net   # proxy mode external network
KIDLAB_VOLUME=kidlab-data # proxy mode external data volume
KIDLAB_IMAGE=kidlab:local # proxy mode image (e.g. kidlab:1.5.0)
# SETUP_TOKEN=...         # optional headless first-run token
```

`docker/.env` still works when you run compose from `docker/`. Pass the file
explicitly so network and volume names interpolate (the installers already do):

```bash
docker compose --env-file .env -f docker/docker-compose.yml up -d --build
```

Everything else — LLM, SMTP, `APP_URL`, session and sandbox settings — belongs in
**Grown-ups → Settings**, where it applies on the next request and secrets stay
write-only. See [`.env.example`](.env.example).

### Manual Docker install (no installer)

```bash
git clone https://github.com/niels-emmer/KidLab.git
cd KidLab
mkdir -p docker/data            # Linux: sudo chown -R 1000:1000 docker/data
docker compose -f docker/docker-compose.yml up -d --build
docker compose -f docker/docker-compose.yml logs kidlab | grep 'KIDLAB FIRST-RUN SETUP TOKEN'
```

Open **http://localhost:3000**. The local compose publishes
`${KIDLAB_PORT:-3000}` and bind-mounts `${KIDLAB_DATA:-./data}` (which resolves to
`docker/data`). For the home-server shape use
`docker/docker-compose.homeserver.yml`; it has no published port, joins the
external `${PROXY_NETWORK:-proxy-net}` network, and mounts the external
`${KIDLAB_VOLUME:-kidlab-data}` volume (create it first with
`docker volume create kidlab-data`). Set `KIDLAB_IMAGE` to choose a release tag.

The image builds the SPA, builds the API, prunes dev dependencies, installs
`python3` for the Python sandbox, and runs as the non-root `node` user. A
healthcheck polls `GET /api/health`.

**Demo or real install?** For a real family install leave
`SEED_DEMO_PROFILES=false` (the default everywhere except development), create the
one **parent account** with a password, and let kids join with an invite code. Set
it to `true` only for a demo: it seeds `parent`, `alex`, and `sam` (password
`demo1234`) and skips setup.

**Your parent account.** The wizard stores the parent password as a salted
`scrypt` hash — never in plaintext. Change it later in **Grown-ups → Settings**.
There is no PIN; the grown-ups area is gated by the parent session.

**Invite your kids.** After setup you land on **Grown-ups → Invites**. Create a
single-use code and share it (or let KidLab email it if SMTP is set up). Each kid
opens `/join/<code>`, picks a username and password, and gets a fresh profile.
Unused invites can be revoked.

**Optional SMTP (for invite and reset email).** Set these in **Grown-ups →
Settings** (or in `.env`, then restart) to let KidLab email invites and
password-reset links:

```dotenv
SMTP_HOST=smtp.example.org
SMTP_PORT=587
SMTP_USER=kidlab@example.org
SMTP_PASS=…
SMTP_FROM=KidLab <kidlab@example.org>
APP_URL=https://kidlab.example.org   # used to build invite/reset links
```

Leave `SMTP_HOST` and `SMTP_FROM` empty to disable email; invite codes can still be
created and typed by hand. The settings page has a **Send test email** button.

**Optional LLM mentor.** KidLab is 100% functional offline. To enable a real
model, set these in **Grown-ups → Settings** (or in `.env`, then restart; Ollama
example):

```dotenv
LLM_BASE_URL=http://host.docker.internal:11434/v1
LLM_API_KEY=ollama
LLM_MODEL=llama3.1
```

`LLM_BASE_URL` is the **API root**, not the full endpoint: KidLab appends
`/chat/completions` itself. A URL like `…/v1/chat/completions` becomes
`…/v1/chat/completions/chat/completions` and silently falls back to offline hints.
Set both `LLM_API_KEY` and `LLM_MODEL` or the mentor stays offline.

Use `http://host.docker.internal:11434/v1` when Ollama runs on the host and KidLab
in Docker. On Linux, add
`extra_hosts: ["host.docker.internal:host-gateway"]` to the compose service. Any
OpenAI-compatible API root works: `https://api.openai.com/v1` with a real key,
LM Studio, vLLM, OpenCode's `https://opencode.ai/inference/openai/v1` (its
paid/Go models; choose a model enabled for requests — `Models: Request` in
OpenCode), and so on.

### Configuration

Most settings can be changed in **Grown-ups → Settings** after first boot. A
value saved there wins over the matching environment variable for that field;
removing it falls back to `.env` when one exists. Secrets (LLM key, SMTP
password) are write-only and never returned to the browser. Only `PORT`,
`DATA_DIR`, `NODE_ENV`, `WEB_ORIGIN`, `WEB_DIST`, and `APP_VERSION` are
environment-only.

| Variable | Default | Meaning |
| --- | --- | --- |
| `KIDLAB_PORT` | `3000` | Host port published by the local compose file (not an app setting) |
| `KIDLAB_DATA` | `./data` (relative to `docker/`) | Host data directory for local compose |
| `PROXY_NETWORK` | `proxy-net` | External network joined by the home-server compose file |
| `KIDLAB_VOLUME` | `kidlab-data` | External data volume used by the home-server compose file (must exist) |
| `KIDLAB_IMAGE` | `kidlab:local` | Image run by the home-server compose file, e.g. `kidlab:1.5.0` |
| `SETUP_TOKEN` | *(empty)* | Optional headless first-run token; used and printed while setup is pending |
| `PORT` | `3000` | HTTP port (env only) |
| `DATA_DIR` | `./data` (`/data` in Docker) | SQLite database + media location (env only) |
| `NODE_ENV` | `development` | `production` disables CORS (env only) |
| `WEB_ORIGIN` | `http://localhost:5173` | Allowed CORS origin in development (env only) |
| `WEB_DIST` | *(empty)* | Override the built SPA directory; empty auto-probes `apps/web/dist` (env only) |
| `APP_VERSION` | `1.5.2` | Version reported by `/api/health` and `/api/config` (env only) |
| `APP_URL` | *(empty)* | Public base URL used in invite and reset links, e.g. `https://kidlab.example.org` |
| `SESSION_TTL_DAYS` | `30` | Rolling session-cookie lifetime |
| `COOKIE_SECURE` | `false` | Force the `Secure` cookie flag (auto-on when `APP_URL` is https) |
| `TRUST_PROXY` | `false` | Trust `X-Forwarded-For`: set to the reverse-proxy hop count (e.g. `1`) or `true` so per-IP lockout and rate limits use the real client |
| `SMTP_HOST` | *(empty)* | SMTP server; empty with `SMTP_FROM` disables email |
| `SMTP_PORT` | `587` | SMTP port (`465` implies implicit TLS) |
| `SMTP_SECURE` | `false` | Implicit TLS (also forced for port 465) |
| `SMTP_USER` / `SMTP_PASS` | *(empty)* | SMTP credentials (omit for an open relay) |
| `SMTP_FROM` | *(empty)* | From address, e.g. `KidLab <kidlab@example.org>` |
| `SEED_DEMO_PROFILES` | `false` in production, `true` in development | Seed demo accounts `parent`/`alex`/`sam` (password `demo1234`) and skip the first-run wizard |
| `LLM_BASE_URL` | *(empty)* | OpenAI-compatible **API root**; KidLab appends `/chat/completions` |
| `LLM_API_KEY` | *(empty)* | API key; **required** for LLM mode (any non-empty value for Ollama) |
| `LLM_MODEL` | *(empty)* | Model id, e.g. `llama3.1` or `gpt-4o-mini` |
| `RATE_LIMIT_RUN_MAX` | `60` | `/api/run` requests per minute |
| `RATE_LIMIT_MENTOR_MAX` | `30` | `/api/mentor` requests per minute |
| `SANDBOX_TIMEOUT_MS` | `3000` | Sandbox wall-clock timeout |
| `SANDBOX_MAX_MEMORY_MB` | `64` | V8 old-space cap for the JS sandbox |

The same values are described field-by-field, with what needs a restart, in
[docs/DEPLOY.md](docs/DEPLOY.md).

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
  `apps/api/src/data/` (`precode-curriculum.ts` for Stage 0,
  `htmllab-curriculum.ts` for the HTML-is-boxes bridge, `logic-curriculum.ts`
  for Stage 1, `curriculum.ts` for Stage 2). Read [docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md)
  first: seeding is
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
| GET | `/api/config` | LLM/email status, defaults, templates, media, `needsSetup`, `needsMigration` |
| POST | `/api/auth/login` | `{username,password}` → sets the session cookie |
| POST | `/api/auth/logout` | Clears the session |
| GET | `/api/auth/me` | `{account, profile}` for the session |
| POST | `/api/auth/password/check` | Live policy check `{password, username?, name?, email?}` |
| POST | `/api/auth/password/change` | `{currentPassword,newPassword}` |
| POST | `/api/auth/password/reset-request` | `{username}`; always generic |
| POST | `/api/auth/password/reset` | `{token,newPassword}`; ends all sessions |
| POST | `/api/setup` | One-time `{setupToken,parentPassword}`; `401 bad_setup_token`, `409 already_setup` after |
| POST | `/api/setup/migrate` | Legacy upgrade `{pin,parentPassword}` → claim codes |
| POST/GET | `/api/invites` | **Parent**: create `{name,avatar,tier,email?}` / list |
| DELETE | `/api/invites/:id` | **Parent**: revoke an unused invite |
| GET | `/api/invites/:code` | Public preview of a live invite |
| POST | `/api/invites/:code/accept` | Public: `{username,password}` joins/claims |
| GET | `/api/profiles` | **Parent**: profiles plus login status |
| POST/PATCH/DELETE | `/api/profiles[/:id]` | **Parent**: profile CRUD |
| POST | `/api/parent/profiles/:id/claim` | **Parent**: new claim code for a passwordless profile |
| POST | `/api/parent/accounts/:id/password` | **Parent**: set a kid's password |
| GET | `/api/profiles/:id/projects` | Own profile (parent: any) |
| GET/POST/PUT/DELETE | `/api/projects[/:id]` | Session-scoped; PUT auto-snapshots (≤1/min) |
| GET/POST | `/api/projects/:id/versions` | Version history / manual snapshot |
| POST | `/api/projects/:id/versions/:versionId/restore` | Restore a version |
| GET/POST | `/api/progress` | Own progress; check passes record challenges |
| POST | `/api/progress/import` | One-time localStorage import |
| GET | `/api/lessons[/:slug]` | `?tier=explorer` or `?tier=builder` |
| POST/PUT/DELETE | `/api/lessons[/:id]` | **Parent** |
| GET | `/api/challenges[/:slug]` | `?tier=`; list includes `completed` |
| POST | `/api/challenges/:slug/simulate` | Ungraded trace/state preview for every puzzle kind |
| POST | `/api/challenges/:slug/check` | Session; deterministic grading + progress |
| POST | `/api/run` | Session; sandboxed JS/Python; rate limited |
| POST | `/api/mentor` | Session; offline or LLM mentor; daily cap |
| GET | `/api/mentor/logs?profileId=` | **Parent** |
| POST | `/api/agent` | Session; `plan` / `diff` / `test` stages; optional `projectId` |
| GET | `/api/scoreboard?window=` | Learner only; points, rank, streak, badges, champion |
| GET | `/api/scoreboard/timeline?window=` | Learner only; days, totals, per-kind counts |
| GET | `/api/scoreboard/badges` | Learner only; earned and locked badges |
| GET/PUT | `/api/parent/settings` | **Parent**: AI limit, leaderboard, runtime LLM/SMTP/link/session/proxy/sandbox/rate overrides |
| POST | `/api/parent/settings/test-email` | **Parent**: `{to}` — send a test message through saved SMTP |
| GET | `/api/parent/stats` | **Parent**: family counts, AI usage, leaderboard highlights, per-learner rows |
| POST/DELETE | `/api/parent/preview` | **Parent**: start `{tier}` / stop "View as Explorer/Builder" |

Routes marked **Parent** require the `parent` session; anonymous and kid requests
that touch another profile are refused (401/403). See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the schema and module map.

### Troubleshoot

| Symptom | Fix |
| --- | --- |
| `EADDRINUSE` / port already in use | Another process owns the port. Set `PORT` to a free value or stop the other process. Never smoke-test on 3001 — the Orchestrator daemon owns it; use e.g. 3100. |
| App loads but every API call fails | The API is not running, or the Vite proxy target is wrong. Check `curl localhost:3000/api/health` and `KIDLAB_API_TARGET`. |
| Docker: permission denied writing `/data` (Linux) | `sudo chown -R 1000:1000 docker/data`, then restart the container. |
| Forgot the parent password | Use **Forgot your password?** if the parent account has an email and SMTP is set, or reset the database (see below). If SMTP is off and no email is set, a fresh start means deleting `DATA_DIR/kidlab.sqlite`. |
| Login says the account is locked | Five failed logins lock a username+IP for 15 minutes. Wait, or check the server clock. Behind a reverse proxy, set `TRUST_PROXY` so the lockout sees the real client IP. |
| Invite email never arrives | Check `SMTP_HOST`/`SMTP_FROM` are set and the container can reach the SMTP server; otherwise copy the invite code from **Grown-ups → Invites** and share it by hand. |
| Mentor returns 429 | The profile hit `daily_ai_limit`. Raise it in the parent settings; offline hints are never capped. |
| Media returns 404 | The file must be inside `DATA_DIR/media/` and referenced as `/media/<name>`. |
| Lesson edits don't appear | Seeding only inserts missing rows and text updates need a `CONTENT_REVISION` bump — see the content guide. |
| Blank SPA in production | Build `apps/web` first; the API serves `apps/web/dist` only when it exists. |

To start completely over, stop the app and delete `DATA_DIR/kidlab.sqlite` (this
resets profiles, projects, lessons, accounts, and invites). The full
symptom → cause → command → fix list is in
[docs/DEBUGGING.md](docs/DEBUGGING.md).

### Security and limitations

KidLab is a **teaching sandbox, not a security boundary**. `/api/run` spawns a
child process with an empty environment, a temporary working directory, a
timeout, and a memory cap — but a determined program may still escape via
language-runtime features. **Do not expose KidLab to untrusted internet users**,
never mount the Docker socket into the container, and run it on a trusted home
network.

Access control is enforced server-side: the parent area requires the parent
session, kid accounts carry the `kid` role, and anonymous or kid requests that
touch another profile get 401/403. The preview iframe uses `sandbox="allow-scripts"`
without `allow-same-origin`, the LLM endpoint comes from server environment or the
parent-only runtime settings, and every request body is capped at 2 MB. When KidLab sits behind a TLS reverse
proxy, set `TRUST_PROXY` so per-IP login lockout and rate limits see the real
client. The full threat model, residual risks, and accepted risks are in
[docs/SECURITY.md](docs/SECURITY.md) and [SECURITY.md](SECURITY.md).

`npm audit --omit=dev` is clean in both apps at release time. Re-run it after any
dependency change and review upgrades deliberately before exposing the app beyond
a trusted network.

### Documentation

- [AGENTS.md](AGENTS.md) — operating manual: commands, definition of done, file
  ownership for parallel work.
- [docs/PLAN.md](docs/PLAN.md) — curriculum state: every module, what is built,
  what is next.
- [docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md) — authoring rules for lessons and
  puzzles.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — module map, database schema, API
  routes, startup and seed, Docker and volume layout.
- [docs/DEPLOY.md](docs/DEPLOY.md) — home-server topology, reverse proxy, settings
  matrix, backup/restore, and the release flow.
- [docs/INVARIANTS.md](docs/INVARIANTS.md) — numbered, testable rules with where
  each lives in code.
- [docs/DEBUGGING.md](docs/DEBUGGING.md) — symptom → cause → command → fix.
- [docs/GAMIFICATION.md](docs/GAMIFICATION.md) — scoring, week boundaries, caps,
  badges, privacy, and anti-dark-pattern rules.
- [docs/SECURITY.md](docs/SECURITY.md) — trust boundaries, threats, mitigations and
  residual risks.
- [docs/UI-SPEC.md](docs/UI-SPEC.md) — kid-friendly UI specification.
- [docs/decisions/](docs/decisions/) — ADRs for the load-bearing choices, including
  [0007 — multi-user auth](docs/decisions/0007-multi-user-auth.md).

### Project layout

```
.
├─ apps/
│  ├─ api/        Fastify 5 + Drizzle + better-sqlite3
│  │  └─ src/data/   seeded curriculum
│  └─ web/        React 19 SPA, built separately and served by the API
├─ docs/          architecture, invariants, security, UI spec, ADRs
├─ docker/        Dockerfile (3 stages) + compose (local and homeserver) + .env.example
├─ install.sh     macOS / Linux / WSL installer
├─ install.ps1    Windows installer
├─ .env.example   optional infrastructure overrides (no .env is required)
├─ data/          runtime only: SQLite + media (not in git)
├─ README.md
└─ LICENSE
```

## 6. Credits

- **Created and maintained by** [Niels Emmer](https://github.com/niels-emmer).
- **AI pair-programmers.** KidLab was built with heavy AI assistance: coding agents
  running in [OpenCode](https://opencode.ai) inside an
  Orchestrator-managed multi-agent workflow, including **DeepSeek V4.1 Flash**,
  which captured the screenshots, wrote the community files, and restructured this
  README, and the earlier sessions that built multi-user accounts, invites, and the
  auth migration. All product direction, curriculum decisions, and review stayed
  with the human maintainer.
- **Built with** [React](https://react.dev), [Vite](https://vite.dev),
  [Tailwind CSS](https://tailwindcss.com), [Fastify](https://fastify.dev),
  [Drizzle ORM](https://orm.drizzle.team), [better-sqlite3](https://github.com/WiseLibs/better-sqlite3),
  [CodeMirror](https://codemirror.net), [Nodemailer](https://nodemailer.com),
  [Radix UI](https://www.radix-ui.com), and [lucide](https://lucide.dev). The UI
  primitives are hand-rolled in the spirit of [shadcn/ui](https://ui.shadcn.com).
- **Docs conventions** from [Keep a Changelog](https://keepachangelog.com) and
  [Semantic Versioning](https://semver.org); the
  [Contributor Covenant](https://www.contributor-covenant.org) for the code of
  conduct.
- **Thanks to every kid** who tested a puzzle, found a bug, and asked "but why?".

## License

[MIT](LICENSE) © 2026 Niels Emmer
