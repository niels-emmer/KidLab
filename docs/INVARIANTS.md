# Invariants

Numbered, testable rules. Each states the rule, why it exists, and where it lives.
A change that violates one is a bug even if tests are green. Treat the "Where"
column as the place to check first.

**Scope:** every rule applies to `apps/api` and `apps/web` unless stated.

---

### INV-1 — API response shapes are stable

- **Rule.** Project files are always `{ html, css, js }`. A mentor reply is always
  `{ reply, provider: "llm"|"offline", usage: { used, limit, remaining }, logId }`.
  Agent responses are discriminated on `stage`: `{stage:"plan", plan, questions}`,
  `{stage:"diff", diffs}`, `{stage:"test", tests, passed}`. Errors are always
  `{ error: { code, message } }`.
- **Why.** The web client types (`apps/web/src/lib/api.ts`) and any `curl` consumer
  depend on it. Silent shape drift shows up as a blank screen, not a type error.
- **Where.** `apps/api/src/lib/validate.ts` (`filesSchema`), `apps/api/src/routes/mentor.ts`,
  `apps/api/src/routes/agent.ts`, `apps/api/src/lib/http.ts` (`fail`).

### INV-2 — Identity is a session; parent routes require the parent role

- **Rule.** Every non-public route requires a valid `kidlab_session` cookie resolved
  through the `sessions` table (`resolveSession`). Parent-only routes
  (`GET /api/profiles`, profile writes, invites, kid-password set, mentor logs,
  lesson writes, parent settings, family stats, view-as preview) require
  `account.role === 'parent'`. A kid request
  may only act on its own linked `profile_id`; a body/param `profileId` that differs
  is `403`. Public allowlist: `GET /api/health`, `GET /api/config`, lesson and
  challenge reads, challenge simulate, auth login/logout/password reset, invite
  preview/accept, media, and `POST /api/setup[/migrate]` (only before a parent
  exists). Session tokens are random, stored only as SHA-256 hashes, and sent in an
  `HttpOnly`, `SameSite=Lax` cookie (`Secure` on HTTPS). The separate
  `kidlab_preview` marker is honoured only for a parent session and never grants
  parent-only access.
- **Why.** Profile selection is no longer an identity, and an open API let any device
  on the network read or change any learner's work. The parent surface must be
  provably the parent, not a guessable header.
- **Where.** `apps/api/src/lib/http.ts` (`requireSession`, `requireParentSession`,
  `requireProfileAccess`), `apps/api/src/lib/session.ts`, and every route module.
  `lib/pin.ts` remains only for the one-time legacy migration.

### INV-3 — The sandbox iframe is `sandbox="allow-scripts"` only

- **Rule.** The preview iframe uses exactly `sandbox="allow-scripts"`. Never add
  `allow-same-origin`, `allow-top-navigation`, `allow-popups`, or `allow-forms`.
  The preview document carries exactly this CSP meta tag:

  ```
  default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:;
  ```

  Console output reaches the parent only through `postMessage` sent *from* the
  iframe; the parent accepts a message only when `event.source === iframe.contentWindow`.
  `allow="autoplay"` is granted deliberately so a tap inside the preview can
  start synthesised audio; the `sandbox` attribute and the CSP string are unchanged.
- **Why.** `allow-same-origin` combined with `allow-scripts` lets the frame reach the
  parent origin and defeats the sandbox. The CSP blocks network egress from child code.
- **Where.** `apps/web/src/components/SandboxPreview.tsx` (`buildSrcdoc`,
  `CONSOLE_BRIDGE`, the `handleMessage` source check).

#### PNG export bridge

Downloads are blocked inside the sandbox (no `allow-downloads`), so a template
that wants to keep what it made posts to the parent instead:

```js
parent.postMessage(
  { type: "kidlab-save", dataUrl: canvas.toDataURL("image/png"), filename: "my-sprite" },
  "*",
);
```

`apps/web/src/lib/export.ts` is the only reader. It keeps the
`event.source === iframe.contentWindow` check, then requires `dataUrl` to start
with exactly `data:image/png;base64,`, decodes it and rejects anything over
2 MiB, and sanitises `filename` to `[a-z0-9-_]{1,60}` (default
`kidlab-artwork`). Anything that fails is dropped with one `console.warn` on the
parent — never an exception into the child. `KIDLAB.exportPng(canvas, name)` in
the injected prelude is the template-facing wrapper. This is the only new
file-write path in the app and it never loosens the `sandbox` attribute or CSP.

### INV-4 — The server runner spawns without a shell

- **Rule.** `POST /api/run` uses `child_process.spawn` with an argument array, never
  `sh -c` / `exec`. JS runs with `--max-old-space-size=64`, wall-clock timeout
  **3000 ms** (`SANDBOX_TIMEOUT_MS`), `SIGKILL` on timeout, `env: {}`, a throwaway
  `mkdtemp` working directory deleted afterwards, and only `pipe` stdio. Python runs
  behind a prelude that blocks `open`, `os`, `socket`, `subprocess`, `importlib`, and
  similar, with a best-effort `RLIMIT_AS` of 128 MB.
- **Why.** A shell would re-introduce quoting/injection and inherit environment
  secrets. Empty env + temp cwd means user code can neither read config nor persist.
- **Where.** `apps/api/src/lib/sandbox.ts` (`runCode`, `JS_HARNESS`, `PY_PRELUDE`),
  `apps/api/src/env.ts` (`sandboxTimeoutMs`, `sandboxMaxMemoryMb`).

