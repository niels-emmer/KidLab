# Architecture

## System shape

One Node process serves everything on one port. There is no reverse proxy, no
separate web server, no message queue, and no WebSocket.

```
                        ┌──────────────────────────────────────────────┐
   browser              │  Fastify (apps/api/src/index.ts) on :3000    │
   ┌─────────────┐      │                                              │
   │ React SPA   │─HTTP▶│  /            static apps/web/dist (SPA)     │
   │ (apps/web)  │      │  /api/*       JSON routes                    │
   │             │      │  /media/*     Range-capable file stream      │
   │  ┌────────┐ │      │                                              │
   │  │ iframe │ │      │      ┌───────────────┐                       │
   │  │srcdoc  │ │      │      │ better-sqlite3│  ${DATA_DIR}/         │
   │  │sandbox │ │      │      │  + Drizzle    │  kidlab.sqlite        │
   │  └────────┘ │      │      └───────────────┘                       │
   └─────────────┘      │      ┌───────────────┐                       │
       postMessage      │      │ child_process │ spawn(node|python3)   │
       (console only)   │      │  784 runtime  │ temp cwd, empty env   │
                        │      └───────────────┘                       │
                        │      ┌───────────────┐                       │
                        │      │ fetch()       │ --optional--> LLM API │
                        │      └───────────────┘  (LLM_BASE_URL)       │
                        └──────────────────────────────────────────────┘
```

Two independent execution paths for child code:

| Path | Runs where | Used by | Isolation |
| --- | --- | --- | --- |
| Preview | browser iframe, `srcdoc` | Studio / Challenge live preview | `sandbox="allow-scripts"` + CSP meta (`INV-3`) |
| Runner | server child process | `POST /api/run` (API only; no UI caller yet) | `spawn`, 3 s, 64 MB JS / 128 MB Python, empty env (`INV-4`) |

## Module map

```
apps/api/
  src/index.ts            buildApp(): helmet, CORS, body parser, route registration,
                          /media, static SPA + fallback. start(): initDb, seed, listen.
  src/env.ts              All env parsing; `paths.sqlite`, `paths.media`, llmConfigured().
  src/db/index.ts         initDb/getDb/getSqlite; WAL, foreign_keys, busy_timeout=5000.
  src/db/ddl.ts           Idempotent CREATE TABLE IF NOT EXISTS statements.
  src/db/schema.ts        Drizzle table definitions (source of truth for query shapes).
  src/db/seed.ts          seedIfNeeded(): sentinels v1/v2 + CONTENT_REVISION revisions.
  src/data/curriculum.ts  Stage 2 seeds (modules 9-14), starter code inline.
  src/data/logic-curriculum.ts  Stage 1 seeds (modules 1-8): unplugged + puzzles.
  src/lib/ruleworld.ts    Rule-world/choice puzzle types, simulator, grading.
  src/routes/*.ts         health, config, setup, profiles, projects, lessons,
                          challenges, run, mentor, agent, parent.
  src/lib/sandbox.ts      runCode(): JS harness + Python prelude, spawn/timeout.
  src/lib/mentor.ts       MENTOR_SYSTEM_PROMPT, offlineMentor() rules, callLlm().
  src/lib/agent.ts        planStage / diffStage (LCS unified diff) / testStage (vm).
  src/lib/checks.ts       File checks for `kind:'code'` (includes/regex/jsEval/custom).
  src/lib/media.ts        serveMedia(): traversal guard + HTTP Range (206/416).
  src/lib/pin.ts          scrypt hash / timingSafeEqual verify.
  src/lib/store.ts        settings helpers, dayKey, ai_usage counters.
  src/lib/validate.ts     Zod schemas for every request body.
  src/lib/http.ts         fail/notFound/badRequest, requireParent, toIso.

apps/web/
  src/main.tsx            ErrorBoundary > ThemeProvider > ToastProvider > Router > Profile.
  src/App.tsx             Routes; lazy-loads ChallengeDetail and StudioEditor (CodeMirror).
  src/components/AppShell.tsx  Header nav, profile chip, theme toggle, footer, PageHeading.
  src/components/SandboxPreview.tsx  buildSrcdoc + console bridge + message-source check.
  src/components/EditorWorkspace.tsx Code/Preview/Console panes, resizable split (lg+).
  src/components/CodeEditor.tsx      CodeMirror 6, oneDark, JS lint via parse-only.
  src/components/ExplorerBuilder.tsx Guided block builder -> generated files.
  src/components/AgentWorkflow.tsx   Spec -> Plan -> Diff -> Approve -> Test.
  src/components/MentorDrawer.tsx    Radix Dialog side sheet, 4 mentor modes.
  src/pages/*.tsx         Launch, Home, Learn, LessonDetail, Challenges, ChallengeDetail,
                          Studio, StudioEditor, Parent (+ parent/ tabs).
  src/lib/api.ts          Typed fetch client, ApiError, sessionStorage PIN.
  src/lib/templates.ts    5 starter templates + explorer template generator.
  src/lib/storage.ts      localStorage: completed challenges, profile id, theme.
  src/index.css           HSL design tokens, .touch-target, prose styles.
```

