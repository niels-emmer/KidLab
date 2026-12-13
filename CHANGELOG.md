# Changelog

All notable changes to KidLab are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.1.1] - 2026-12-13

**Button polish.** One soft, translucent shadow now carries every button with a
surface; the hard opaque offset shadows are gone.

### Changed

- `--shadow-button` / `--shadow-button-hover` tokens in light and dark. The
  `default`, `destructive`, `outline`, `secondary` and `success` button variants
  share the same soft shadow; hover deepens it and active only translates.
- The Scoreboard window selector and the Road “Continue” CTA use the same token.
- Ghost and link variants keep no shadow. Decorative logo squares and cards keep
  their existing treatment.

## [2.1.0] - 2026-12-13

**Lesson clarity.** A parent-driven pass over the lesson page: the unclear “Watch
it happen” box is gone, every lesson teaches its idea with a paragraph and
concrete examples, and the exercise gate no longer disappears for a lesson that
was understood long ago.

### Added

- **“A closer look”.** Every one of the 19 lessons has a two-sentence concept
  paragraph and a 2–3 column, 3–4 row examples table (WHEN/THEN,
  COMMAND/WHAT IT DOES, SYMBOL/MEANING, STEP/WHY, …), rendered directly under
  The big idea with scoped headers, zebra rows and 16–18 px text. Three-column
  tables stack into labelled cards at 390 px so the page never overflows.
  Authored in `apps/api/src/data/lesson-concepts.ts` and seeded into the new
  `lessons.concept` column under `CONTENT_REVISION` 11.
- `check:content` now rejects a missing or malformed concept block, and the seed
  refuses to boot on one; the web gate rules are covered by
  `npm --prefix apps/web run test`.

### Changed

- **“Watch it happen” removed** from the lesson page. The lesson `diagram` data
  stays in the seed (the Q&A uses its title as the public key idea), but no page
  renders the box; no video replacement was added in this pass.
- **Gate reordered and rewritten.** The page now runs content → Remember →
  “Still unclear?” → **“Understand the lesson?”** → exercises → Make. The primary
  button **“Let’s do some exercises”** records understood and reveals the
  exercises in place. An already-understood but not-mastered lesson keeps the
  section and a **“Go to my exercises”** button; a mastered lesson shows a compact
  **“Lesson complete”** state with Next/Back. The ask box sits above the gate and
  never consumes it.
- Old “I understand” copy is removed everywhere (tests, docs, aria labels).

### Fixed

- A lesson opened in 1.6 is grandfathered as understood, but the exercise gate is
  no longer hidden: the heading and a jump to the exercises stay visible until
  the lesson is mastered.

### Migration

The upgrade is additive: `COLUMN_MIGRATIONS` adds `lessons.concept` and
`CONTENT_REVISION` 11 backfills it on existing databases. No `progress`,
project, point or certificate row is touched.

## [2.0.0] - 2026-12-13

**Road to Coding.** KidLab now has a gated, three-stage road: six chapters, 19
lessons and 26 exercises, with a status ladder earned from completed chapters and
keepsake certificates. Existing family data upgrades in place with no reset and
no retroactive points.

### Added

- **Road to Coding.** Six chapters (Wake Up, Robot → Teach the Machine), 19
  existing lessons grouped in dependency order, and 26 gating exercises. Lessons
  unlock in order, show a resume point, and stay readable when locked. Status is
  `noob → tinkerer → box-builder → rule-keeper → loop-tamer → bug-hunter →
  coding-wizard`, derived from completed chapters, never from points.
- **Paper Path art.** 32 local SVGs (19 lesson heroes, 6 chapter banners, 7
  status badges) with a registry, renderer and poster fallback; no CDN or remote
  asset. `check:art` requires every key.
- **Lesson Q&A.** “Ask about this lesson” with three curated chips, an offline
  FAQ, and server-enforced caps (3 lifetime per lesson, 12 per day across the
  profile, plus the existing AI cap). Logged as `mentor_logs.kind = 'lesson'`;
  the per-lesson cap is a Grown-ups setting.
- **Path economy.** Mastery pays 60, a chapter 100 and the whole road 250.
  Repeats/re-reads pay 0. Project creation is capped at 1 per profile per UTC
  day, agent tests at 1 per profile per day (keyed by day only), versions at 2
  per day, streaks at 35 per ISO week, and the weekly champion stays 50. A
  challenge outside the road still pays 30 once.