### INV-5 — Never mount the Docker socket

- **Rule.** No `docker.sock` volume, no `--privileged`, no added capabilities in
  `docker/docker-compose.yml` or the Dockerfile.
- **Why.** The runner is a teaching sandbox, not a security boundary. A socket mount
  converts a soft sandbox into host root.
- **Where.** `docker/docker-compose.yml`, `docker/Dockerfile`, `README.md`.

### INV-6 — Data lives under `DATA_DIR`, seed is idempotent

- **Rule.** SQLite is `${DATA_DIR}/kidlab.sqlite`; media is `${DATA_DIR}/media`.
  Schema bootstraps with `CREATE TABLE IF NOT EXISTS` DDL on every boot, plus
  column migrations guarded by `PRAGMA table_info` (`COLUMN_MIGRATIONS`) so a
  column can be added to an existing database. Seeding is idempotent and runs in
  generations: structural inserts behind the sentinels `settings.seeded_v1` /
  `seeded_v2`, and authored-text updates behind `settings.content_revision`.
  Every insert also uses `ON CONFLICT DO NOTHING`.
- **Why.** Re-running the container must never duplicate lessons, never wipe
  profiles or projects, and never lose a learner's work. A content revision may
  overwrite *seed* rows (that is the point of `REFRESHED_*_SLUGS`), but must not
  touch `profiles`, `projects`, `project_versions`, `mentor_logs` or `ai_usage`.
- **Where.** `apps/api/src/env.ts` (`paths`), `apps/api/src/db/ddl.ts`
  (`DDL`, `COLUMN_MIGRATIONS`), `apps/api/src/db/seed.ts` (`seedIfNeeded`,
  `CONTENT_REVISION`).

### INV-7 — Zero telemetry, zero external assets

- **Rule.** No analytics, no error reporting service, no external fonts, no CDN
  scripts or styles. The only permitted runtime egress is (a)
  `${LLM_BASE_URL}/chat/completions` when `LLM_API_KEY` and `LLM_MODEL` are set and
  (b) SMTP to the operator-configured `SMTP_HOST` when `SMTP_HOST` and `SMTP_FROM`
  are set. Both are opt-in and blank by default. YouTube embeds are opt-in via
  lesson `videoUrl` (privacy-enhanced `youtube-nocookie.com` domain), not a
  platform default.
- **Why.** The product promise is "nothing leaves the house" unless the operator
  deliberately connects a service. A single font link breaks it and leaks the
  family's IP to a third party.
- **Where.** `apps/web/index.html` (system font stack via Tailwind `fontFamily`),
  `apps/web/src/index.css`, `apps/api/src/lib/mentor.ts` (`callLlm`),
  `apps/api/src/lib/mailer.ts` (`sendMail`), `apps/api/src/env.ts`
  (`llmConfigured`, `mailerConfigured`).

### INV-8 — The daily AI cap is enforced server-side; offline mentor always works

- **Rule.** Each profile has `daily_ai_limit` (default 50). Before a real LLM call,
  the server checks today's count and returns 429 `{"error":{"code":"ai_limit"}}` when
  exhausted. Offline (rule-based) hints are never capped and never increment usage.
  Only a successful LLM reply increments `ai_usage`.
- **Why.** A client-side cap is advisory; the cost boundary must be server-side. Kids
  must never be locked out of the *learning* experience, only the paid one.
- **Where.** `apps/api/src/routes/mentor.ts`, `apps/api/src/lib/store.ts`
  (`getUsageCount`, `incrementUsage`, `dayKey`).

### INV-9 — Timestamps are ISO 8601 on the wire, epoch ms in the DB

- **Rule.** All `createdAt`/`updatedAt` columns are `INTEGER` epoch milliseconds.
  Every route serialises them with `toIso()` before sending. The client parses with
  `new Date(iso)`.
- **Why.** Mixing units produces "1970" dates or `NaN` relative times. The DB integer
  keeps sorting/`busy_timeout` cheap.
- **Where.** `apps/api/src/lib/http.ts` (`toIso`), `apps/api/src/routes/*` (`toProfile`,
  `toProject`, `toLesson`), `apps/api/src/db/schema.ts`.

### INV-10 — Lockfiles are authoritative; `npm ci` must pass

- **Rule.** Each app commits `package-lock.json`; `npm ci` in `apps/api` and `apps/web`
  must succeed from a clean `node_modules`. Both `.npmrc` files set `package-lock=true`
  so a machine-level `package-lock=false` cannot silently stop lockfile updates.
- **Why.** The Dockerfile builds with `npm ci || npm install`; a drifted lockfile makes
  image builds non-reproducible and is the usual cause of "works on my machine".
- **Where.** `apps/api/package-lock.json`, `apps/web/package-lock.json`,
  `apps/api/.npmrc`, `apps/web/.npmrc`, `docker/Dockerfile`.

### INV-11 — UI is kid-safe by construction

- **Rule.** No ads, no upsells, no dark patterns, no infinite scroll, no autoplay
  sound, and no loss-aversion or guilt mechanics. An informational active-day
  streak is allowed because points never decrease and nothing expires; the UI must
  never say "don't lose your streak". Interactive targets are at least 48×48 px in
  Explorer mode (44 px absolute floor). Colour is never the only signal. Both light and
  dark themes must meet WCAG 2.2 AA for body text.
- **Why.** Children cannot distinguish ads from content and cannot be expected to
  resist manipulative defaults. Large targets accommodate developing motor control.
