# PLAN — Road to Coding (KidLab 2.0)

**Status:** **2.0 complete — P0 (foundations) + P1 (the gated road) + P2
(anatomy and art) + P3 (lesson Q&A) + P4 (points, status, grandfathering) + P5
(certificates) implemented** on `feat/road-2.0`, cut from `origin/main`
(`fd04517`). This file records what shipped, what is deliberately deferred, and
the decisions still owed after 2.0.

Source of truth: the approved proposal
`road-to-coding-proposal.md` (sections 3, 4, 9, 12, 13).

---

## 1. What P0 delivered

| Piece | Where |
|---|---|
| Chapter map (6 chapters, 19 lessons, 26 gates) and status ladder | `apps/api/src/data/road.ts` (`ROAD_CHAPTERS`, `LESSON_ROAD`, `STATUS_LADDER`, `ROAD_LESSON_ORDER`) |
| Additive lesson columns: `chapter_slug`, `chapter_position`, `required_challenge_slugs`, `hero_art` | `apps/api/src/db/ddl.ts`, `schema.ts`, `seed.ts` (`CONTENT_REVISION` 9) |
| Derived road state: chapter/lesson state, resume, status, progress | `apps/api/src/lib/road.ts` (`buildRoad`, `evaluateLessonMastery`, `ensureLessonMastery`, `isLessonUnlocked`, `lessonsGatingChallenge`) |
| `GET /api/road` | `apps/api/src/routes/road.ts` |
| One idempotent mastery predicate shared by both entry points | `ensureLessonMastery()` called from `routes/progress.ts` (understand) and `routes/challenges.ts` (a passed gate) |
| CI gate | `apps/api/scripts/check-road.ts` → `npm --prefix apps/api run check:road` (also in `.github/workflows/ci.yml`) |
| Tests | `apps/api/test/road.test.ts` → `npm --prefix apps/api run test` |
| In-place upgrade | `COLUMN_MIGRATIONS` + content revision 9; verified against a 1.6-shaped fixture (see §4) |

### `GET /api/road` shape