## Database schema

SQLite, WAL mode, `foreign_keys=ON` (note: no FK constraints are declared; deletion is
manual and transactional in `routes/profiles.ts`). Timestamps are epoch **ms**
(`INV-9`). JSON columns are `TEXT` in DDL and `{ mode: 'json' }` in Drizzle.

| Table | Columns |
| --- | --- |
| `profiles` | `id` TEXT PK · `name` · `avatar` · `tier` CHECK(explorer,builder) · `daily_ai_limit` INT default 50 · `created_at` INT |
| `lessons` | `id` PK · `slug` (unique idx) · `title` · `summary` · `tier` CHECK(explorer,builder,both) · `ord` (idx) · `content_md` · `diagram` JSON null · `video_url` null · `video_path` null · `starter` JSON · `kind` CHECK(code,unplugged) default `code` · `created_at` |
| `challenges` | `id` PK · `slug` (unique idx) · `title` · `summary` · `tier` · `ord` (idx) · `instructions_md` · `starter_files` JSON · `hints` JSON · `checks` JSON · `kind` CHECK(code,ruleworld,choice) default `code` · `puzzle` JSON null · `created_at` |
| `projects` | `id` PK · `profile_id` (idx) · `title` · `template` · `files` JSON · `created_at` · `updated_at` |
| `project_versions` | `id` PK · `project_id` (idx) · `label` · `files` JSON · `created_at` |
| `mentor_logs` | `id` PK · `profile_id` (idx) · `mode` · `provider` · `code` JSON · `question` null · `reply` · `created_at` |
| `ai_usage` | `id` PK · `profile_id` · `day` TEXT `YYYY-MM-DD` · `count` INT — unique `(profile_id, day)` |
| `settings` | `key` PK · `value` JSON — holds `parent_pin`, `daily_ai_limit_default`, `seeded_v1`, `seeded_v2`, `content_revision`, `setup_complete` |

`projects.files`, `project_versions.files`, `challenges.starter_files`, and
`mentor_logs.code` all hold `{ html, css, js }`.

## API routes