- **Where.** `apps/web/src/components/ui/button.tsx` (`size: kid`), `apps/web/src/index.css`
  (`touch-target`), `docs/UI-SPEC.md` §11.

### INV-12 — Explorer adaptation is a first-class mode

- **Rule.** An `explorer`-tier profile gets larger controls, icon+label navigation,
  one decision per screen, and the guided `TemplateBuilder` panel driven by the opened
  template's own `KnobSpec[]` + `generate()`. A template with no knobs shows a
  "no settings" card, never another template's controls. Builder mode exposes the full
  code editor. Neither tier may lose functionality the other has.
- **Why.** The youngest users may not read fluently or type quickly; a wall of code is
  a hard stop. Tier is a presentation adaptation, not a permission system.
- **Where.** `apps/web/src/contexts/ProfileProvider.tsx` (`big`, `isExplorer`),
  `apps/web/src/components/TemplateBuilder.tsx` (per-template `KnobSpec` + `generate`),
  `apps/web/src/lib/templates.ts` (`TemplateKnobs`),
  `apps/web/src/pages/StudioEditor.tsx` (`MODES`).

### INV-13 — `/api/*` and `/media/*` are never shadowed by the SPA fallback

- **Rule.** The static handler serves `apps/web/dist` at `/`; the not-found handler
  returns a JSON 404 for `/api` and `/media` and `index.html` for everything else.
- **Why.** Without the guard, a typo'd API path returns HTML and the client's
  `JSON.parse` throws an opaque error.
- **Where.** `apps/api/src/index.ts` (`setNotFoundHandler`, `resolveWebDist`).

### INV-14 — Media access is confined to `${DATA_DIR}/media`

- **Rule.** `/media/*` resolves the request path against `paths.media` and rejects with
  403 any absolute path that is not inside it. Range requests are validated
  (`bytes=a-b`, suffix ranges) and answered 206 with `Content-Range`; invalid ranges are
  416.
- **Why.** Raw path joining enables `../` traversal out of the media directory.
- **Where.** `apps/api/src/lib/media.ts` (`serveMedia`).

### INV-15 — Onboarding is derived from the parent account, not a client flag

- **Rule.** The existence of a `role = 'parent'` account is the source of truth.
  `GET /api/config` reports `needsSetup = no parent && no legacy PIN` and
  `needsMigration = no parent && a legacy parent PIN exists`. The web app shows the
  matching screen, never an empty profile grid. `POST /api/setup` creates the
  single `parent` account (username `parent`) and marks `setup_complete`; after it
  succeeds, further calls return `409 already_setup`. `POST /api/setup/migrate`
  verifies the old PIN once, creates the parent account, and issues a one-time
  claim invite for every passwordless profile. Demo seeding creates linked demo
  accounts and marks setup complete. A genuinely fresh database has no profiles
  and no parent account.
- **Why.** A half-applied setup, a double-submit, or an upgrade showing a wizard
  over a working family install are data-loss and confusion bugs. A legacy
  passwordless profile must never become a login without the family proving control
  of the old PIN.
- **Where.** `apps/api/src/lib/onboarding.ts`, `apps/api/src/routes/setup.ts`,
  `apps/api/src/db/seed.ts`, `apps/api/src/routes/config.ts`,
  `apps/web/src/components/SetupWizard.tsx`, `apps/web/src/pages/Migration.tsx`.

### INV-16 — Accounts, passwords, and sessions

- **Rule.** Passwords are salted `scrypt` hashes and never stored or logged in
  plaintext. A password is accepted only when it passes every rule in
  `lib/password.ts` (≥8 chars, not common, not personal, no trivial repeats or
  sequences). Session tokens are 32 random bytes; the DB stores only their SHA-256.
  A reset invalidates every session for that account; an in-session change keeps
  the current one. Invites and reset tokens are single-use, expiring, and stored
  only as hashes. Login is rate-limited and locks after 5 failures per username+IP
  for 15 minutes. Reset requests always answer the same way.
- **Why.** This is the trust boundary for a self-hosted service that people reach
  from outside the house. Guessing, replay, and account enumeration are the
  realistic attacks, not exotic ones.
- **Where.** `apps/api/src/lib/password.ts`, `apps/api/src/lib/session.ts`,
  `apps/api/src/routes/auth.ts`, `apps/api/src/routes/invites.ts`,
  `apps/api/src/routes/setup.ts`.

### INV-17 — Gamification points are server-authoritative and the board is opt-out

- **Rule.** The server maps an action to a fixed point value in
  `apps/api/src/lib/gamification.ts`; no request body may supply a point amount,
  and an award is written once per `(profile_id, kind, slug)`. Weeks are ISO weeks
  in UTC and active days are UTC days. Weekly champions are settled from stored
  events, never by rewriting a closed week. The family leaderboard is on by
  default and a parent can disable it (`settings.leaderboard_enabled`); when it is
  off, `GET /api/scoreboard` still returns the learner's own `me` block and badge
  shelf but lists no other players. Scoreboard routes require a learner profile,
  so a parent account gets `403 profile_required` unless it is previewing a tier
  (INV-20). Preview profiles other than the previewer's own row never appear. The board exposes names,
  avatars, tiers, points, ranks and streaks only — never usernames, emails,
  account ids, project contents, mentor logs or usage.
- **Why.** A client-supplied score is trivially forgeable and turns a family game
  into a cheat surface. A leaderboard that cannot be switched off is pressure a
  child cannot escape; an off switch that also hides the child's own score is a
  different punishment.
