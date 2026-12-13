# Architecture

## System shape

One Node process serves everything on one port. There is no separate web server,
message queue, or WebSocket. For reachability beyond the LAN, run a TLS reverse
proxy in front; the app itself serves plain HTTP on `:3000` and sets `Secure`
cookies when `APP_URL` is https. The home-server container publishes **no host
port** and is reached only through `proxy-net`; see [docs/DEPLOY.md](DEPLOY.md).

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
  src/env.ts              Startup env parsing; `paths.sqlite`, `paths.media`.
  src/db/index.ts         initDb/getDb/getSqlite; WAL, foreign_keys, busy_timeout=5000.
  src/db/ddl.ts           Idempotent CREATE TABLE IF NOT EXISTS statements.
  src/db/migrations.ts    One-time SQLite rebuilds: activity_events kinds +
                          the road awards cutover marker.
  src/db/schema.ts        Drizzle table definitions (source of truth for query shapes).
  src/db/seed.ts          seedIfNeeded(): sentinels v1/v2 + CONTENT_REVISION revisions.
  src/data/curriculum.ts  projects/games/AI seeds (lessons 14-19), starter code inline.
  src/data/logic-curriculum.ts  logic-before-syntax seeds (lessons 6-13): unplugged + puzzles.
  src/data/precode-curriculum.ts  pre-code seeds (lessons 1-4): unplugged + no-typing puzzles.
  src/data/htmllab-curriculum.ts  HTML-is-boxes bridge (lesson 5): lesson + 4 htmllab puzzles.
  src/data/road.ts        Road 2.0: chapter map, lesson positions, gating slugs, status ladder.
  src/lib/road.ts         Derived road state: lesson/chapter state, resume, status, mastery.
  src/lib/roadMap.ts      Structural integrity checks for data/road.ts (seed + CI).
  src/lib/lessonQuestions.ts  Lesson Q&A caps/counters, ask state, tutor suffix.
  src/lib/ruleworld.ts    Rule-world/choice/turtle/builder/sequence/htmllab types,
                          simulators, allowlist validation and grading. Dependency-free.
  src/routes/*.ts         health, config, auth, setup, invites, profiles,
                          progress, projects, lessons, challenges, run, mentor,
                          agent, parent, scoreboard, road, certificates.
  src/lib/password.ts     scrypt hashes, password policy, invite codes.
  src/lib/session.ts      httpOnly session cookie <-> hashed sessions row; preview cookie.
  src/lib/runtime.ts      DB-backed operator settings that override .env at runtime.
  src/lib/preview.ts      hidden Explorer/Builder profiles behind the parent's view-as switch.
  src/lib/stats.ts        family usage aggregates for the Stats tab.
  src/lib/mailer.ts       optional SMTP (invites, password resets), re-reads runtime config.
  src/lib/sandbox.ts      runCode(): JS harness + Python prelude, spawn/timeout.
  src/lib/mentor.ts       MENTOR_SYSTEM_PROMPT, offlineMentor() rules, callLlm().
  src/lib/agent.ts        planStage / diffStage (LCS unified diff) / testStage (vm).
  src/lib/checks.ts       File checks for `kind:'code'` (includes/regex/jsEval/custom).
  src/lib/media.ts        serveMedia(): traversal guard + HTTP Range (206/416).
  src/lib/pin.ts          scrypt hash / timingSafeEqual verify.
  src/lib/gamification.ts server-authoritative points, ISO weeks, caps, badges,
                          backfill and weekly-champion sweep.
  src/lib/roadStatus.ts   The single status derivation from completed chapters.
  src/lib/certificates.ts Idempotent chapter/final issuance, serial allocation,
                          name/payload snapshots, migration backfill, overlay marker.
  src/lib/store.ts        settings helpers, dayKey, ai_usage counters.
  src/lib/validate.ts     Zod schemas for every request body.
  src/lib/http.ts         fail/notFound/badRequest, requireParent, toIso.

apps/web/
  src/main.tsx            ErrorBoundary > ThemeProvider > ToastProvider > Router > Profile.
  src/App.tsx             Routes; lazy-loads ChallengeDetail and StudioEditor (CodeMirror).
  src/components/AppShell.tsx  Header nav, profile chip, theme toggle, footer, PageHeading.
  src/components/CertificateOverlay.tsx  One-time chapter celebration (CSS confetti).
  src/components/CertificateSheet.tsx    The printable black-on-white keepsake.
  src/components/Art.tsx       Tier room backdrops, mascot poses, artefact icons.
  src/components/RoadArt.tsx   Road art renderer: inline SVG data + RoadPoster fallback.
  src/components/RoadPoster.tsx  Local poster fallback (accent tile + concept icon).
  src/components/LessonAsk.tsx  "Ask about this lesson" box + offline FAQ.
  src/assets/road/art.ts       Road art registry (lesson/, chapter/, status/ keys).
  src/components/SandboxPreview.tsx  buildSrcdoc + console/sound/export bridges + message-source check.
  src/components/EditorWorkspace.tsx Code/Preview/Console panes, resizable split (lg+).
  src/components/CodeEditor.tsx      CodeMirror 6, oneDark, JS lint via parse-only.
  src/components/TemplateBuilder.tsx Per-template Explorer knob panel (KnobSpec + generate).
  src/components/AgentWorkflow.tsx   Spec -> Plan -> Diff -> Approve -> Test.
  src/components/MentorDrawer.tsx    Radix Dialog side sheet, 4 mentor modes.
  src/components/TurtlePuzzle.tsx    Command-block turtle player (no typing).
  src/components/BuilderPuzzle.tsx   Drag-objects + compose-a-rule player.
  src/components/SequencePuzzle.tsx  Reorder-the-steps player.
  src/components/ChoicePuzzle.tsx    Multiple-choice player.
  src/components/HtmlBoxPuzzle.tsx   Drag-elements-into-page-boxes player (htmllab).
  src/components/SetupWizard.tsx     First-run parent-account wizard.
  src/components/SettingsDialogs.tsx AI/email/server dialogs (used by Parent).
  src/pages/*.tsx         Launch, Login, Join, Migration, Reset, Home, Road, Learn,
                          LessonDetail, Challenges, ChallengeDetail, Studio,
                          StudioEditor, Scoreboard, Certificates, CertificatePrint,
                          Parent (+ parent/ tabs: Profiles, Certificates, Stats,
                          Invites, Lessons, Logs, Settings).
  src/lib/api.ts          Typed fetch client, ApiError, session cookie.
  src/lib/templates.ts    20 starter templates with per-template knob schemas.
  src/lib/sandboxes.ts    File trios for the four learning-flow sandboxes
                          (turtle-studio, step-sequencer, rule-playground,
                          page-builder) that templates.ts registers.
  src/lib/flow.ts         The Learn ↔ Play ↔ Make contract (LESSON_FLOW,
                          CHALLENGE_MAKE, CHALLENGE_KINDS).
  src/lib/lessonQuestions.ts  Three curated ask chips per lesson (check:flow).
  src/lib/storage.ts      Legacy completed-challenge import, theme/reading prefs.
  src/assets/             Bundled illustrations: illustrations/, mascot/, icons/ (hashed WebP).
  src/index.css           HSL design tokens, .touch-target, prose styles.
  scripts/check-*.ts      check:templates, check:flow, check:art; check-header-band.mjs
                          (browser header regression).
```

## Database schema

SQLite, WAL mode, `foreign_keys=ON` (note: no FK constraints are declared; deletion is
manual and transactional in `routes/profiles.ts`). Timestamps are epoch **ms**
(`INV-9`). JSON columns are `TEXT` in DDL and `{ mode: 'json' }` in Drizzle.

| Table | Columns |
| --- | --- |
| `accounts` | `id` PK · `username` (unique, lowercase) · `email` null (unique when set) · `password_hash` · `password_salt` · `role` CHECK(kid,parent) · timestamps |
| `profiles` | `id` PK · `account_id` null (unique when set) · `name` · `avatar` · `tier` CHECK(explorer,builder) · `daily_ai_limit` INT default 50 · `is_preview` INT default 0 (hidden view-as profile) · `road_summary_seen` INT default 0 (server-side cutover marker) · `created_at` INT |
| `sessions` | `id` PK (SHA-256 of the cookie token) · `account_id` (idx) · `created_at` · `last_seen_at` · `expires_at` (idx) |
| `invites` | `id` PK · `code_hash` (unique) · `name` · `avatar` · `tier` · `email` null · `profile_id` null (claim target) · `created_by` · timestamps · `used_at` · `used_by` · `revoked_at` |
| `password_resets` | `id` PK · `account_id` (idx) · `token_hash` (unique) · `created_at` · `expires_at` · `used_at` |
| `login_attempts` | `id` PK · `username` · `ip` · `success` INT · `at` (idx on username+ip+at) |
| `progress` | `id` PK · `profile_id` · `kind` CHECK(challenge,lesson) · `slug` · `created_at` — unique `(profile_id, kind, slug)` |
| `lessons` | `id` PK · `slug` (unique idx) · `title` · `summary` · `tier` CHECK(explorer,builder,both) · `ord` (idx) · `content_md` · `diagram` JSON null · `video_url` null · `video_path` null · `starter` JSON · `kind` CHECK(code,unplugged) default `code` · `challenge_slugs` JSON default `[]` (lesson → mission) · `make_template_id` null (gallery id or `starter`) · `alternative_template_ids` JSON default `[]` · `chapter_slug` null · `chapter_position` null · `required_challenge_slugs` JSON default `[]` · `hero_art` null · `concept` JSON null (2.1: `{intro,headers,rows}`) · `created_at` |
| `challenges` | `id` PK · `slug` (unique idx) · `title` · `summary` · `tier` · `ord` (idx) · `instructions_md` · `starter_files` JSON · `hints` JSON · `checks` JSON · `kind` (`code,ruleworld,choice,turtle,builder,sequence,htmllab`) default `code` · `puzzle` JSON null · `make_template_id` null (overrides the kind default) · `created_at` |
| `projects` | `id` PK · `profile_id` (idx) · `title` · `template` · `files` JSON · `source_kind` CHECK(lesson,challenge,template) default `template` · `source_slug` null (lesson/challenge slug or gallery id) · `created_at` · `updated_at` |
| `project_versions` | `id` PK · `project_id` (idx) · `label` · `files` JSON · `created_at` |
| `mentor_logs` | `id` PK · `profile_id` (idx) · `mode` (mentor mode, or `lesson`) · `kind` (`mentor|lesson`, default mentor) · `provider` · `code` JSON · `question` null · `lesson_slug` null · `reply` · `created_at` |
| `ai_usage` | `id` PK · `profile_id` · `day` TEXT `YYYY-MM-DD` · `count` INT — unique `(profile_id, day)` |
| `activity_events` | `id` PK · `profile_id` (idx) · `kind` CHECK(lesson,challenge,project,version,agent_test,streak,lesson_mastered,chapter,road) · `slug` · `points` INT · `meta` JSON null · `created_at` (idx) — unique `(profile_id, kind, slug)`; the path kinds are added by a one-time table rebuild in `db/migrations.ts` |
| `weekly_champions` | `week_start` TEXT `YYYY-MM-DD` PK · `profile_id` · `points` INT · `awarded_at` |
| `certificates` | `id` PK · `profile_id` (idx) · `kind` CHECK(chapter,final) · `chapter_slug` null · `serial` (unique) · `child_name` (snapshot) · `status_id` · `status_name` · `payload` JSON (immutable chapter/lesson/status snapshot) · `issued_at` · `seen_at` null — unique `(profile_id, kind, IFNULL(chapter_slug,''))` makes issuance idempotent |
| `settings` | `key` PK · `value` JSON — holds `parent_pin` (legacy only), `daily_ai_limit_default`, `leaderboard_enabled`, `runtime_config`, `activity_backfill_v1`, `road_awards_cutover_v1`, `schema_activity_kinds_v2`, `certificates_backfill_v1`, `seeded_v1`, `seeded_v2`, `content_revision`, `setup_complete` |

`projects.files` and `project_versions.files` hold `{ html, css, js, state? }`;
`challenges.starter_files` and `mentor_logs.code` hold `{ html, css, js }`.
`state` is the optional persisted sandbox model (INV-25). It is absent on old
projects and on non-sandbox templates, so every reader must treat it as optional
and untrusted.

## API routes

All JSON under `/api`. Errors: `{"error":{"code","message"}}`. Body limit 2 MB.

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/api/health` | `{status,uptime,version}` for Docker healthcheck | — |
| GET | `/api/config` | LLM/SMTP status, defaults, templates, media, `needsSetup`, `needsMigration` | — |
| POST | `/api/auth/login` | `{username,password}` → session cookie + `{account,profile}` | — |
| POST | `/api/auth/logout` | Clear the session | session |
| GET | `/api/auth/me` | Current `{account,profile}` | session |
| POST | `/api/auth/password/check` | Live policy rules `{password, username?, name?, email?}` | — |
| POST | `/api/auth/password/change` | `{currentPassword,newPassword}`; keeps this session | session |
| POST | `/api/auth/password/reset-request` | `{username}`; always generic | — |
| POST | `/api/auth/password/reset` | `{token,newPassword}`; ends all sessions | — |
| POST | `/api/setup` | First run `{parentPassword}`; `409 already_setup` after | — |
| POST | `/api/setup/migrate` | Legacy `{pin,parentPassword}` → claim codes | — |
| POST/GET | `/api/invites` | Create / list invites | **Parent** |
| DELETE | `/api/invites/:id` | Revoke an unused invite | **Parent** |
| GET | `/api/invites/:code` | Preview a live invite | — |
| POST | `/api/invites/:code/accept` | `{username,password}` → join or claim | — |
| GET | `/api/profiles` | Profiles plus login status and derived `status`, sorted by `createdAt` | **Parent** |
| POST | `/api/profiles` | Create a (login-less) profile | **Parent** |
| PATCH | `/api/profiles/:id` | Rename / avatar / tier / limit | **Parent** |
| DELETE | `/api/profiles/:id` | Cascade delete profile, account, projects, logs, progress | **Parent** |
| POST | `/api/parent/profiles/:id/claim` | New claim code for a passwordless profile | **Parent** |
| POST | `/api/parent/accounts/:id/password` | Set a kid's password | **Parent** |
| GET | `/api/profiles/:id/projects` | Project summaries, newest first | own profile |
| GET | `/api/projects/:id` | Full project incl. files | own profile |
| POST | `/api/projects` | Create project (validates ownership and provenance: a `lesson`/`challenge` slug must exist) | own profile |
| PUT | `/api/projects/:id` | Save; auto-snapshot ≥60 s after the last one | own profile |
| DELETE | `/api/projects/:id` | Delete project + versions | own profile |
| GET | `/api/projects/:id/versions` | Version list (metadata only) | own profile |
| POST | `/api/projects/:id/versions` | Manual snapshot | own profile |
| POST | `/api/projects/:id/versions/:versionId/restore` | Restore files | own profile |
| GET | `/api/progress` | `{challenges,lessons}` for the session profile | session |
| POST | `/api/progress` | `{kind,slug}` mark; a locked lesson is `409 lesson_locked` | session |
| POST | `/api/progress/import` | One-time localStorage import (no lock check) | session |
| GET | `/api/road` | Derived road: chapters, lesson states, resume, status, progress, `showStatusSummary` | session |
| POST | `/api/road/summary-seen` | Idempotently dismiss the grandfathered status card for this profile | session |
| GET | `/api/certificates` | The child's certificates plus the one unseen chapter certificate (`pending`) | learner profile |
| POST | `/api/certificates/:id/seen` | Record the overlay dismissal (idempotent); owner or parent | own profile / **Parent** |
| GET | `/api/certificates/:id` | The print payload; owner or parent, never another kid | own profile / **Parent** |
| GET | `/api/parent/certificates` | `?profileId=`; kids plus issued certificates for the Grown-ups tab | **Parent** |
| GET | `/api/lessons` | `?tier=` filter (includes `both`); each row has `challengeSlugs`, `makeTemplateId`, `alternativeTemplateIds`, `chapterSlug`, `chapterPosition`, `requiredChallengeSlugs`, `heroArt`, `concept` | — |
| GET | `/api/lessons/:slug` | Full lesson incl. `starter`, `challengeSlugs`, the road fields and the 2.1 `concept` block; adds `ask` (`used/limit/remaining`) when a learner session is present | — |
| POST | `/api/lessons/:slug/ask` | Lesson Q&A; locked `409`, caps `429` with `remaining`, offline `503`; returns reply + counter | session |
| POST/PUT/DELETE | `/api/lessons[/:id]` | Write lessons; optional `challengeSlugs` validated against real challenges | **Parent** |
| GET | `/api/challenges` | `?tier=` filter; includes `completed` | — |
| GET | `/api/challenges/:slug` | Full challenge; hidden answer fields stripped, code `checks` return `{id,label}` only | — |
| POST | `/api/challenges/:slug/simulate` | Body per kind; ungraded trace/state preview | — |
| POST | `/api/challenges/:slug/check` | Grade by `kind`; records a pass | session |
| POST | `/api/run` | Run JS/Python; rate limit `RATE_LIMIT_RUN_MAX`/min | session |
| POST | `/api/mentor` | Hint; rate limit; daily cap only for LLM | session |
| GET | `/api/mentor/logs` | `?profileId=`, newest first | **Parent** |
| POST | `/api/agent` | `plan` / `diff` / `test` stage; optional `projectId` | own profile |
| GET | `/api/scoreboard` | `?window=week/month/all`; player rows (each with derived `status`), me, champion | learner profile |
| GET | `/api/scoreboard/timeline` | `?window=`; per-day events and totals | learner profile |
| GET | `/api/scoreboard/badges` | Earned/locked badge shelf | learner profile |
| GET/PUT | `/api/parent/settings` | AI limit, leaderboard, runtime LLM/SMTP/links/session/proxy/sandbox/rate overrides | **Parent** |
| POST | `/api/parent/settings/test-email` | `{to}`; send a test through saved SMTP | **Parent** |
| GET | `/api/parent/stats` | Family counts, usage, leaderboard highlights, per-learner rows | **Parent** |
| POST/DELETE | `/api/parent/preview` | Start / stop `{tier:explorer|builder}` kid-view preview | **Parent** |
| GET | `/media/*` | Local media with HTTP Range | — |

Session = a valid `kidlab_session` cookie. **Parent** = a session whose account
role is `parent`. A kid may only act on its own `profile_id`; anything else is 403.
A parent with the `kidlab_preview` cookie resolves learner routes against the hidden
preview profile for that tier (`activeProfile`), so the kid pages work without
touching a real child's data. Preview profiles are excluded from profile lists,
scoreboards, mentor logs, and stats.

### Challenge check / simulate bodies

`check` requires a session; `simulate` is public. Both accept a superset of
fields keyed by `kind`; grading always reads the full puzzle from the database
and `publicPuzzle()` strips the hidden answer fields (`answer`,
`options[].correct`, `correctOrder`). Code challenges return their `checks` as
`{ id, label }` only; the expected patterns stay server-side.

| kind | `check` / `simulate` body | `simulate` response |
| --- | --- | --- |
| `code` | `{ files:{html,css,js} }` (check only) | — |
| `ruleworld` | `{ ruleIds?: string[], ticks?: number }` (legacy `{puzzle:{…}}` also accepted) | `{kind:"ruleworld", ok, traces}` |
| `choice` | `{ choiceId }` (check only) | — |
| `turtle` | `{ commands: TurtleCommand[] }` | `{kind:"turtle", ok, trace, end, violation, goalMet, steps}` |
| `builder` | `{ objects?: Record<objectId,roomId>, rule?: {atoms,joiner?,action?} }` | `{kind:"builder", ok, rooms, whenHolds, goalMet, actionApplied, detail}` |
| `sequence` | `{ order: string[] }` | `{kind:"sequence", order}` (echo only) |
| `htmllab` | `{ tree: HtmlLabNode[] }` | `{kind:"htmllab", ok, html, css, peek}` (sanitized preview + read-only tags) |

The `check` response shape is unchanged: `{passed, results:[{id,label,passed,detail}], earnedHint, explain}`.
A pass calls `recordProgress`, which awards the normal 30-point challenge event.
Malformed bodies (wrong types, oversized arrays) are rejected with `400` before
grading. `TurtleCommand` is `{op:'forward',steps} | {op:'turn',dir} | {op:'repeat',times,body}`.

## Road to Coding

Learn is a gated six-chapter road. The map is authored in
`apps/api/src/data/road.ts` (`ROAD_CHAPTERS`, `LESSON_ROAD`, `STATUS_LADDER`,
`ROAD_LESSON_ORDER`) and copied onto each `lessons` row by the seed (road columns
from content revision 9; the current revision is 11). The state is derived on
every `GET /api/road` from this profile's `progress` rows; nothing is stored, so a
1.6 profile is grandfathered by evidence and no retro-pay is possible.

- `progress(kind='lesson')` means "the child passed the lesson gate";
  `progress(kind='challenge')` means a gate passed.
- A lesson is **mastered** when both proofs exist. `ensureLessonMastery()` — the
  single predicate in `lib/road.ts` — is called from both entry points
  (`POST /api/progress` and a passed `/api/challenges/:slug/check`) and is
  idempotent: it reads evidence and writes the path awards (`lesson_mastered`,
  `chapter`, `road`) only on a real transition.
- Lesson state: `mastered` > `locked` > `in-progress` > `available`, computed in
  road order with prefix mastery. The next lesson opens only when every earlier
  lesson is mastered. A locked lesson still returns its payload and renders
  read-only.
- Status is the highest completed chapter's `statusId` (default `noob`); it never
  comes from points. `nextStatus` is the first incomplete chapter's status.
- `POST /api/progress {kind:'lesson'}` on a locked lesson is `409
  lesson_locked`; `POST /api/progress/import` is exempt so history replays in any
  order.
- Chapter metadata is seed data, not a table. The 19 lesson heroes, 6 chapter
  banners and 7 status badges are inline SVG data in
  `apps/web/src/assets/road/art.ts`, rendered by `RoadArt` with `RoadPoster` as the
  deliberate-missing-key fallback (`docs/ROAD-ART.md`, `check:art` requires every
  key). Chapter and final certificates are issued by `lib/certificates.ts`
  (INV-29).

### `GET /api/road`

```jsonc
{
  "status": { "id": "rule-keeper", "name": "Rule Keeper", "meaning": "..." },
  "nextStatus": { "id": "loop-tamer", "name": "Loop Tamer", "meaning": "...", "lessonsAway": 2 },
  "progress": { "lessonsDone": 7, "lessonsTotal": 19, "exercisesDone": 11, "exercisesTotal": 26, "percent": 37 },
  "resume": { "chapterSlug": "think-in-rules", "lessonSlug": "otherwise", "step": 3, "stepTotal": 4 },
  "showStatusSummary": false,
  "chapters": [
    {
      "slug": "wake-up-robot", "title": "Wake Up, Robot", "themeLine": "...",
      "order": 1, "statusId": "tinkerer", "accent": "sky", "art": "chapter/wake-up-robot",
      "state": "complete", "progress": { "done": 3, "total": 3, "percent": 100 },
      "lessons": [
        {
          "slug": "rules-around-you", "title": "Rules All Around You", "position": 1,
          "state": "mastered", "understood": true,
          "gateCount": 2, "gatesPassed": 2,
          "requiredChallengeSlugs": ["rule-cat-and-mouse", "rule-sun-or-lamp"],
          "unlockedBy": null
        }
      ]
    }
  ]
}
```

`state` is `locked | available | in-progress | mastered`. `unlockedBy` is set only
on a locked lesson. `resume` is the first lesson that is not mastered (`null` when
complete). `showStatusSummary` is the server-side grandfathered-status marker
(INV-28).

## Lesson page anatomy (2.1)

The lesson page order is fixed: hero → title/summary → **The big idea** →
**A closer look** → the rest of `contentMd` (ending in **Remember**) → the ask
box → the gate → the exercises → the Make (when mastered).

- **A closer look** is `lessons.concept` (`{intro, headers, rows}`), authored in
  `apps/api/src/data/lesson-concepts.ts` and seeded under `CONTENT_REVISION` 11.
  It renders a real table (`th scope="col"`, zebra rows, 16–18 px); a 3-column
  table becomes labelled cards below `sm` so the page never overflows at 390 px.
- The **Watch it happen** diagram/video box is gone in 2.1. `lesson.diagram`
  stays in the payload (the Q&A tutor uses its title as the public key idea), but
  no lesson page renders it.
- The **gate** (`apps/web/src/lib/lessonGate.ts`) is always present on an
  unlocked lesson until mastery. `lessonGateAction()` returns `understand`
  (heading *Understand the lesson?* + button *Let's do some exercises*),
  `resume` when understood but not mastered (heading + *Go to my exercises* that
  scrolls/focuses the list), `complete` when mastered (compact *Lesson complete*
  with Next/Back), and `hidden` only while locked. This is what keeps a
  grandfathered 1.6 read from silently hiding the gate.
- `exercisesVisible()` gates the exercise list on `understood`, so pressing the
  gate reveals it in place. The ask box sits above the gate and stays usable
  before and after understanding.

## Lesson Q&A — "Ask about this lesson"

`POST /api/lessons/:slug/ask` is session + learner-profile only and runs these
checks **before any model call**, in order:

1. the lesson exists and is unlocked for this profile (`409 lesson_locked`);
2. the question is non-empty, trimmed and ≤280 characters (`400`);
3. the per-lesson lifetime cap from `settings.lesson_questions_per_lesson`
   (default 3, clamped 3–10) → `429 lesson_question_limit`;
4. the hard per-profile daily ceiling of **12** → `429 lesson_question_daily`;
5. the existing `dailyAiLimit` / `ai_usage` counter → `429 ai_limit`;
6. the existing mentor rate limiter (`rateLimitMentorMax()`, 1 minute).

Counters are derived from persisted `mentor_logs` rows with `kind='lesson'`; the
client never supplies a count. Cap responses carry `used/limit/remaining` (and
the daily fields). With no LLM (`llmConfigured()` false) the route returns
`503 offline` and writes nothing; the lesson page then shows its static FAQ
instead of the box.

A successful ask calls the same `callLlm` path with `MENTOR_SYSTEM_PROMPT` plus a
lesson-tutor suffix built only from public fields (title, slug, summary, key
idea / diagram title). The user message is the current question only; no
`contentMd`, exercise instructions, puzzle answers, sandbox state, profile data
or history is sent. The prompt requires ≤90 words, one plain explanation, one
analogy, one question back, never the exercise answer, ≤4 lines of code, and an
off-topic redirect to a grown-up. A successful reply increments `ai_usage` and
writes one row: `kind='lesson'`, `mode='lesson'`, `provider='llm'`,
`lesson_slug`, question and reply. `mode` keeps the existing mentor modes for
the old drawer rows; `kind` is the discriminator (existing rows default to
`mentor`). The parent **Mentor logs** tab labels lesson rows
"Lesson question — <title>".

The web pieces are `components/LessonAsk.tsx` (collapsed box, three curated
chips from `lib/lessonQuestions.ts`, 280-char input, visible counter, aria-live
answer, cap/offline states) and the new "Lesson questions per lesson" field in
Grown-ups → Settings. The daily ceiling is read-only at 12.

## Points, status and the cutover

The authoritative award table is `lib/gamification.ts` `POINTS` (full table in
[docs/GAMIFICATION.md](GAMIFICATION.md)): `lesson_mastered` 60, `chapter` 100,
`road` 250, `challenge` 30, `project` 10 (1/profile/UTC day), `version` 5
(2/day), `agent_test` 15 (1/profile/UTC day, slug `<day>`), `streak` 5
(35/week), champion 50/week. `lesson` 20 remains for backfill/history only; a new
"understand" press pays 0 and the 60-point mastery award lands when the gates
also pass.

`ensureLessonMastery()` writes `lesson_mastered`, then `chapter` and `road` when
the map says they are complete. Every award is unique on
`(profile_id, kind, slug)`, so re-reads/replays pay 0. On a real transition the
helper is called from both entry points (`POST /api/progress` and a passed
challenge check).

**No retro-pay.** `db/migrations.ts` writes
`settings.road_awards_cutover_v1` at the first boot after the cutover migration. The mastery helper
compares the lesson's latest evidence (`progress.created_at` of the understand
row and its last gate pass) with that marker; evidence before it is grandfathered
and never writes a path event. A lesson completed after the cutover pays
normally. `db/migrations.ts` also rebuilds `activity_events` once behind
`schema_activity_kinds_v2` to add the new CHECK kinds, copying every row and
recreating all indexes. Existing events, career/weekly/monthly totals, the
backfill sentinel and `weekly_champions` are unchanged.

**Status.** `lib/roadStatus.ts` `deriveRoadStatus(profileId)` is the single
derivation: a chapter is complete when every remaining lesson in it is
understood and every required gate passed; status is the highest completed
chapter's `statusId`, or `noob`. It is used by `/api/road`, `buildScoreboard` (a
`status` on each player and `me`), `GET /api/profiles` (the parent kids list) and
the Home greeting. Sorting, points, preview/demo filtering and privacy are
unchanged. `chapterLessonSlugs()` is the one membership rule (authored order
filtered to lessons that still exist), shared with `buildRoad` and certificate
issuance; an empty chapter is never complete (INV-30).

**Grandfather summary.** `GET /api/road` returns `showStatusSummary` when the
profile has a non-`noob` status and `profiles.road_summary_seen` is false. The
Road page dismisses it through the idempotent `POST /api/road/summary-seen`, so a
second device never shows the card again; a fresh `noob` profile never sees it.

## Certificates

`lib/certificates.ts` owns issuance. A row is an **immutable snapshot**: `child_name`,
`status_id` / `status_name` and `payload` (chapter/lesson titles, counts, next chapter)
are copied at issue time, so a later profile rename or chapter edit never rewrites an
already-issued certificate. The payload is what the print view renders; the live
chapter map is never consulted for an existing row.

**Issuance is idempotent.** The unique index on
`(profile_id, kind, IFNULL(chapter_slug,''))` means one chapter certificate per
profile+chapter and one final certificate per profile. `ensureChapterCertificate()`
is called from `ensureLessonMastery()` on the same real transition that writes
`lesson_mastered`/`chapter`; `ensureFinalCertificate()` runs when `road:v2` lands.
Both re-check completion themselves, so an incomplete or locked chapter never
issues. Preview profiles are excluded.

**Serials** are human-readable per UTC year: `KIDLAB-<year>-<4 digits>` (for
example `KIDLAB-2026-0007`). `nextSerial()` reads the highest serial for that year
and adds one; the unique serial index turns a concurrent collision into a retry
with the next number rather than a duplicate.

**Grandfathering.** The chapter payload lists only remaining lessons via
`chapterLessonSlugs()`, so a deleted lesson is not printed as awarded.
`backfillCertificates()` runs once behind
`settings.certificates_backfill_v1` at boot. For every non-preview profile it
issues a certificate for each **already completed** chapter (and the final if
every chapter is complete). A chapter completed after the cutover (there is a
`chapter` event at/after `road_awards_cutover_v1`) is live: its certificate is
unseen so the child gets the overlay. Older evidence is issued at the cutover
timestamp and marked seen, so a 1.6 child is not ambushed by old celebrations.
Re-running the backfill adds nothing.

**Overlay.** `certificates.seen_at` is the server marker. `GET /api/certificates`
returns `pending` = the oldest unseen chapter certificate; `POST
/api/certificates/:id/seen` sets it idempotently. The overlay is mounted in
`AppShell` for learner pages and listens for a `kidlab:progress` event fired by
the progress/challenge-check client methods, so it appears immediately after the
last exercise without a reload. Dismissing on one device therefore hides it on
every device; the final certificate is marked seen at issue and never fires the
chapter overlay.

**Print.** `/certificates/:id` (owner or parent) renders `CertificateSheet`, always
black on white. `index.css` sizes it to one page at 186 mm × 255 mm, which fits
both A4 (210×297) and Letter (216×279) at 10 mm margins, and hides the app header,
footer and mobile nav. Printing needs no external assets; the browser's own
header/footer is the only thing the print dialog must turn off.

## Startup and seed sequence

1. `start()` → `initDb()`: create `DATA_DIR`, `DATA_DIR/media`, open
   `kidlab.sqlite`, set WAL / `foreign_keys` / `busy_timeout`, run `DDL` (which
   also creates `activity_events`, `weekly_champions` and `certificates` on an
   older database), apply `COLUMN_MIGRATIONS` + `POST_MIGRATION_DDL`, then run
   `migrateActivityKinds()` and `ensureRoadAwardsCutover()`.
2. `seedIfNeeded()` runs in generations, all idempotent:
   - **v1** (`seeded_v1`): demo profiles (`prof_alex` builder 🚀, `prof_sam`
     explorer 🐣) and linked demo accounts **only when `SEED_DEMO_PROFILES` is
     enabled**; the original modules; `daily_ai_limit_default` (50). Demo seeding
     also writes `setup_complete`. No `parent_pin` is written on a new install.
   - **v2** (`seeded_v2`): inserts the logic track and re-slots every `ord`
     so the pre-syntax modules come first.
   - **content revisions** (`content_revision` < `CONTENT_REVISION`): inserts any
     new rows, then overwrites the authored fields of slugs listed in
     `REFRESHED_*_SLUGS`, then deletes `RETIRED_CHALLENGE_SLUGS`, and re-applies
     every `ord`. Order matters: insert before overwrite, or a row introduced by a
     revision never appears. `CONTENT_REVISION` 4 inserts the pre-code "Before
     Code" track (4 lessons, 12 puzzles) and shifts the older modules up.
     `CONTENT_REVISION` 5 inserts the HTML-is-boxes bridge (1 lesson, 4 `htmllab`
     puzzles) between the pre-code track and the markup modules. `CONTENT_REVISION` 6 fills
     `lessons.challenge_slugs` so an unplugged lesson's "Go to Play" opens its own
     mission. Revisions 7–8 added the Make half and the learning-flow prose pass;
     revision 9 adds the Road grouping (`chapter_slug`, `chapter_position`,
     `required_challenge_slugs`, `hero_art`) from `data/road.ts`; revision 10
     moves the art keys to `lesson/<slug>` / `chapter/<slug>`; revision 11 adds
     the "A closer look" concept block (`lessons.concept`).
   - **demo top-up**: if demo mode is on and no parent account exists, link the
     Alex/Sam profiles to demo accounts so an older dev database can log in.
   Total seed: **19 lessons, 34 challenges** (8 code, 7 rule world, 4 choice,
   3 builder, 5 turtle, 3 sequence, 4 htmllab).

   Onboarding is derived from the `accounts` table, not a flag:
   `needsSetup` = no `parent` account and no legacy PIN; `needsMigration` = no
   parent account but a legacy `parent_pin` exists. `POST /api/setup` creates the
   one parent account; `POST /api/setup/migrate` verifies the old PIN once and
   issues claim invites for passwordless profiles. `GET /api/config` exposes both
   flags. The `setup_complete` sentinel is still written for compatibility.
   Then `backfillActivity()` turns pre-gamification `progress` and `projects`
   rows into `activity_events` once (sentinel `activity_backfill_v1`),
   `sweepChampions()` settles every ISO week that closed while the app was off,
   and `backfillCertificates()` issues grandfathered chapter/final certificates
   once (sentinel `certificates_backfill_v1`).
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

Two Compose files, deliberately different:

- `docker/docker-compose.yml` is **local/LAN**: it bind-mounts
  `${KIDLAB_DATA:-./data}:/data`, publishes `${KIDLAB_PORT:-3000}:3000`, and sets
  `NODE_ENV=production` (CORS off), `restart: unless-stopped`, and the
  healthcheck. No `.env` is required.
- `docker/docker-compose.homeserver.yml` is **production**: container `kidlab`,
  no `ports:` at all, the external `${PROXY_NETWORK:-proxy-net}` network, a named
  volume `${KIDLAB_VOLUME:-kidlab-data}:/data`, optional `.env`, and the same
  restart policy and healthcheck. The reverse proxy targets `http://kidlab:3000`.

Running the local file on the home server would publish a colliding host port and
mount an empty bind directory instead of the data volume — the app would boot to
the setup wizard and look like data loss. [docs/DEPLOY.md](DEPLOY.md) has the
topology, NPM target, backup and release runbook. While no parent exists the
server prints a first-run setup token (INV-22).

Volume layout (a bind mount locally, the `kidlab-data` named volume in production):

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
- **Single parent account.** There is exactly one `parent`; a second grown-up is a
  follow-up, not a role you can invite.
- **Sessions are cookie-based and single-origin.** The SPA and API must be served
  from the same origin (true in production and through the Vite proxy in dev).
- **Email is optional.** Without SMTP, invites are on-screen codes and
  self-service password reset is unavailable; the parent sets kid passwords.
- **No server-push channel.** Challenge progress is stored server-side and read on
  navigation; there is no WebSocket/SSE live update between devices.
- **`/api/run` has no UI caller.** The Studio previews in the iframe instead; the
  runner exists for API use and future features.