- **Status surfaces.** A status chip per player and the child’s own status card
  on the trophy board, “Hi Sam — Tinkerer” on Home, and a status chip in the
  Grown-ups kids list. Scoreboard sorting, points and privacy are unchanged.
- **Certificates.** A chapter certificate is issued once when every remaining
  lesson and gate is complete; the final certificate lands with the road. Serial
  `KIDLAB-<year>-<4 digits>`, issue-time name/status/title snapshots, a
  once-per-chapter overlay with the server-side `seen_at` marker, a
  `/certificates` shelf, an A4/Letter single-page print view, and a Grown-ups
  reprint path.
- **Migration sentinels.** `schema_activity_kinds_v2`, `road_awards_cutover_v1`
  and `certificates_backfill_v1`. Grandfathered chapters get certificates at the
  cutover date (marked seen); no old evidence retro-pays.

### Changed

- A new “I understand” press no longer pays the legacy 20-point lesson event; the
  60-point `lesson_mastered` award lands only once the gates also pass. The old
  `lesson` kind remains for backfill/history and is still counted by the timeline
  and parent stats.
- The one-time “you’re already a <status>” card is grandfathered-only: it requires
  the latest completed chapter’s evidence to predate the P4 cutover, so a status
  earned in 2.0 is never described as “already” earned.
- Parent stats now count `lesson_mastered` alongside historical `lesson` events,
  so Grown-ups → Stats reports finished lessons correctly.
- Dependencies upgraded from `fd04517` (TypeScript 7, React Markdown 10,
  tailwind-merge 3, and the other Dependabot updates) are included.

### Fixed

- Deleting a lesson no longer splits “chapter complete” into two answers: the
  road, status and certificate issuance share one chapter-membership rule
  (authored order filtered to existing lessons; an empty chapter is never
  complete).

### Migration and backup

The upgrade is in place and additive. **Back up** `${DATA_DIR}/kidlab.sqlite`
(with `-wal`/`-shm`) and `${DATA_DIR}/media` first. On first boot the app adds the
P4 columns and the `certificates` table, rebuilds `activity_events` once behind
`schema_activity_kinds_v2` while preserving every row and index, writes
`road_awards_cutover_v1`, then runs the activity and certificate backfills.
Existing points, weekly/monthly totals, the backfill sentinel and
`weekly_champions` are unchanged. Deploy and rollback order:
[`docs/PLAN-ROAD.md` §7](docs/PLAN-ROAD.md).

## [1.6.1] - 2026-12-11

Sandbox work now survives reloads, and lesson prose names the mission and Make a
learner is about to use.

### Added

- **Sandbox persistence.** `ProjectFiles.state` (optional, capped at 64 KiB) plus
  the `KIDLAB.saveState()` / `KIDLAB.initialState` bridge. Turtle Studio stores
  its program and drawn flag, Step Sequencer its ordered steps and loop flag, Rule
  Playground its object rooms and rule, and Page Builder its box tree. State
  survives reload, Explorer knob regeneration and Time Machine restore; Reset
  clears it.
- **Lesson prose gate.** `check:content` now also requires every lesson body to
  name at least one linked mission and its primary Make, resolving titles from the
  seed and the API template catalogue. `check:templates` asserts the web and API
  template titles match.

### Changed

- All 19 lesson bodies name their linked mission(s) and primary Make by their real
  titles. `CONTENT_REVISION` 8 refreshes existing databases on upgrade.

### Fixed

- Mentor requests no longer copy sandbox `state` into `mentor_logs`; the payload
  stays `{html,css,js}` and `GET /api/mentor/logs` is unchanged.
- A crafted turtle state can no longer expand exponentially on load: repeat
  nesting is depth-bounded and the flattened command count is capped.

## [1.6.0] - 2026-12-11

Every lesson is now a complete loop — **Learn → Play → Make** — with one primary
mission and one primary Make, links that work in both directions, and two new
Studio behaviours: Play can become a project, and every project remembers where it
came from.

### Added

- **Four learning-flow sandboxes** in the Studio gallery (20 templates total):
  Turtle Studio, Step Sequencer, Rule Playground and Page Builder. Each continues
  the Play vocabulary it belongs to and is tap-only with an Explorer knob or two.
- **Learn → Make for every lesson.** `lessons.make_template_id` plus
  `alternative_template_ids`, seeded for all 19 lessons by `CONTENT_REVISION` 7.
  Code lessons make from their own starter, unplugged lessons from a template, and
  every lesson has "another way" links.