- **Where.** `apps/api/src/lib/gamification.ts`, `apps/api/src/db/ddl.ts`
  (`activity_events`, `weekly_champions`), `apps/api/src/routes/scoreboard.ts`,
  `apps/api/src/routes/parent.ts` (`leaderboardEnabled`),
  `apps/web/src/pages/Scoreboard.tsx`.

### INV-18 — Pre-code puzzles are no-typing, server-simulated and hidden-answer free

- **Rule.** The `turtle`, `builder` and `sequence` challenge kinds must be
  completable with taps and drags only — a drag interaction always has a tap or
  button fallback, and Explorer targets follow INV-11. The server is the only
  simulator and grader: `lib/ruleworld.ts` evaluates turtle programs, builder
  scenes and sequence orders deterministically, with no `eval` of user code and
  bounded steps/commands. Hidden answer fields are stripped from the client
  payload — `publicPuzzle()` removes `SequencePuzzle.correctOrder` (turtle and
  builder carry no hidden answer; their goal and targets are public). Code
  challenges expose their `checks` as `{ id, label }` only; the expected
  patterns stay server-side. A pass records progress and the normal 30-point
  challenge event. Malformed submissions are rejected (`400`) or fail closed,
  never crash.
- **Why.** A 6–8 year old may not type reliably, so a keyboard requirement is a
  hard stop. A client-side simulator or a leaked answer key turns a family game
  into a cheat surface, and unbounded simulation is a denial-of-service vector.
- **Where.** `apps/api/src/lib/ruleworld.ts` (`runTurtle`, `simulateBuilder`,
  `gradeSequence`), `apps/api/src/routes/challenges.ts` (`publicPuzzle`,
  `simulate`, `check`), `apps/web/src/components/TurtlePuzzle.tsx`,
  `BuilderPuzzle.tsx`, `SequencePuzzle.tsx`.

### INV-19 — Runtime settings override `.env` per field, and secrets are write-only

- **Rule.** Operator settings written from the Grown-ups area live in
  `settings.runtime_config`. A field present there wins over the matching `.env`
  value; removing the field falls back to `.env`. The LLM key, provider/base URL,
  model, SMTP host/port/TLS/user/pass/from, public `APP_URL`, session TTL and
  secure-cookie mode, demo-seed flag, sandbox limits, run/mentor rate limits, and
  reverse-proxy trust are all covered. Changes apply on the next request without
  a restart, except reverse-proxy trust (read when Fastify is constructed) and
  the demo flag (fresh seed at the next boot). Only a parent session may write
  them. The settings GET may report `apiKeySet`/`passSet` and the source
  (`settings` | `env` | `none`), but never returns a secret value.
- **Why.** A family should be able to finish onboarding from the browser without
  editing files on the server. A clear per-field precedence keeps an existing
  `.env` deployment working. Echoing a key or SMTP password back to a page turns a
  single browser/extension compromise into credential theft.
- **Where.** `apps/api/src/lib/runtime.ts`, `apps/api/src/routes/parent.ts`
  (`GET/PUT /parent/settings`), `apps/api/src/lib/mentor.ts`,
  `apps/api/src/lib/mailer.ts`, `apps/api/src/lib/session.ts`,
  `apps/api/src/lib/sandbox.ts`, `apps/api/src/routes/{run,mentor}.ts`.
  `apps/web/src/pages/parent/SettingsTab.tsx` and `SettingsDialogs.tsx`.

### INV-20 — "View as" preview profiles are hidden and parent-only

- **Rule.** The parent's Explorer/Builder preview uses two `profiles` rows with
  `is_preview = 1` and `account_id IS NULL`. They are created idempotently, cannot
  be claimed, renamed, or deleted through the ordinary profile routes, and are
  excluded from `/api/profiles`, every scoreboard and champion calculation, mentor
  logs, and family stats. Only a session whose account role is `parent` plus the
  `kidlab_preview` cookie may resolve learner routes to them
  (`activeProfile` in `lib/http.ts`). A kid session can never
  acquire a preview profile by sending the cookie.
- **Why.** The preview must show the real kid UI (progress, projects, trophies)
  without polluting the family's lists, scores, or stats, and without giving a
  child a second hidden profile.
- **Where.** `apps/api/src/lib/preview.ts`, `apps/api/src/lib/http.ts`
  (`activeProfile`, `requireKidProfile`), `apps/api/src/lib/gamification.ts`
  (`buildScoreboard`, `sweepChampions`), `apps/api/src/lib/stats.ts`,
  `apps/api/src/routes/{profiles,mentor,parent}.ts`.

### INV-21 — HTML box submissions are allowlisted data, escaped on render

- **Rule.** An `htmllab` submission is `{ tree }` plain data. Before grading, the
  server validates it against a fixed allowlist: `body` may contain
  `header|main|footer|div|section|h1|h2|p|button|img|ul`; `ul` may contain only
  `li`; `li` and the inline text tags may contain text plus `span|strong|em` only.
  `script`, `style`, `iframe` and every other tag are rejected, as are unknown
  fields such as `onclick` or an `attrs` bag (Zod `.strict()`). Depth is capped at
  6 and total nodes at 40. Text is plain text: `renderHtmlLab` escapes
  `& < > " '` and is the only path from a submission to markup;
  `renderHtmlLabPeek` does the same for the Builder-only peek. An `img` source must
  be a `data:image/(png|jpeg|gif|webp);base64,` URI or an inline emoji placeholder
  — never an external URL. The preview uses the INV-3 sandbox
  (`sandbox="allow-scripts"`, the exact CSP meta) and never `allow-same-origin`.
  Grading is server-authoritative and deterministic, with no `eval`; a malformed
  tree is a `400`, never a crash. The puzzle carries no hidden solution tree: its
  assertions and `styles.target` are public by design.
