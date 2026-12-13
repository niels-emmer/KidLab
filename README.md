# KidLab

> A self-hosted family coding playground: one container, one SQLite file, and a
> 19-lesson road that teaches kids to think before they type.

[![CI](https://github.com/niels-emmer/KidLab/actions/workflows/ci.yml/badge.svg)](https://github.com/niels-emmer/KidLab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 22+](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](apps/api/package.json)
[![Docker](https://img.shields.io/badge/docker-compose-2496ED?logo=docker&logoColor=white)](docker/docker-compose.yml) [![Version: 2.1.1](https://img.shields.io/badge/version-2.1.1-blue.svg)](CHANGELOG.md)

## What it is

KidLab is a self-hosted coding and AI playground for families. It runs as one
container — a React app, a Fastify API and a SQLite database — with **no
telemetry, no analytics, no CDN and no outbound call** unless you connect an
OpenAI-compatible LLM or an SMTP server.

It is built for kids roughly 6–11 and a parent. **Explorer** tier uses big
controls, read-aloud text and no-typing puzzles; **Builder** tier writes real
HTML, CSS and JavaScript. One parent account manages invites, per-child AI help
limits and settings. There is no cloud account.

## Screenshots

<p align="center">
  <img src="docs/screenshots/launch.png" alt="KidLab sign-in on an illustrated Explorer classroom backdrop" width="860">
</p>

<p align="center"><em>Every kid has their own account, progress, projects and AI limit.</em></p>

<p align="center">
  <img src="docs/screenshots/road.png" alt="Road to Coding: six chapters, current status and lesson progress" width="860">
</p>

<p align="center"><em>The road is linear: finish a lesson, pass its exercises, and the next one opens.</em></p>

| A lesson: the big idea and “A closer look” | After the gate: ask, understand, exercises |
| --- | --- |
| <img src="docs/screenshots/lesson.png" alt="A lesson showing The big idea and the A closer look examples table" width="420"> | <img src="docs/screenshots/exercises.png" alt="The lesson ask box, the Understand the lesson? gate and a revealed exercise" width="420"> |

| Home: continue your road | Trophies: points, rank and status |
| --- | --- |
| <img src="docs/screenshots/home.png" alt="Alex's home base with Continue your road, trophies and a saved project" width="420"> | <img src="docs/screenshots/scoreboard.png" alt="The trophy board with points, rank and the Box Builder status chip" width="420"> |

| Play a rule-world puzzle | Build in the Studio |
| --- | --- |
| <img src="docs/screenshots/challenge-ruleworld.png" alt="The Cat and the Door rule-world challenge with two rooms and rule cards" width="420"> | <img src="docs/screenshots/studio-editor.png" alt="The Studio editor with HTML, a live preview and the console" width="420"> |

| A chapter certificate | Grown-ups dashboard |
| --- | --- |
| <img src="docs/screenshots/certificate.png" alt="A printable chapter certificate for Alex, Lines & Boxes" width="420"> | <img src="docs/screenshots/parent.png" alt="The Grown-ups dashboard with family stats, kid status chips and certificates" width="420"> |

## How a kid uses it

- **Road.** Six chapters and 19 lessons, one step at a time. A road lesson
  unlocks only after the previous one is mastered.
- **One gate per lesson.** Read the idea and examples, ask for help, then press
  **Let's do some exercises**; the exercises appear in place.
- **Exercises must pass.** A lesson is mastered only when every gating exercise
  passes. A miss is part of the loop, not a failure.
- **Status and certificates.** Completed chapters move a child up the status
  ladder and earn a printable chapter certificate.
- **Play and Make.** 34 challenges give free practice, and the Studio's 20
  starters let a child build something of their own.

## Features

- **A 6-chapter, 19-lesson road** with 26 gating exercises and **34 challenges**
  across seven puzzle kinds, with grading and point awards kept on the server.
- **Four learning-flow sandboxes** — Turtle Studio, Step Sequencer, Rule
  Playground and Page Builder — plus a code editor with live preview.
- **A real Studio:** 20 starter templates, per-template Explorer controls,
  console, autosave and version history.
- **AI help that aims to hint, not spoil.** Offline by default; point it at any
  OpenAI-compatible API. Per-lesson and per-day caps are enforced server-side.
- **Points, status and certificates**, all server-awarded. The family board can
  be switched off while each child keeps their own score.
- **A parent dashboard** for profiles, invites, lesson editing, mentor logs,
  certificates, family stats and runtime settings.
- **Private by default.** No telemetry, analytics, external fonts or CDNs; no
  third-party calls unless you opt in to an LLM or SMTP.

## Quick start

Requires Docker Engine/Desktop with Compose **2.24+** and git. No `.env` file is
required.

macOS / Linux / WSL:

```bash
curl -fsSL https://raw.githubusercontent.com/niels-emmer/KidLab/main/install.sh | bash
```

Windows (PowerShell 5.1+ / 7+):

```powershell
irm https://raw.githubusercontent.com/niels-emmer/KidLab/main/install.ps1 | iex
```

The installer clones to `~/kidlab`, builds the container, publishes **port
3000**, and prints the one-time setup token. Open the URL, enter the token,
create the parent account, then invite kids. The app reads `PORT` (default
`3000`) and `DATA_DIR` (default `./data`, `/data` in Docker); the local compose
file publishes `${KIDLAB_PORT:-3000}`.

Proxy mode, the first-run token, backup/restore, upgrades and manual Docker are
in [docs/DEPLOY.md](docs/DEPLOY.md).

## Configuration

Most settings live in **Grown-ups → Settings** and apply on the next request.
This is the usual handful; the full reference is
[docs/DEPLOY.md](docs/DEPLOY.md).

| Variable | Default | Use |
| --- | --- | --- |
| `KIDLAB_PORT` | `3000` | Host port for the local compose file |
| `KIDLAB_DATA` | `./data` | Host data directory for local compose |
| `PORT` / `DATA_DIR` | `3000` / `./data` | App port and data path (env only) |
| `APP_URL` | *(empty)* | Public URL for invite/reset links |
| `TRUST_PROXY` | `false` | Real client IP behind a reverse proxy |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | *(empty)* | Optional OpenAI-compatible mentor |
| `SMTP_HOST` / `SMTP_FROM` | *(empty)* | Optional invite and reset email |
| `SEED_DEMO_PROFILES` | `false` in production | Demo accounts `parent`/`alex`/`sam` |

Secrets are write-only in Settings and never returned to the browser.

## Development

```bash
npm --prefix apps/api install
npm --prefix apps/web install

npm --prefix apps/api run dev     # API on :3000 (tsx watch)
npm --prefix apps/web run dev     # Vite on :5173, proxies /api and /media

npm --prefix apps/api run test
npm --prefix apps/web run test
npm --prefix apps/api run typecheck && npm --prefix apps/web run typecheck
npm --prefix apps/api run build && npm --prefix apps/web run build
```

The API serves `apps/web/dist` at `/` when it exists. For the module map,
schema, routes and seed, read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and
[AGENTS.md](AGENTS.md).

## Documentation

- [docs/README.md](docs/README.md) — the docs index: what each file owns.
- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — module map, schema, routes, startup.
- [DEPLOY.md](docs/DEPLOY.md) — proxy, first-run token, env reference, backup, upgrades, Docker.
- [CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md) — lesson, concept and puzzle authoring.
- [GAMIFICATION.md](docs/GAMIFICATION.md) — points, status, badges and privacy.
- [INVARIANTS.md](docs/INVARIANTS.md) — numbered rules and where each lives.
- [UI-SPEC.md](docs/UI-SPEC.md) — the kid-friendly design language.
- [ROADMAP.md](docs/ROADMAP.md) — current state, decisions and future work.
- [ROAD-ART.md](docs/ROAD-ART.md) — the Paper Path art system.
- [SECURITY.md](docs/SECURITY.md) — trust boundaries and residual risks.
- [DEBUGGING.md](docs/DEBUGGING.md) — symptom → cause → command → fix.
- [decisions/](docs/decisions/) · [CHANGELOG.md](CHANGELOG.md) — ADRs and release history.

## Security & privacy

- **Local-only by default.** Run it on a trusted home network; not hardened for untrusted internet users.
- The preview iframe is `sandbox="allow-scripts"` **without**
  `allow-same-origin`, with a CSP that blocks network egress.
- No telemetry, analytics, external fonts or CDNs. AI and email are opt-in.
- The parent area requires the parent session; kid requests cannot touch another
  profile.
- Everything lives in one data directory or volume — back it up before upgrades.

The full threat model is in [docs/SECURITY.md](docs/SECURITY.md).

## License and credits

[MIT](LICENSE) © 2026 Niels Emmer. Built with React, Vite, Tailwind CSS,
Fastify, Drizzle ORM, better-sqlite3, CodeMirror, Nodemailer and Radix UI.
Created and maintained by [Niels Emmer](https://github.com/niels-emmer), with
heavy AI pair-programming in [OpenCode](https://opencode.ai); product and
curriculum decisions stayed with the human maintainer.