```jsonc
{
  "status": { "id": "rule-keeper", "name": "Rule Keeper", "meaning": "..." },
  "nextStatus": { "id": "loop-tamer", "name": "Loop Tamer", "meaning": "...", "lessonsAway": 2 },
  "progress": { "lessonsDone": 7, "lessonsTotal": 19, "exercisesDone": 11, "exercisesTotal": 26, "percent": 37 },
  "resume": { "chapterSlug": "think-in-rules", "lessonSlug": "otherwise", "step": 3, "stepTotal": 4 },
  "chapters": [
    {
      "slug": "wake-up-robot", "title": "Wake Up, Robot", "themeLine": "...",
      "order": 1, "statusId": "tinkerer", "accent": "sky", "art": "chapters/wake-up-robot",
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
on a locked lesson. Status is derived from **completed chapters**, never points.
`resume` is the first lesson that is not mastered (null when the road is done).

### Mastery (P1 has no economy)

`progress(kind='lesson')` = "the child passed the lesson gate";
`progress(kind='challenge')` = "this gate passed". A lesson is mastered when both
proofs exist. `ensureLessonMastery()` is **derived and idempotent**: it reads the
two proofs and writes nothing, so understand-then-exercise and
exercise-then-understand reach the same state. P4 hangs the
`lesson_mastered` / `chapter` / `road` awards off this same helper.

---

## 2. What P1 delivered

- `/road` — six chapter cards on a vertical path, node states (colour + icon +
  word), chapter progress, resume CTA `Continue: <lesson>`, current status,
  next-status line, and one dismissible "already a <status>" summary card on the
  first visit after an upgrade (localStorage per profile, never a modal).
- `/learn` — the same card list, regrouped by chapter with the theme line and a
  lock/ready/done chip; tier filter kept and `?tier=` still honoured.
- `/learn/:slug` — P1 shell: chapter strip, poster illustration slot (P2 fills
  the real art), the reviewed content, the single primary lesson gate (in 2.1 the
  copy is **"Understand the lesson?" / "Let's do some exercises"**), then the
  embedded exercise stage. Locked lessons render
  read-only with a lock ribbon and "Finish *<lesson>* to unlock" — never a 404.
- Exercise stage — puzzle gates reuse the existing players (`RuleWorld`,
  `ChoicePuzzle`, `TurtlePuzzle`, `BuilderPuzzle`, `SequencePuzzle`,
  `HtmlBoxPuzzle`) and the existing `POST /api/challenges/:slug/check`. Code
  gates link to the challenge page; passing there satisfies the same gate.
- Unlock rule — the next lesson opens only when the current one is understood
  **and** every gate passed. `POST /api/progress {kind:'lesson'}` on a locked
  lesson is `409 lesson_locked`; `POST /progress/import` is exempt so history
  replays in any order.
- Resume — `/road` and `/home` both point at the first incomplete lesson of the
  first incomplete chapter; `/home` says "Continue your road" and names the
  lesson.
- `/challenges/:slug` — a "Step N of lesson M · <title>" strip with a back-link
  when the challenge is a gate.
- Nav — four kid tabs become **Road · Play · Make · Trophies**; desktop adds
  **Pick a lesson** only once the header fits (`min-[1060px]`). No CDN, no new
  asset.
- Browser regression — `npm --prefix apps/web run check:header` boots the built
  app, logs in as the demo learner, and asserts in headless Chrome that the
  signed-in header does not overflow at 900/1024/1280 px and that the fifth link
  stays hidden below 1060 px. (It is a local browser gate: it needs a Chrome
  binary and the two builds, so it is not in the default CI job.)

---

## 2a. What P2a + P2b delivered (lesson anatomy + the full art set)

- **Lesson anatomy** — the lesson page now opens with the chapter strip, the
  illustrated hero, the title/promise, **The big idea** (the first prose
  paragraph lifted out of the reviewed body), then the rest of the reviewed
  content, the ask box, the lesson gate and the exercise stage. The first
  paragraph is shown once, in the big-idea card. No Q&A slot was built in P2a.
  _Superseded in 2.1: P2a's **Watch it happen** diagram/video box is gone, **A
  closer look** sits under The big idea, and the gate copy is now **"Understand
  the lesson?" / "Let's do some exercises"** — see §2e._
- **Art system** — `apps/web/src/assets/road/art.ts` is the single inline-SVG
  registry; `components/RoadArt.tsx` renders it; `components/RoadPoster.tsx` is
  the fallback. Keys are `lesson/<slug>`, `chapter/<slug>`, `status/<id>`.
  The style and rules live in `docs/ROAD-ART.md` ("Paper Path"): 2-tone accent
  tokens, 3 px rounded strokes, no text, no remote/embedded assets.
- **Full set (P2b)** — all 19 lesson heroes, 6 chapter banners and 7 status
  badges are real; 0 fallback keys. The status correction is applied: **Noob** is
  the sprout; **Tinkerer** is a wind-up robot with a key in its back. Each hero
  carries one explanatory idea (e.g. `when-then` = a falling domino,
  `remembering-things` = a jar of marbles, `logic-state-debugging` = three
  machines under a magnifier).
- **Wiring** — lesson hero, `/road` chapter banner and status badge (summary +
  progress card), `/learn` chapter header and lesson thumbnails. The API seed
  keys moved to the same convention (`CONTENT_REVISION` 10).
- **Gate** — `npm --prefix apps/web run check:art` (in CI) requires every
  chapter/lesson/status key to have real art (a new lesson without art fails),
  and checks alt text, palette, viewBox, no text/image shapes and no remote
  reference. The poster fallback is still proven by temporarily removing a key.
- **Responsive fix** — the long "Next: <title>" button now wraps; the embedded
  exercise stage no longer overflows at 390 px.

## 2b. What P3 delivered (Ask about this lesson)

- **Endpoint** — `POST /api/lessons/:slug/ask` (session + learner profile):
  lesson unlocked (`409`), question trimmed 1–280 (`400`), per-lesson lifetime
  cap from `lesson_questions_per_lesson` (default 3, 3–10), hard daily ceiling
  12, existing `ai_usage`/`dailyAiLimit` cap, and the mentor rate limiter — all
  before any model call. Counts come from `mentor_logs kind='lesson'`; cap
  responses carry `used/limit/remaining`.
- **Offline** — no LLM → `503 offline`, nothing written; the page shows the
  static lesson FAQ (summary, worked example, first exercise) with no counter.
- **Logging** — additive `mentor_logs.kind` (`mentor|lesson`, default mentor for
  existing rows) and `lesson_slug`; lesson rows use `mode='lesson'`; the parent
  Mentor logs tab shows "Lesson question — <title>".
- **Prompt** — `MENTOR_SYSTEM_PROMPT` + a suffix from public lesson fields only
  (title, slug, summary, key idea); the user message is the current question
  only. No `contentMd`, exercise instructions, puzzle answer, sandbox state,
  profile data or history. The contract is ≤90 words, explanation + analogy +
  question back, never the exercise answer, ≤4 lines of code, off-topic →
  grown-up.
- **Web** — a collapsed box under the CTA: 3 curated chips per lesson
  (`lib/lessonQuestions.ts`, gated by `check:flow`), one-line 280-char input,
  visible per-lesson counter, answer in the existing markdown bubble, aria-live,
  cap-reached copy, and the offline FAQ. Parent Settings gains "Lesson questions
  per lesson" (3–10); the daily 12 is read-only.
- **Evidence** — 21 API tests (locked → no model, 4th ask → 429/ai_usage
  unchanged, ai_limit, 13th/day, oversize, offline consumes nothing, prompt
  excludes the exercise answer, mentor flow unchanged); light/dark 390/1280
  screenshots for the box/chips/counter/answer/cap/offline, plus the parent
  setting and mentor log.

## 2c. What P4 delivered (points, status, grandfathering)

- **Awards** — `lesson_mastered` 60, `chapter` 100, `road:v2` 250, written only
  by `ensureLessonMastery()` on a real transition and unique on
  `(profile, kind, slug)`. Re-reads/replays pay 0. The old `lesson` 20 is
  historical/backfill only.
- **Caps** — project 10 at 1/profile/UTC day; agent test 15 at 1/profile/UTC day
  (slug `<day>`); version 2/day, streak 35/week and champion 50/week unchanged;
  a non-road challenge pass still pays 30 once.
- **No retro-pay** — `road_awards_cutover_v1` is written at the first P4 boot and
  compared with each lesson's latest progress evidence; older evidence is
  grandfathered and writes no path event. `activity_events` is rebuilt once to
  add the new CHECK kinds, preserving every row and index; existing totals,
  windows, champions and the backfill sentinel are untouched.
- **Status** — `deriveRoadStatus` from completed chapters, surfaced on the
  scoreboard (player chips + the child's status card), Home greeting, and the
  Grown-ups kids list. Sorting, points and privacy are unchanged.
- **Summary** — `profiles.road_summary_seen` plus idempotent
  `POST /api/road/summary-seen`; `/api/road` returns `showStatusSummary`; a
  second device and a fresh noob profile do not see a dismissed card.
- **Evidence** — new P4 tests for every award/cap/cutover/status/marker plus a
  1.6-fixture migration test; light/dark 390/1280 screenshots of Home, the
  trophy board and the summary card.

## 2d. What P5 delivered (certificates)

- **Table** — `certificates` (additive DDL): `id`, `profile_id`, `kind`
  (`chapter|final`), nullable `chapter_slug`, unique human-readable `serial`,
  issue-time `child_name`, `status_id`/`status_name`, immutable `payload` JSON
  (chapter/lesson titles, counts, next chapter), `issued_at`, `seen_at`.
- **Issuance** — `ensureChapterCertificate()` from `ensureLessonMastery()` on the
  same real transition as the `chapter` award; `ensureFinalCertificate()` on
  `road:v2`. Unique `(profile_id, kind, chapter_slug)` makes both idempotent;
  incomplete chapters and preview profiles never issue.
- **Serials** — `KIDLAB-<year>-<4 digits>`; highest-for-year + 1, unique serial
  index, retry on collision.
- **Snapshots** — name, status and payload are copied at issue, so a later
  rename or chapter edit never rewrites a printed certificate.
- **Grandfathering** — `backfillCertificates()` once behind
  `certificates_backfill_v1`: completed chapters only, issued at the P4 cutover
  date and marked seen; a post-cutover chapter keeps its unseen overlay.
- **Overlay** — full-screen chapter celebration with status, chapter name, child
  name and "Next: …"; once per chapter per profile via the server `seen_at`
  marker, CSS confetti, reduced-motion and Radix focus handling.
- **Pages** — `/certificates` shelf, `/certificates/:id` A4/Letter print view
  (186 × 255 mm sheet, black on white, no external assets), child nav entry, and
  the Grown-ups Certificates tab with reprint of any child's kept name.
- **Evidence** — P5 tests for issuance/idempotence/completion-only/serials/
  snapshot/backfill/scoping/cascade; headless PDFs at A4 and Letter (one page,
  no clipping); light/dark 390/1280 screenshots of the overlay, shelf and print
  view.

## 2e. What the 2.1 lesson-clarity pass delivered (parent feedback)

- **Watch it happen removed** — the diagram/video box is gone from the lesson
  page. The lesson `diagram` data stays in the seed (the lesson Q&A still uses
  its title as the public "key idea"), but no page shows the box. No video
  replacement was added.
- **A closer look** — every one of the 19 lessons has a concept paragraph and an
  examples table in `apps/api/src/data/lesson-concepts.ts`, seeded into the new
  `lessons.concept` JSON column under `CONTENT_REVISION` 11. The page renders it
  directly under The big idea with `<th scope="col">`, zebra rows and 16–18 px
  text. A 2-column table fits at 390 px; a 3-column table becomes labelled cards
  below `sm` and a contained table above it, so the page never overflows.
- **Gate reordered and rewired** — content → Remember → ask → **Understand the
  lesson?** → exercises → Make. The primary button is **"Let's do some
  exercises"** and records understood, revealing the exercises in place. An
  already-understood, not-mastered lesson (including a 1.6 read grandfathered as
  understood) still shows the heading and a **"Go to my exercises"** button; a
  mastered lesson shows the compact **"Lesson complete"** state with Next/Back.
  The old "I understand" copy is gone everywhere.
- **Gates** — `check:content` now fails on a missing/short intro, wrong header or
  row count, ragged/duplicate/placeholder rows, or an overlong cell.
  `npm --prefix apps/web run test` covers the gate states and proves the old copy
  and the Watch box are absent; the browser pass checks all 19 lesson pages at
  390 px and screenshots light/dark at 390/1280.

## 3. Deliberate deviations from the proposal

| Proposal | Shipped | Why |
|---|---|---|
| `chapters` table | Chapter metadata lives in `data/road.ts`; lessons carry `chapter_slug` | The response shape is what the client needs. Chapter rows would be read-only seed data; deriving them avoids a second source to migrate and keeps state non-drifting. Add the table only if a parent needs to edit chapters. |
| `activity_events` kind rebuild | **Not done** | P1 state is derived from `progress`, and P4 owns the new award kinds. Rebuilding a CHECK constraint now would be risk without a P0/P1 payoff. The rebuild lands with P4. |
| Embedded editor for `code` gates | Code gates link to `/challenges/:slug`; puzzle gates embed | Embedding CodeMirror + preview per gate duplicates the challenge page and its autosave. The gate is still one server truth (`progress`). |
| `certificates: []` in `/api/road` | Omitted | P5 owns certificates; an always-empty field would imply a feature that does not exist. |
| `status:'complete'` on lessons | `mastered` | Matches the proposal's state vocabulary and the mastery model. |

---

## 4. Migration evidence (1.6 → 2.0)

A fixture was built from the current seed, then regressed to a 1.6 shape: the four
new lesson columns dropped, `content_revision` set to 8, the `activity_backfill_v1`
sentinel present, and a realistic profile inserted (3 lessons understood, 5 gates
passed, 10 activity events / 225 points, one closed week at 120).

Booting the new build against it produced:

- the four columns added by `COLUMN_MIGRATIONS`;
- `content_revision` 9 and all 19 lessons with a chapter, a hero key and gates;
- **unchanged** `activity_events` (10 rows / 225 points), `progress` (3 lesson +
  5 challenge), `weekly_champions`, lesson count (19) and challenge count (34);
- `GET /api/road` for the profile: chapter 1 complete, status `tinkerer`, 5 of 26
  exercises done, resume `order-matters`, career points 275 (225 + the existing
  50-point champion bonus). No retro-pay, no reset.

---

## 5. What P2–P5 still owe

| Phase | Still to build |
|---|---|
| **P2 · Make it legible** | **Complete (P2a + P2b):** the lesson anatomy, the full 32-key art set (19 heroes, 6 banners, 7 badges), the registry/renderer/fallback, `docs/ROAD-ART.md`, the Noob/Tinkerer correction, and `check:art` requiring every key. |
| **P3 · Ask about this lesson** | **Shipped:** `POST /api/lessons/:slug/ask`, the per-lesson/daily/AI caps, offline FAQ, `mentor_logs.kind` + `lesson_slug`, curated chips, the lesson ask box, and the parent setting. |
| **P4 · Points & status** | **Shipped:** the `lesson_mastered` / `chapter` / `road` awards, the cutover/no-retro-pay migration, the project/agent-test caps, derived status on the board/Home/ Grown-ups, and the server-side summary marker. |
| **P5 · Certificates** | **Shipped:** the `certificates` table, idempotent chapter/final issuance, serials and snapshots, the one-time grandfather backfill, the chapter overlay, `/certificates[/:id]`, A4/Letter print CSS, and the parent reprint path. |

---

## 6. Decisions left after 2.0

1. **Code gates** — keep the link-out, or invest in an embedded editor? Embedding
   is the bigger job and overlaps the challenge page.
2. **Chapters table** — keep seed constants (current), or promote to a table so a
   parent can rename/reorder chapters? Certificate snapshots make a rename safe
   for already-issued rows, so this is now a purely editorial decision.
3. **Certificate presentation** — the current sheet is typographic and
   monochrome. Adding the Paper Path chapter art is possible later, but it would
   make the print view larger and heavier; keep print simple unless asked.

The former summary-dismissal question is resolved: P4 stores
`profiles.road_summary_seen` on the server, and P5 does the same for the
certificate overlay (`certificates.seen_at`).

## 7. Deploy order for 2.0 (no data loss)

The upgrade is in-place and additive; the only destructive SQL is a one-time
table rebuild that copies every row.

1. **Back up before pulling.** Stop the container (or quiesce writes), then copy
   `${DATA_DIR}/kidlab.sqlite` **and** its `-wal`/`-shm` siblings (or run the
   documented SQLite `.backup`). Copy `${DATA_DIR}/media` too. Record the running
   image tag.
2. **Deploy the 2.0 image, keep the same `/data` volume.** Do not delete the
   volume. Do not run a fresh install against the old DB.
3. **First boot applies, in order:** `DDL` (adds `certificates` and the P4
   columns), `COLUMN_MIGRATIONS`, `migrateActivityKinds()` (rebuild
   `activity_events` once, preserving rows/indexes),
   `ensureRoadAwardsCutover()` (writes `road_awards_cutover_v1`),
   `backfillActivity()`, `sweepChampions()`, `backfillCertificates()`
   (`certificates_backfill_v1`). Each is a sentinel and safe to re-run.
4. **Verify:** `/api/health`; log in as a kid; `/api/road` shows the same status
   and no reset; `/api/certificates` shows only chapters that were actually
   complete; the trophy board totals are unchanged; a grandfathered certificate
   exists without an overlay.
5. **Rollback:** stop, restore the backed-up SQLite file and media, redeploy the
   previous image. Do not "downgrade" the rebuilt DB in place.