- **Why.** A client that could submit tags or attributes would be a stored-XSS
  vector on the app's origin, and an external `img` would leak the family's IP and
  break the "nothing leaves the house" promise. Unbounded trees are a
  denial-of-service vector.
- **Where.** `apps/api/src/lib/ruleworld.ts` (`validateHtmlLabPuzzle`,
  `validateHtmlLabTree`, `gradeHtmlLab`, `renderHtmlLab`, `renderHtmlLabPeek`),
  `apps/api/src/lib/validate.ts` (`htmlLabNodeSchema`, `.strict()`),
  `apps/api/src/routes/challenges.ts`, `apps/web/src/components/HtmlBoxPuzzle.tsx`,
  `apps/web/src/components/SandboxPreview.tsx`.

### INV-22 — First-run setup requires a one-time token

- **Rule.** While `needsSetup` is true (no parent account and no legacy PIN), the
  server mints a setup token: 16 symbols in four groups of four from an
  unambiguous alphabet (no `I`, `O`, `0`, `1`), about 80 bits of entropy. Only a
  salted `scrypt` hash is stored (`settings.setup_token`). The plaintext is
  printed **once per boot** to the server log as
  `KIDLAB FIRST-RUN SETUP TOKEN: <token>` and is never returned by any API route
  or rendered by the client. `POST /api/setup` requires `{ setupToken }`; a
  missing or wrong value is `401 {"error":{"code":"bad_setup_token"}}`, and the
  route is rate-limited. `SETUP_TOKEN` pins the value for headless installers and
  is printed while setup is pending. The token is cleared when setup or legacy
  migration creates the parent; after that the route stays `409 already_setup`
  and no token is printed. Because only a hash is kept, a restart before setup
  rotates the token (the newest log line is the valid one).
- **Why.** A fresh install has no parent, so setup is unavoidably
  unauthenticated. Without a shared secret, any device that reaches the port
  first can claim the family install. The token proves server access; a hash at
  rest means a database copy does not reveal it, and one-time use means it cannot
  be replayed after setup.
- **Where.** `apps/api/src/lib/setupToken.ts`, `apps/api/src/routes/setup.ts`,
  `apps/api/src/index.ts` (`initSetupToken`), `apps/web/src/components/SetupWizard.tsx`,
  `docs/SECURITY.md` (T10).

### INV-23 — Installation is zero-env; compose knobs are infrastructure only

- **Rule.** `docker/docker-compose.yml` and `docker/docker-compose.homeserver.yml`
  must start with **no `.env` file present**. Both `env_file` entries are optional
  (`required: false`, Compose 2.24+). The LAN file publishes
  `${KIDLAB_PORT:-3000}`, bind-mounts `${KIDLAB_DATA:-./data}`, and keeps the
  image defaults `PORT=3000`, `DATA_DIR=/data`, `NODE_ENV=production`. The
  home-server file publishes **no host port**, joins the external
  `${PROXY_NETWORK:-proxy-net}` network, runs `${KIDLAB_IMAGE:-kidlab:local}`, and
  mounts the **external** `${KIDLAB_VOLUME:-kidlab-data}` volume (Compose never
  creates or deletes it; the installers create it before starting).
  An optional `.env` carries infrastructure overrides only; LLM, SMTP, `APP_URL`,
  session, sandbox and rate-limit values belong in Grown-ups → Settings (INV-19).
  The installers must be idempotent and must never delete a data directory or
  volume.
- **Why.** "Install" used to require copying an env file and hand-chowning a
  directory; a missing file or an empty bind mount looked like data loss. Optional
  files plus explicit interpolation defaults make a one-command install safe, and
  keeping app tuning in the UI means the same image works on a laptop and a home
  server without a config drift.
- **Where.** `docker/docker-compose.yml`, `docker/docker-compose.homeserver.yml`,
  `.env.example`, `docker/.env.example`, `install.sh`, `install.ps1`,
  `README.md` §4, `docs/DEPLOY.md`.

### INV-24 — Learn/Play → Make is one contract, and every project says where it came from

- **Rule.** Every lesson has exactly **one** primary Make: its own starter
  (`make_template_id = 'starter'`) for a code lesson, one gallery template for an
  unplugged lesson, plus optional "another way" template ids. That mapping is
  authored once in `apps/web/src/lib/flow.ts`, mirrored for the seed in
  `apps/api/src/data/flow.ts` + `lesson-make.json`, and gated by `check:flow`
  (19 lessons, 34 challenges, template coverage, the exact pending-sandbox set,
  mirror equality). Play → Make resolves from `challenges.kind` via
  `CHALLENGE_MAKE`, never from per-row data, except `challenges.make_template_id`
  as an explicit override. Every `POST /api/projects` carries
  `sourceKind`/`sourceSlug`; a `lesson`/`challenge` slug must name a real row
  (`400` otherwise), the provenance backfill only records `lesson` for a lesson
  that still exists, and Studio renders the back-link only after the slug
  resolves — a deleted module shows plain text, never a 404. The seed never
  stores a `starter` Make on an unplugged lesson.