- **Play → Make for every challenge.** Code challenges keep the learner's own code
  ("Keep building"); turtle/sequence/rule/builder/choice/htmllab missions open the
  matching sandbox ("Make your own turtle" and friends). 34/34 resolve.
- **Project provenance.** `projects.source_kind` + `source_slug`, with an idempotent
  backfill for existing projects, a "From lesson/challenge: <title>" line in the
  editor and a back-link that only renders when the target still exists.
- **Continuity UI.** The three-step path strip on a lesson, "Recommended for
  <lesson>" in Studio, "What's next" in the editor, and "Continue your path" on
  Home. The Learn and Play lists label each item's Make.
- **Theme cycle button**: one 48 px Sun/Moon/Monitor button at every width,
  replacing the three-segment control (which was hidden on narrow screens).
- `check:flow` (CI): 19 lessons, 34 challenges, template coverage, no pending
  sandboxes, and equality with the API's seed mirrors.

### Changed

- `LESSON_TEMPLATE_LINKS` retired: the flow contract (`apps/web/src/lib/flow.ts`)
  covers all 19 lessons instead of ten, and the litmus is one Make per lesson.

### Fixed

- A partial `PUT /api/lessons/:id` no longer resets `summary`, `contentMd` and
  `tier` (a zod `.default()` survived `.partial()`).
- Turtle Studio closes its repeat scope on any row removal, and a new Repeat
  always starts at the top level.
- The Step Sequencer hint names the ↑/↓ buttons that actually reorder a step.

### Known gaps

- Sandbox state (turtle program, steps, rule, page boxes) lives in the iframe and
  is not yet written back into the project files.
- The lesson prose pass that names each Make in the lesson body is still to come;
  the rendered path strip already names it.

## [1.5.2] - 2026-12-11

Every lesson now knows which missions continue it, so an unplugged lesson's
"Do this one together" panel opens the real puzzle instead of the general Play
list.

### Added

- `lessons.challenge_slugs` (`challengeSlugs` on the lesson API), seeded for all
  19 lessons and backfilled on existing databases by `CONTENT_REVISION` 6.
- "Go to Play" on an unplugged lesson links to its primary mission; the panel
  lists the mission title and kind plus any secondary missions.
- "From lesson: <title>" back-link in the challenge header.
- `/challenges?lesson=<slug>` filters Play to one lesson's missions, with a
  banner naming the lesson.
- `check:content` (seed-time and CI) rejects unknown, duplicate, or
  multiply-claimed challenge slugs.

## [1.5.1] - 2026-12-11

### Changed

- Removed the decorative robot from the Home hero banner.

## [1.5.0] - 2026-12-11

Studio grows from 5 templates to 16, with a per-template Explorer panel, a family
sound preference and a PNG export path. Ten lessons now have a make-side project.
The release also ships the illustrated Sunny UI: tier-aware room backdrops, a
painted Byte mascot and hand-drawn artefact icons, all bundled locally.

### Added

- **Explorer Confidence pack** — `silly-sound-machine` (six big pads, synthesised
  tones), `tap-pet` (a pet that reacts and gets sleepy), `pop-the-bubbles` (the
  first real loop/timer/score), `dress-up-doll` (layers with `%` wrap-around) and
  `sticker-scene` (arrays of objects, full re-render). All are one-finger, no-typing.
- **Curriculum Alignment pack** — `weather-window` (if/else on a value),
  `bug-hunt-fixer` (three real editable bugs: assignment-vs-comparison, unreachable
  branch, typo'd id), `quiz-show` (questions as data) and `prompt-lab` (a real
  nearest-feature classifier with a computed confidence and an "I'm not sure" branch).
- **Sandbox Variety pack** — `fireworks-lab` (particle arrays, backward removal),
  `beat-machine` (a lookahead sequencer), `pixel-art` (2D arrays, flood fill, PNG
  export) and `platformer-kit` (levels as text, AABB physics, respawn).
- Per-template `KnobSpec`/`generate()` schema (`TemplateBuilder.tsx`); a template
  with no knobs shows a friendly "no settings" card instead of another template's
  controls.
- Family sound preference (`kidlab.sound`, default off) with a header toggle and a
  `KIDLAB` prelude (`tone`, `beep`, `chord`, `rand`, `pick`, `shuffle`, `exportPng`).
