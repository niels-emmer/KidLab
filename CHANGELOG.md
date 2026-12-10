# Changelog

All notable changes to KidLab are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-10

First public release.

### Added

- **Two-stage curriculum** — 14 modules: eight unplugged logic modules (statements,
  if/then, if/else, and·or·not, sequencing, events, loops, variables) followed by
  six Stage 2 modules (first screen, first game, debugging, how AI learns, prompt
  engineering, agentic build).
- **Three challenge kinds** — multiple-choice, declarative rule-world puzzles
  simulated over fixture worlds, and code challenges graded server-side.
- **Studio** — five starter templates, HTML/CSS/JS CodeMirror editors, sandboxed
  live preview, console, automatic and manual version history with restore.
- **Mentor** — deterministic offline hints by default; optional OpenAI-compatible
  LLM mode with hint-only first replies and per-profile daily AI caps.
- **Agent workflow** — `plan` / `diff` / `test` stages for the agentic build lesson.
- **First-run onboarding** — parent PIN, 1–4 child profiles, setup summary; demo
  profiles (Alex and Sam) for a zero-friction demo.
- **Parent dashboard** — PIN-protected profile CRUD, lesson authoring, mentor logs,
  AI limits, PIN change, and default-PIN warning.
- **Sandboxed runner** — JS and Python in a child process with a 3 s timeout, a
  64 MB V8 cap, an empty environment, and a throwaway working directory.
- **Local media** — MP4/webm/audio/images served from `DATA_DIR/media` with HTTP
  Range support.
- **Single-container deployment** — three-stage Dockerfile, Docker Compose file,
  healthcheck, and non-root runtime user.

### Security

- Preview iframe uses `sandbox="allow-scripts"` only, with an opaque origin and a
  `default-src 'none'` CSP.
- Parent PIN stored as a salted `scrypt` hash; never written in plaintext.
- LLM endpoint read from server environment only; 20 s timeout and capped output.
- 2 MB request-body cap and per-route rate limits.
- No telemetry, analytics, external fonts, or runtime CDN calls.