- **Why.** The lesson → mission link already had one mapping and one gate; the
  Make half drifted because each page guessed (two competing CTAs on the six
  Stage-2 lessons, nine lessons with none). Provenance is only useful if it is
  always present and always resolvable — a stale slug turns "From lesson" into a
  dead end.
- **Where.** `apps/web/src/lib/flow.ts`, `apps/web/scripts/check-flow.ts`,
  `apps/api/src/data/flow.ts`, `apps/api/src/db/seed.ts` (`validateLessonMake`,
  `backfillProjectProvenance`), `apps/api/src/routes/projects.ts`.

### INV-25 — Sandbox state is untrusted, optional, and capped

- **Rule.** `ProjectFiles` may carry an optional `state: Record<string, unknown>`
  (Turtle program, Step list, Rule, Page tree). It is authored inside the
  sandboxed iframe and posted to the parent with `KIDLAB.saveState()`, using the
  same `event.source === iframe.contentWindow` check as console/save (INV-3).
  The API accepts it only as a plain object and rejects a serialized value over
  **64 KiB** with `400` (`filesSchema`, `MAX_STATE_BYTES`); the parent also drops
  oversize messages before they reach React state. `buildSrcdoc` injects it as
  `KIDLAB.initialState` with `<` escaped to `\u003c`; a sandbox must sanitise
  every field before using it. `state` is optional and backward-compatible: an
  old project with no state loads exactly as before.
- **Why.** The four learning-flow sandboxes keep their model in the preview
  iframe; without persistence a reload, autosave, or knob regeneration erased the
  child's work. The state is user-controlled data crossing a trust boundary and
  living in a JSON column, so it needs the same cap and source check as every
  other iframe message.
- **Where.** `apps/web/src/lib/api.ts` (`ProjectFiles`),
  `apps/web/src/components/SandboxPreview.tsx` (`SOUND_BRIDGE`, `buildSrcdoc`,
  `handleMessage`), `apps/web/src/pages/StudioEditor.tsx` (`handleStateChange`),
  `apps/web/src/lib/sandboxes.ts`, `apps/api/src/lib/validate.ts` (`filesSchema`,
  `MAX_STATE_BYTES`).

### INV-26 — Road unlock is derived, and grandfathering never resets evidence

- **Rule.** Road state is **derived**, never stored: lesson/chapter state, the
  resume point and status are computed from `progress` rows on every
  `GET /api/road`. A lesson is mastered only when `progress(kind='lesson')`
  (understood) and every `requiredChallengeSlugs` entry in
  `progress(kind='challenge')` exist. The next lesson unlocks only when every
  earlier lesson is mastered; a locked lesson still returns its payload and
  renders read-only. `POST /api/progress {kind:'lesson'}` on a locked lesson is
  `409 lesson_locked`, while `POST /api/progress/import` is exempt so historical
  slugs replay in any order. Status is the highest completed chapter's status id
  and never comes from points. Existing 1.6 `progress` rows count as evidence:
  reads are understood, challenge passes are gates, and **nothing is reset or
  retro-paid**. The chapter map is seed-gated (`check:road`), and chapters are
  non-empty with contiguous positions.
- **Why.** Storing "mastered" would let the map and the evidence drift, and a
  reset on upgrade would punish the family's best customer. Deriving mastery from
  the two real proofs makes understand-then-exercise and exercise-then-understand
  identical, makes a late-arriving gate safe, and keeps a locked lesson readable
  instead of a dead end.
- **Where.** `apps/api/src/lib/road.ts` (`buildRoad`,
  `ensureLessonMastery`, `isLessonUnlocked`), `apps/api/src/routes/road.ts`,
  `apps/api/src/routes/progress.ts`, `apps/api/src/routes/challenges.ts`,
  `apps/api/src/data/road.ts`, `apps/api/src/lib/roadMap.ts`,
  `apps/api/scripts/check-road.ts`, `apps/web/src/pages/Road.tsx`,
  `apps/web/src/pages/LessonDetail.tsx`.

### INV-27 — Lesson Q&A is server-capped, state-free, and never the exercise answer

- **Rule.** `POST /api/lessons/:slug/ask` requires a session **and** a learner
  profile. It checks, in order and before any model call: the lesson exists and
  is unlocked (`409 lesson_locked`); the question is non-empty, trimmed and
  ≤280 characters (`400`); the per-lesson lifetime cap from
  `settings.lesson_questions_per_lesson` (default 3, clamped 3–10) →
  `429 lesson_question_limit`; the hard per-profile daily ceiling of **12** →
  `429 lesson_question_daily`; the existing `dailyAiLimit` / `ai_usage`
  counter → `429 ai_limit`; and the existing mentor rate limiter. Counts are
  derived from persisted `mentor_logs` rows with `kind='lesson'`; no client
  count is trusted, and cap responses carry `used/limit/remaining`. With no LLM
  the route returns `503 offline` and writes nothing; the lesson page shows a
  static FAQ instead of the box. A successful ask uses `MENTOR_SYSTEM_PROMPT`
  plus a lesson-tutor suffix built **only** from public lesson fields (title,
  slug, summary, key idea/diagram title); the user message is the current
  question only. It never sends `contentMd`, exercise instructions, puzzle
  answers, sandbox state, profile data or history. The prompt requires ≤90
  words, one explanation, one analogy, one question back, never the exercise
  answer, ≤4 lines of code, and an off-topic redirect to a grown-up. Logging is
  `kind='lesson'`, `mode='lesson'`, `lesson_slug`, question and reply (the
  existing mentor rows keep their modes; existing rows default to
  `kind='mentor'`), and a successful call increments `ai_usage`.