- Validated PNG export bridge (PNG data URL, ≤2 MiB, sanitised filename).
- `apps/web/scripts/check-templates.ts` and a CI `check:templates` step: fragment
  HTML, compilable JS, no banned APIs, unique ids, label coverage, API mirror,
  retired-id labelling and the lesson-link map.
- "Open in Studio" on ten lessons (`how-apps-work`, `game-loop-physics`,
  `when-it-happens`, `again-and-again`, `remembering-things`,
  `logic-state-debugging`, `how-ai-learns`, `prompt-engineering`,
  `first-agentic-build`, `truth-and-rules`).
- **Illustrated Sunny UI** — day/night Explorer classroom and Builder workshop
  backdrops for the launch, first-run setup, migration and Home screens; a painted
  three-pose Byte mascot for loading, empty, success, celebration and onboarding;
  and eight artefact icons (`notebook`, `beaker`, `palette`, `rocket`, `magnifier`,
  `lightbulb`, `medal`, `gem`) in section headers, the mentor and trophies. All
  artwork is bundled as hashed WebP with no CDN or external URL, and night art is
  used only in dark mode.

### Changed

- The Studio gallery orders templates by tier (Explorer → both → Builder for
  Explorers, reversed for Builders) instead of ignoring tier, and explains the order.
- `allow="autoplay"` is granted on the preview iframe so a tap can start synthesised
  audio; the `sandbox` attribute and CSP are unchanged (recorded in INV-3).

### Fixed

- Explorer mode no longer overwrites an unrelated project: the old hard-coded
  platformer panel is gone. The first knob change saves a "Before make-it-your-own"
  Time Machine version, and nothing is replaced if that save fails.
- The `both` tier now reads **All ages** instead of "Builder".
- Playing templates that need arrow keys carry a "Needs a keyboard" chip.

### Removed

- `ai-prompt-tester` and `mini-chatbot` are retired from the gallery (superseded by
  `prompt-lab`); their labels remain so existing projects still read correctly.

## [1.4.0] - 2026-12-11

Zero-env installs, one-command installers, and first-run setup-token hardening.

### Added

- **Zero-env install and one-command installers.** `docker/docker-compose.yml`
  and `docker/docker-compose.homeserver.yml` now start with no `.env` file:
  optional `env_file` entries (Compose 2.24+), `${KIDLAB_PORT:-3000}` /
  `${KIDLAB_DATA:-./data}` for LAN, and `${PROXY_NETWORK:-proxy-net}` /
  `${KIDLAB_VOLUME:-kidlab-data}` for the home-server shape. New `install.sh`
  (macOS/Linux/WSL) and `install.ps1` (Windows) clone/pull `main`, start the
  chosen mode, and print the LAN URL or NPM target. Both are idempotent and never
  delete data.
- **First-run setup token.** While no parent exists, the server prints
  `KIDLAB FIRST-RUN SETUP TOKEN: …` once per boot. Only a salted `scrypt` hash is
  stored; the token is never returned by the API or shown in the UI. `POST
  /api/setup` now requires `{setupToken,parentPassword}` (`401 bad_setup_token`
  on a miss, `409 already_setup` after), and the token is cleared when setup
  completes. `SETUP_TOKEN` pins it for headless installers. The setup wizard asks
  for the token before the parent account, then lands on Invites.

### Changed

- **Install docs and env templates are optional.** README §4 now leads with the
  one-command installs, proxy mode, the setup token, and an "advanced `.env`"
  section. `docs/DEPLOY.md`, `AGENTS.md`, `.env.example` and `docker/.env.example`
  describe infrastructure overrides only; runtime settings stay in Grown-ups →
  Settings. Added INV-22 (setup token) and INV-23 (zero-env install) and a
  security note explaining first-run takeover.
- **Documentation audit fixes.** Root `SECURITY.md` now describes the account,
  session, invite and reset model instead of the removed PIN. Added
  `docs/DEPLOY.md` and `docker/docker-compose.homeserver.yml` for the real
  home-server topology (`proxy-net`, no published port, `kidlab-data` volume,
  Nginx Proxy Manager target). Refreshed the README (demo-seed default, `kid`
  role, runtime-vs-env settings, LLM base-URL contract, API table), `AGENTS.md`
  curriculum, `docs/PLAN.md` module numbers, `docs/UI-SPEC.md` launch/parent
  sections, and the `.env.example` files. No application code changed.