All JSON under `/api`. Errors: `{"error":{"code","message"}}`. Body limit 2 MB.

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/api/health` | `{status,uptime,version}` for Docker healthcheck | — |
| GET | `/api/config` | LLM status, default daily limit, template gallery, media presence, `needsSetup` | — |
| POST | `/api/setup` | One-time first-run: `{parentPin, children[1-4]}` → create PIN + profiles, mark complete; `409 already_setup` afterwards | — |
| GET | `/api/profiles` | Profiles incl. `aiUsedToday`, sorted by `createdAt` | — |
| POST | `/api/profiles` | Create profile | — |
| PATCH | `/api/profiles/:id` | Rename / avatar / tier / limit | — |
| DELETE | `/api/profiles/:id` | Cascade delete projects, versions, logs, usage (transaction) | — |
| GET | `/api/profiles/:id/projects` | Project summaries, newest first | — |
| GET | `/api/projects/:id` | Full project incl. files | — |
| POST | `/api/projects` | Create project (validates profile exists) | — |
| PUT | `/api/projects/:id` | Save; auto-snapshot when files changed and ≥60 s since last | — |
| DELETE | `/api/projects/:id` | Delete project + its versions | — |
| GET | `/api/projects/:id/versions` | Version list (metadata only) | — |
| POST | `/api/projects/:id/versions` | Manual snapshot (`label` optional) | — |
| POST | `/api/projects/:id/versions/:versionId/restore` | Restore files from version | — |
| GET | `/api/lessons` | `?tier=explorer\|builder` filter (includes `both`) | — |
| GET | `/api/lessons/:slug` | Full lesson incl. `starter` | — |
| POST | `/api/lessons` | Create lesson (ord = max+1) | **Parent** |
| PUT | `/api/lessons/:id` | Partial update | **Parent** |
| DELETE | `/api/lessons/:id` | Delete | **Parent** |
| GET | `/api/challenges` | `?tier=` filter | — |
| GET | `/api/challenges/:slug` | Full challenge; `checks` reduced to `{id,label}`; puzzle answer keys stripped | — |
| POST | `/api/challenges/:slug/simulate` | Body `{ruleIds,ticks}`; rule-world trace, ungraded | — |
| POST | `/api/challenges/:slug/check` | Body `{files, puzzle?}`; grades by `kind` + `earnedHint` | — |
| POST | `/api/run` | Run JS/Python; rate limit `RATE_LIMIT_RUN_MAX`/min | — |
| POST | `/api/mentor` | Hint; rate limit 30/min; daily cap only for LLM | — |
| GET | `/api/mentor/logs` | `?profileId=`, newest first | **Parent** |
| POST | `/api/agent` | `plan` / `diff` / `test` stage; requires existing profile | — |
| POST | `/api/parent/login` | `{pin} -> {ok}` | PIN in body |
| GET | `/api/parent/settings` | `{pinEnabled,pinIsDefault,llmConfigured,llmModel,dailyAiLimitDefault}` | **Parent** |
| PUT | `/api/parent/settings` | `{dailyAiLimitDefault}` | **Parent** |
| PUT | `/api/parent/pin` | `{currentPin,newPin}` → re-hash; wrong current → `401 bad_pin` | **Parent** |
| GET | `/media/*` | Local media with HTTP Range | — |

**Parent** = `X-Parent-Pin` header must match the stored scrypt hash.

## Startup and seed sequence

1. `start()` → `initDb()`: create `DATA_DIR`, `DATA_DIR/media`, open
   `kidlab.sqlite`, set WAL / `foreign_keys` / `busy_timeout`, run `DDL`.
2. `seedIfNeeded()` runs in generations, all idempotent:
   - **v1** (`seeded_v1`): demo profiles (`prof_alex` builder 🚀, `prof_sam`
     explorer 🐣) **only when `SEED_DEMO_PROFILES` is enabled**; the original
     modules; `parent_pin` (see below); `daily_ai_limit_default` (50). Demo
     seeding also writes `setup_complete`.
   - **v2** (`seeded_v2`): inserts Stage 1 (modules 1-8) and re-slots every `ord`
     so the pre-syntax modules come first.
   - **content revisions** (`content_revision` < `CONTENT_REVISION`): inserts any
     new rows, then overwrites the authored fields of slugs listed in
     `REFRESHED_*_SLUGS`, then deletes `RETIRED_CHALLENGE_SLUGS`. Order matters:
     insert before overwrite, or a row introduced by a revision never appears.
   - **setup migration**: if `setup_complete` is absent but at least one profile
     and `parent_pin` exist, mark it complete. Legacy databases therefore never
     show the wizard; only a fresh non-demo database stays `needsSetup: true`.
   Total seed: **14 lessons, 18 challenges** (8 code, 7 rule world, 3 choice).

   The first-boot PIN is resolved once: `PARENT_PIN` when set; otherwise a random
   6-digit PIN printed once to the log in production (`FIRST-BOOT PARENT PIN: …`),
   or `1234` in development. Only the salted hash is stored. `GET /api/config`
   reports `needsSetup` from the `setup_complete` sentinel; `POST /api/setup`
   creates the PIN and profiles in one transaction, and a boot-time warning fires
   when a production install still verifies as `1234`.
3. `buildApp()`: helmet (CSP disabled here because the SPA sets its own iframe CSP),
   body parser that accepts empty JSON bodies as `{}`, CORS only when not production,
   rate-limit plugin registered but non-global, routes, `/media`, static SPA.
4. `listen({ port, host: '0.0.0.0' })`; SIGINT/SIGTERM close app and DB.

`resolveWebDist()` tries `WEB_DIST`, `../../web/dist` (relative to `dist/`),
`apps/web/dist`, `web/dist`, `../web/dist`, and serves the first with `index.html`.

## Static SPA serving and fallback

- `@fastify/static` registers `root: webDist`, `prefix: '/'`, `index: ['index.html']`.
- `setNotFoundHandler`: `/api` or `/media` → JSON 404; otherwise → `index.html`
  when `webDist` exists, else JSON 404. This is what makes deep links like
  `/learn/game-loop-physics` work on refresh (**INV-13**).
- Hashed assets are served from `/assets/*`; there is no cache-busting proxy layer.

## Docker single-container model

Three stages in `docker/Dockerfile`, all `node:22-bookworm-slim`:

1. **web-builder** — `COPY apps/web`, `npm ci || npm install`, `npm run build`.
2. **api-builder** — installs `python3 make g++` (better-sqlite3 native build),
   `npm ci || npm install`, `npm run build`, `npm prune --production`.
3. **runtime** — installs `python3` (for the Python sandbox), copies pruned
   `node_modules` + `dist` + built `apps/web/dist`, `mkdir -p /data && chown node`,
   `USER node`, `EXPOSE 3000`, healthcheck against `/api/health`, `CMD node apps/api/dist/index.js`.

Compose mounts `./data:/data`, publishes `3000:3000`, sets `NODE_ENV=production`
(CORS off), `restart: unless-stopped`, and duplicates the healthcheck.

Volume layout:

```
DATA_DIR/
├─ kidlab.sqlite      (+ -wal / -shm while running)
└─ media/             .mp4 .webm .mov .mp3 .wav .ogg .png .jpg .jpeg .gif .svg .webp
```

`.dockerignore` excludes `**/node_modules`, `**/dist`, `data`, `docker/data`,
`apps/api/data`, `**/*.sqlite*`, `.env`, and `*.md` (except `README.md`) — so docs
and `AGENTS.md` are deliberately not baked into the image.

## Known constraints

- **Single replica only.** SQLite is single-writer; two containers on one file will
  produce `SQLITE_BUSY` despite `busy_timeout=5000`.
- **No WebSocket / SSE.** The preview console is client-side only; there is no
  server-push channel. Adding live collaboration would require a new transport.
- **No migrations framework.** `ddl.ts` is additive-only; changing a column type
  means a manual migration or a fresh `DATA_DIR`.
- **Synchronous SQLite calls.** better-sqlite3 is sync; a large query blocks the
  event loop. Acceptable at family scale, not for many concurrent users.
- **No auth beyond the parent PIN.** Profile selection is a local-storage choice, not
  an identity. Any device on the LAN can pick any profile (`docs/SECURITY.md`).
- **No server-side progress tracking.** Challenge completion lives in
  `localStorage` (`apps/web/src/lib/storage.ts`), so it is per-browser.
- **`/api/run` has no UI caller.** The Studio previews in the iframe instead; the
  runner exists for API use and future features.