- **Why.** A client-side counter is forgeable, an unbounded box becomes the
  activity and an unbounded bill, and a prompt that includes the reviewed body
  or the puzzle can hand over the answer. Keeping the lesson fields public-only
  and the question/answer pair as the only stored content also keeps child PII
  and sandbox state out of the model and the log.
- **Where.** `apps/api/src/routes/lessons.ts`, `apps/api/src/lib/lessonQuestions.ts`,
  `apps/api/src/lib/mentor.ts` (`callLlm` suffix/user-content seam),
  `apps/api/src/db/ddl.ts` / `schema.ts` (`mentor_logs.kind`, `lesson_slug`),
  `apps/api/src/routes/mentor.ts` (log `kind`), `apps/api/src/routes/parent.ts`
  (`lesson_questions_per_lesson`), `apps/web/src/components/LessonAsk.tsx`,
  `apps/web/src/lib/lessonQuestions.ts`.

### INV-28 — Path points are real transitions only; status comes from chapters

- **Rule.** The path awards are `lesson_mastered:<lesson>` **60**,
  `chapter:<chapter>` **100** and `road:v2` **250**. They are inserted only by
  `ensureLessonMastery()` on a real transition, from both entry points already
  wired (`POST /api/progress` and a passed challenge), and the unique
  `(profile, kind, slug)` index makes replays and re-reads pay 0. The legacy
  `lesson` 20 event is historical/backfill only; a new lesson-gate press does
  not pay it. A new project pays at most **1 per profile per UTC day**;
  `agent_test` is keyed by `<YYYY-MM-DD>` so it pays at most **1 per profile per
  day** regardless of projects; `version` stays 2/day, `streak` 35/week and the
  champion 50/week. Every existing event, career/weekly/monthly total and
  `weekly_champions` row is unchanged by migration.
  **No retro-pay.** `settings.road_awards_cutover_v1` is written at the first
  boot after the cutover migration. A path award is attempted only when the lesson's latest evidence
  (its understand row or last gate pass) is at or after the marker; a profile
  grandfathered into mastery/chapters/road at upgrade receives **zero** new
  events. A lesson completed after the cutover pays normally. The
  `activity_events` CHECK is rebuilt once behind `schema_activity_kinds_v2`,
  copying every row and recreating the indexes.
  **Status is derived from completed chapters, never from points.**
  `deriveRoadStatus(profileId)` is the single derivation used by `/api/road`,
  the scoreboard, the parent kids list and Home; scoreboard sorting/scoring and
  preview/privacy rules are unchanged. The grandfathered summary card uses the
  server-side `profiles.road_summary_seen` marker and idempotent
  `POST /api/road/summary-seen`; `/api/road` returns `showStatusSummary`, a fresh
  `noob` profile never sees it, and a second device does not see a dismissed card
  again. The card is **grandfathered-only**: it requires the latest completed
  chapter's evidence to predate `road_awards_cutover_v1`, so a status earned after the
  cutover is never described as "already" earned.
- **Why.** Paying on the understand click, or retro-paying 1.6 progress, rewards
  attendance or history rather than the work; a points-derived status lets a
  grinder look identical to a learner. The cutover setting, unique indexes and
  one-time rebuild make the migration honest and idempotent.
- **Where.** `apps/api/src/lib/gamification.ts` (`POINTS`, `awardProject`,
  `awardAgentTest`, `awardLessonMastered`, `awardChapter`, `awardRoad`,
  `roadAwardsCutoverAt`, `buildScoreboard`),
  `apps/api/src/lib/road.ts` (`ensureLessonMastery`, `lessonEvidenceAt`),
  `apps/api/src/lib/roadStatus.ts` (`deriveRoadStatus`),
  `apps/api/src/lib/progress.ts` (lesson reads no longer pay),
  `apps/api/src/db/migrations.ts`, `apps/api/src/db/ddl.ts` / `schema.ts`,
  `apps/api/src/routes/road.ts`, `apps/api/src/routes/profiles.ts`,
  `apps/web/src/pages/Home.tsx`, `Scoreboard.tsx`, `Road.tsx`,
  `pages/parent/ProfilesTab.tsx`.

### INV-29 — Certificates are issued once, only on completion, and never rewritten

- **Rule.** A certificate exists only because a real chapter (or the whole road)
  is complete. Issuance is **idempotent**: the unique index on
  `(profile_id, kind, IFNULL(chapter_slug,''))` permits one chapter certificate
  per profile+chapter and one final certificate per profile, so a duplicate
  completion, a retry or a re-read never creates a second row. A chapter
  certificate is created from `ensureLessonMastery()` on the same transition that
  writes the path awards; the final from the `road:v2` transition. Both helpers
  re-check completion themselves, so a locked or incomplete chapter and a
  preview/demo profile never issue.
  `child_name`, `status_id` / `status_name` and `payload` are **snapshots captured
  at issue**. A later profile rename, chapter rename or status edit must not
  rewrite an issued certificate; the print view renders the snapshot, not the
  live map. Serials are `KIDLAB-<year>-<4 digits>` and unique; a collision is
  retried with the next number.
  The grandfathered backfill runs once behind `certificates_backfill_v1`, issues
  only chapters that are already complete, dates them at the cutover
  (`road_awards_cutover_v1`) and marks them seen so no old celebration fires. A
  chapter completed after the cutover is live and keeps its unseen overlay
  marker. The overlay is once per chapter per profile, recorded server-side in
  `certificates.seen_at`; dismissing on one device hides it on every device.
  Access is scoped: `GET /api/certificates` returns only the session profile's
  certificates; `GET`/`POST /api/certificates/:id[/seen]` allow the owning kid or
  a parent and never another kid (403, no IDOR); the parent list is
  parent-only. Deleting a profile deletes its certificates.