## [1.3.0] - 2026-12-10

Adds the HTML-is-boxes bridge, in-browser server settings, and a family overview.

### Added

- **HTML-is-boxes bridge labs.** A new lesson plus four `htmllab` puzzles between
  Stage 0 and the markup modules. Learners build a page by placing allowlisted
  boxes (header/main/footer, headings, paragraphs, lists, images) and can style
  them. The server validates and escapes the submitted tree, grades it
  deterministically, and never sends a hidden solution; unsafe tags or unknown
  fields are rejected with `400`.
- **Online onboarding in Grown-ups → Settings.** The AI provider, key, model,
  SMTP server, public link, session lifetime, secure-cookie mode, reverse-proxy
  trust, sandbox limits, rate limits, and demo-seed flag can be set in the browser.
  Values are stored in `settings.runtime_config` and take precedence over the
  matching `.env` value when present; secrets stay write-only.
- **Stats tab and a Manage KidLab overview.** Family account and learner counts,
  AI usage, lessons/puzzles/projects, points, leaderboard highlights, a
  per-learner table, and a version/release card replace the old reassurance box.
- **View as Explorer / View as Builder.** The Grown-ups menu can switch to the
  real kid UI through hidden preview profiles that never appear in profile
  lists, scoreboards, mentor logs, or stats.

### Changed

- **Refreshed README screenshots.** All six screenshots were recaptured in a
  landscape 2880×1800 layout so the documentation matches the current UI.

## [1.2.0] - 2026-12-10

Adds the trophy board and a new Stage 0 that teaches logic before any code.

### Added

- **Trophy board and scoreboard.** Weekly and career trophy views with a
  timeline of awards, collectible badges, and a leaderboard toggle so a family
  can switch between time windows. Backed by `/api/scoreboard`,
  `/api/scoreboard/timeline`, and `/api/scoreboard/badges`; the board is
  learner-only and shows names/avatars/scores, never account details.
- **Stage 0: pre-code labs.** Four unplugged lessons and twelve no-typing
  challenges that come before HTML/CSS/JS:
  - a **turtle** lab that walks, turns, and repeats to draw shapes;
  - a **drag-and-drop rule builder** for AND / OR / NOT logic;
  - **sequence-ordering** puzzles that put everyday steps in the right order.

## [1.1.0] - 2026-12-10

Multi-user accounts replace the single parent PIN, alongside the first public
launch docs.

### Added

- **Multi-user accounts and roles.** One parent account plus any number of kid
  accounts, each with a username and password. A single `parent` role reaches the
  grown-ups area; kids carry the `kid` role and cannot touch another profile.
- **Password policy and feedback.** Salts and `scrypt` hashes, with a policy that
  rejects short, common, personal (name/username/email), and trivial repeat or
  sequence passwords, taught through live kid-level feedback in the UI.
- **Server-side sessions.** httpOnly session cookies with a rolling 30-day
  lifetime; logout ends one session, a password reset ends them all, and login
  locks for 15 minutes after five failures per username + IP.
- **Invite-only onboarding.** Single-use invite codes (7-day expiry) created in
  the parent dashboard, optionally emailed over SMTP, redeemed at `/join/<code>`
  to create a kid account and profile.
- **Optional SMTP email** (`SMTP_*`, `APP_URL`) for invite delivery and
  password-reset links; KidLab is fully functional with email disabled.
- **Self-service password reset.** A one-hour, single-use reset link with a
  generic response whether or not the account exists.
- **Legacy PIN migration.** An install upgrading from 1.0.0 is detected
  (`needsMigration`): the parent enters the old PIN once, sets a new parent
  password, and hands each existing child a one-time claim code so they can pick a
  username and password without losing their work.
- **Server-side progress.** Lesson and challenge completion is stored per profile
  in SQLite and served through `/api/progress`, replacing browser-local storage
  (with a one-time `/api/progress/import` path).
- **`TRUST_PROXY`** so per-IP login lockout and rate limits read `X-Forwarded-For`
  correctly behind a reverse proxy.
- **Public launch docs.** Restructured README with screenshots, plus `LICENSE`,
  `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, this changelog, a CI
  workflow, Dependabot, and issue/PR templates.

### Removed

- The parent PIN system (`PARENT_PIN`), the PIN-gated dashboard, and the
  PIN→profile picker. Replaced by the parent account, sessions, and invites.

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