- **Why.** A reprint must be the certificate that was actually earned, not a
  rewrite of history; a non-idempotent issue would let a reload mint duplicates;
  and a certificate reachable by profile id alone would leak another child's
  name and status.
- **Where.** `apps/api/src/lib/certificates.ts` (`ensureChapterCertificate`,
  `ensureFinalCertificate`, `insertCertificate`, `nextSerial`,
  `backfillCertificates`, `firstUnseenChapterCertificate`, `markCertificateSeen`,
  `listCertificates`, `parentCertificates`),
  `apps/api/src/lib/road.ts` (issuance on the mastery transition),
  `apps/api/src/routes/certificates.ts`, `apps/api/src/db/ddl.ts` / `schema.ts`,
  `apps/api/src/routes/profiles.ts` (cascade delete),
  `apps/web/src/components/CertificateOverlay.tsx`,
  `apps/web/src/components/CertificateSheet.tsx`,
  `apps/web/src/pages/Certificates.tsx`, `CertificatePrint.tsx`,
  `apps/web/src/pages/parent/CertificatesTab.tsx`, `apps/web/src/index.css`
  (print sheet).

### INV-30 — "Chapter complete" has one definition: remaining road lessons


- **Rule.** Chapter membership is defined only by
  `chapterLessonSlugs(chapterSlug)` in `lib/roadStatus.ts`: the authored
  `LESSON_ROAD` order filtered to slugs that still exist in the `lessons` table.
  `buildRoad` / `ensureLessonMastery`'s `chapterComplete`, `deriveRoadStatus`,
  `chapterCompleted` and the certificate payload builder all use that one helper.
  A chapter with **no remaining lessons is never complete**, so a parent deleting
  an entire chapter cannot make it award or divide by zero; deleting one lesson
  shrinks the chapter to its remaining lessons everywhere at once. Road state,
  status, the 100-point `chapter` award and the chapter certificate must agree
  for the same profile and chapter, with no second membership rule.
- **Why.** A parent can delete a lesson (`DELETE /api/lessons/:id`). When the road
  used existing lesson rows but status/certificates used the authored map, a
  deletion left a chapter that paid 100 points and showed complete on `/road`
  while the scoreboard said `noob` and the certificate could never issue. One
  helper removes that split.
- **Where.** `apps/api/src/lib/roadStatus.ts` (`existingLessonSlugs`,
  `chapterLessonSlugs`, `deriveRoadStatus`, `chapterCompleted`,
  `chapterCompletedAt`), `apps/api/src/lib/road.ts` (`chapterComplete`,
  `buildRoad`), `apps/api/src/lib/certificates.ts` (`chapterLessons`).

### INV-31 — Every lesson teaches "A closer look", and its gate never hides

- **Rule.** Every road lesson carries a complete `concept` block in its API
  payload: `{ intro, headers, rows }` with a ≥40-character intro, 2–3 headers,
  3–4 rows, every row exactly as wide as the header row, no duplicate or
  placeholder rows and no cell over 60 characters. It is authored in
  `apps/api/src/data/lesson-concepts.ts`, seeded into `lessons.concept`, and
  rendered directly under The big idea as a titled **"A closer look"** block with
  a real `<table>` (`th scope="col"`, zebra rows, 16–18 px). A 3-column table
  stacks into labelled cards below `sm`; no layout causes page-level horizontal
  overflow at 390 px. The lesson page shows **no** "Watch it happen" box: the
  `diagram` data stays in the seed for the Q&A's public key idea, but the page
  never renders it.
  On an unlocked lesson the gate section is **always present until mastered**,
  in the order content → Remember → ask → gate → exercises → Make. Its heading is
  exactly **"Understand the lesson?"**; the first-time action is exactly
  **"Let's do some exercises"** and records understood, revealing the exercises
  in place. A lesson that is already understood but not mastered (including a 1.6
  read grandfathered as understood) still shows the heading and a **"Go to my
  exercises"** button that focuses the list; a mastered lesson shows a compact
  **"Lesson complete"** state with Next/Back. Only a locked lesson hides the
  section. The ask box sits above the gate and never consumes it. No
  "I understand" copy exists in the app.
- **Why.** A parent could not tell what "Watch it happen" meant, and a returning
  child whose 1.6 lesson was grandfathered as understood saw no gate at all. A
  concept paragraph plus concrete examples is the teaching step the big-idea
  paragraph alone did not carry, and a gate that disappears with one stored flag
  turns "understood but not practised" into a dead end.
- **Where.** `apps/api/src/data/lesson-concepts.ts`,
  `apps/api/src/data/curriculum.ts` (`LessonSeed.concept`),
  `apps/api/src/db/{seed,ddl,schema}.ts` (`lessons.concept`,
  `CONTENT_REVISION` 11), `apps/api/scripts/check-content.ts` (`conceptProblems`),
  `apps/web/src/lib/lessonGate.ts`, `apps/web/src/pages/LessonDetail.tsx`,
  `apps/web/test/lessonGate.test.ts`, `apps/api/test/lesson-clarity.test.ts`.
