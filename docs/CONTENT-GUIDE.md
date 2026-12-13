# Curriculum Content Guide

Conventions, hard constraints and known traps for editing KidLab's lessons,
challenges and puzzles. Read this before changing any seed content.

Related: [`ROADMAP.md`](./ROADMAP.md) for current state and future work.

---

## 1. Where content lives

| File | Contents |
|---|---|
| `apps/api/src/data/precode-curriculum.ts` | Pre-code track, lessons 1–4 (unplugged + no-typing puzzles) |
| `apps/api/src/data/htmllab-curriculum.ts` | HTML-is-boxes bridge: lesson 5, challenges 13–16 (`htmllab`) |
| `apps/api/src/data/logic-curriculum.ts` | Logic-before-syntax track, lessons 6–13 (unplugged + puzzles) |
| `apps/api/src/data/curriculum.ts` | Projects, games and AI, lessons 14–19 |
| `apps/api/src/lib/ruleworld.ts` | Rule-world, choice, turtle, builder, sequence and HTML-box types, simulators, grading |
| `apps/api/src/db/seed.ts` | Seeding, ordering, content revisions |
| `apps/web/src/components/RuleWorld.tsx` | Rule-world player |
| `apps/web/src/components/ChoicePuzzle.tsx` | Multiple-choice player |
| `apps/web/src/components/TurtlePuzzle.tsx` | Turtle command-block player |
| `apps/web/src/components/BuilderPuzzle.tsx` | Drag-objects + compose-a-rule player |
| `apps/web/src/components/SequencePuzzle.tsx` | Reorder-the-steps player |
| `apps/web/src/components/HtmlBoxPuzzle.tsx` | Drag-elements-into-page-boxes player |

Lesson and challenge `ord` values form one sequence each. The pre-code track
uses 1–4 (lessons) and 1–12 (challenges); the HTML-is-boxes bridge uses 5 and
13–16; the logic track uses 6–13 and 17–26; projects/games/AI use 14–19 and
27–34. The bridge shift is applied in `curriculum.ts` at export time, so the
logic and project seed files keep their readable 1-based `ord` literals.

---

## 2. Seeding and content revisions

Seeding runs on every boot and is idempotent, in two mechanisms:

**Sentinels** guard *structural* seeding, which only ever inserts:

- `seeded_v1` — demo profiles, the original project/game/AI modules, defaults (the legacy
  `parent_pin` row is migration-only and is not written on a new install).
- `seeded_v2` — the eight logic modules and the re-slotted ordering.

`seeded_v2` added the eight logic modules and `CONTENT_REVISION` 4 moved them
ahead of markup; revision 5 inserted the HTML-is-boxes bridge; revision 6 added
the lesson → challenge links (`lessons.challenge_slugs`), backfilled for existing
databases. Revision 7 added the Make half (`make_template_id` +
`alternative_template_ids`); revision 8 rewrote every lesson body to name its
linked mission(s) and primary Make. Revision 9 adds the Road grouping
(`chapter_slug`, `chapter_position`, `required_challenge_slugs`, `hero_art`) from
`data/road.ts`; revision 10 moves the art keys to the `lesson/<slug>` and
`chapter/<slug>` convention; revision 11 adds the **"A closer look"**
concept block (`lessons.concept`) to every lesson. The current seed is 19 lessons
/ 34 challenges.

**`CONTENT_REVISION`** guards *authored text*, which has to overwrite rows that
already exist. Inserting a row that is already present is a no-op, so without
this a rewritten lesson would never reach an existing database.

To change a lesson or challenge body:

1. Edit the seed.
2. Add its slug to `REFRESHED_LESSON_SLUGS` or `REFRESHED_CHALLENGE_SLUGS`.
3. Bump `CONTENT_REVISION` in `apps/api/src/db/seed.ts`.
4. If a slug is being replaced, add the old one to `RETIRED_CHALLENGE_SLUGS`.

**Order inside a revision matters:** insert → overwrite → retire. An earlier
version of this code only updated, so a challenge *introduced* by a revision was
never inserted and silently went missing. New rows must be inserted first.

### Lesson → challenge links

Every `LessonSeed` carries `challengeSlugs?: string[]`, stored as the JSON column
`lessons.challenge_slugs` (default `[]`). The first slug is the lesson's primary
mission; the rest are secondary. An unplugged lesson's "Go to Play" therefore
opens `/challenges/<first slug>` instead of the generic Play list, and the
challenge page shows a "From lesson" link back.

- The mapping lives in **one** place: `LESSON_CHALLENGE_LINKS` in
  `apps/api/src/data/curriculum.ts`, keyed by lesson slug. The exported
  `LESSON_SEEDS` copies it onto every lesson.
- `apps/api/src/lib/contentLinks.ts` validates it: every slug must exist in
  `CHALLENGE_SEEDS`, no lesson may list a mission twice, and no mission may be
  claimed by two lessons. The seed **throws at boot** on a broken link, and
  `npm --prefix apps/api run check:content` runs the same gate in CI.
- An empty array is allowed and keeps the `/challenges` fallback. When adding a
  lesson, add its key to `LESSON_CHALLENGE_LINKS`; the check flags a lesson that
  is missing from the table.
- Parent CRUD (`POST/PUT /api/lessons`) accepts an optional `challengeSlugs`
  array and rejects unknown slugs with `400`. A parent can create or edit
  lessons from **Grown-ups → Lessons**; such a lesson has no chapter, stays
  outside the road (so it never blocks progression), and is immediately readable
  by kids.

### Road grouping and gating exercises (2.0)

The learn order is now a gated road. The map lives in
`apps/api/src/data/road.ts`:

- `ROAD_CHAPTERS` — six chapters, each with `slug`, `title`, `themeLine`, `ord`,
  `statusId`, `accent` and an `art` key.
- `LESSON_ROAD` — one entry per lesson: `chapterSlug`, `position` (1-based,
  contiguous inside the chapter), `requiredChallengeSlugs` (the exercises that
  must pass) and `heroArt`.
- `ROAD_LESSON_ORDER` — the derived 19-lesson order; `check:road` compares it (and
  the chapter order/titles) to the approved proposal map, independently of the
  seed.
- `STATUS_LADDER` — `noob` → `tinkerer` → `box-builder` → `rule-keeper` →
  `loop-tamer` → `bug-hunter` → `coding-wizard`. Status is derived from completed
  chapters, never from points.

The seed copies the four per-lesson fields onto the `lessons` columns
(`chapter_slug`, `chapter_position`, `required_challenge_slugs`, `hero_art`) under
`CONTENT_REVISION` 9. A 1.6 database gains the columns and values in place; no
`progress`, project or point row is touched.

Rules for editing the map:

- A **gate** must be a real `CHALLENGE_SEEDS` slug. Puzzle kinds are fine; a
  `choice` gate is only allowed when named in `INTENTIONAL_CHOICE_GATES` (the
  approved map uses `rules-of-the-world` and `order-the-steps`). A one-tap
  multiple-choice gate is the weakest evidence, so it needs a reason.
- Every lesson appears exactly once; every chapter is non-empty with positions
  `1..n`; every chapter has a status id from the ladder and a non-empty art key;
  every lesson has a non-empty `heroArt`. `check:road` fails CI otherwise, and the
  seed throws at boot.
- `heroArt` / `chapter.art` are registry keys (`lesson/<slug>`,
  `chapter/<slug>`). A missing key renders the local `RoadPoster`; the art set is
  complete as inline SVG data in `apps/web/src/assets/road/art.ts`, and
  `npm --prefix apps/web run check:art` requires every chapter/lesson/status key.
  See `docs/ROAD-ART.md`.
- Changing a chapter, position, gate or status is a content change: edit
  `road.ts`, bump `CONTENT_REVISION`, update `docs/ARCHITECTURE.md` (Road to
  Coding) and `docs/ROADMAP.md`, and run
  `npm --prefix apps/api run check:road`.
- A `code`-kind gate links out to its challenge page; the puzzle gate is embedded.
  Passing there writes the same `progress(kind='challenge')` row, so the gate has
  one server truth regardless of where it was passed.

### A closer look (concept block, 2.1)

Every lesson page shows, directly under **The big idea**, a short concept
paragraph and a small examples table. The authored content lives in
`apps/api/src/data/lesson-concepts.ts` as `LESSON_CONCEPTS`, keyed by lesson slug,
and `curriculum.ts` copies it onto each `LessonSeed.concept`. The seed writes it
to the JSON column `lessons.concept` under `CONTENT_REVISION` 11.

```ts
interface LessonConcept {
  intro: string;      // 2-3 kid-readable sentences
  headers: string[];  // 2 or 3
  rows: string[][];   // 3 or 4 rows, each row.length === headers.length
}
```

Authoring rules (enforced by `npm --prefix apps/api run check:content`):

- **One paragraph, 2–3 sentences.** `intro` is at least 40 characters and
  expands the big idea; it does not repeat the exercise instructions.
- **2 or 3 columns.** Use the lesson's own vocabulary: `WHEN`/`THEN`,
  `COMMAND`/`WHAT IT DOES`, `SYMBOL`/`MEANING`, `STEP`/`WHY`. The headers are
  the labels a child already met in the body.
- **3 or 4 rows.** Every row has exactly one cell per header. No duplicate rows,
  no `TODO`/placeholder cells, and each cell is short (at most 60 characters).
- **True for this lesson, never the exercise answer.** Examples teach the
  concept; they must not hand over a gating puzzle's solution.
- **`rules-around-you` is literally a WHEN/THEN table** with four rows, because
  the parent asked for that shape by name.
- **All 19 lessons.** `check:content` also fails if `LESSON_CONCEPTS` is missing
  a lesson or names an unknown slug, so a new lesson cannot ship without a
  concept block.

Rendering is in `apps/web/src/pages/LessonDetail.tsx`: a real `<table>` with
`th scope="col"` and zebra rows at 16–18 px. A 3-column table stacks into
labelled cards below the `sm` breakpoint (the table returns above it), so the
page never gets a horizontal scrollbar at 390 px; a 2-column table fits at
390 px as a table.

### Certificate copy

Chapter and final certificates take their wording from this map and the seed:

- a chapter certificate uses `ROAD_CHAPTERS[].title` / `themeLine` / `statusId`
  and the lesson titles from the `lessons` rows;
- the final certificate uses all six chapter titles, the lesson counts and the
  `coding-wizard` status.

**The issue-time snapshot is authoritative.** Issued certificates store
`child_name`, `status_name` and a `payload` copy of those titles and counts, so
editing a chapter title, a lesson title or a child's name changes only
*certificates issued afterwards*; an existing print view keeps the words it was
awarded with. There is no `CONTENT_REVISION` bump for that reason (no seed row
changes), but if you rename a chapter, expect new certificates to use the new
name while old ones stay as printed.

Serial format is `KIDLAB-<UTC year>-<4 digits>`; the format and the
"family keepsake, not an official qualification" footer live in
`apps/api/src/lib/certificates.ts` and
`apps/web/src/components/CertificateSheet.tsx`, not in the curriculum seed.

### Lesson Q&A chips

Every lesson gets three curated suggested questions in
`apps/web/src/lib/lessonQuestions.ts` (keyed by the real lesson slug). The
"Ask about this lesson" box shows them when it opens; tapping one asks it
immediately and uses one of the lesson's questions.

- **Answerable from the lesson.** The tutor receives only the public title,
  slug, summary and key idea (diagram title), never `contentMd`. A chip that
  needs outside facts would be unfair; phrase it around a concept the lesson
  already teaches.
- **Three, not more.** The per-lesson cap is 3 by default (parent-tunable
  3–10), so three chips are the natural starting set.
- **No invented lessons.** Keys must match a real lesson slug. Do not add a
  chip key for a lesson that is not in the seed.
- **Gate.** `npm --prefix apps/web run check:flow` fails if a lesson has no
  chips, a chip is empty, the count is not three, or a key names an unknown
  lesson. When adding a lesson, add its three chips in the same change.
- **Not a quiz.** The chips are help, not a comprehension test; never encode a
  gating exercise's answer in a chip.

### The flow contract (one mission set, one Make)

Every lesson is a three-step path — **Learn → Play → Make** — and the written
content has to match it, or the page and the prose disagree.

- **One primary mission.** `challengeSlugs[0]` is *the* mission the lesson names
  in its prose; `[1..]` are "more missions". If the text says "try the Rain
  Button challenge", that slug must be in the lesson's list. Never name a mission
  the lesson does not link to.
- **One primary Make.** `lessons.make_template_id` is a gallery template id, or
  the sentinel `starter` (a code lesson whose own starter files are the Make).
  `alternative_template_ids` are "another way". The prose may mention the Make by
  the same name the gallery uses.
- **Where the values come from.** `apps/web/src/lib/flow.ts` (`LESSON_FLOW`) is the
  authored table; `apps/api/src/data/lesson-make.json` mirrors it for the seed and
  `check:flow` fails CI if the two drift, if a lesson has no Make, if a Make id is
  unknown, or if a gallery template is referenced by no lesson.
- **Naming rules.** Use the mission title as it appears in `challenges.title` and
  the template title as it appears in `TEMPLATES[].title`. A lesson body that says
  "build a weather window" is right; "build the weather project" is not.
- **The gate.** `npm --prefix apps/api run check:content` resolves those titles
  from the seed (`CHALLENGE_SEEDS`, `LESSON_SEEDS.starter.title`) and the API
  template catalogue (`apps/api/src/routes/config.ts`), then fails if a lesson
  names none of its linked missions, omits its Make title, or names a challenge it
  does not link to. `check:templates` keeps the web and API template titles equal,
  so the prose cannot drift from the gallery.
- **No generic hand-offs.** Never write "go to Play" or "open the Studio" as the
  next step; the page's path strip already offers the exact mission and Make, and
  `check:flow` keeps those links valid.
- **Play → Make by kind.** A challenge's Make comes from `CHALLENGE_MAKE` (code →
  the learner's own project; turtle → Turtle Studio; sequence → Step Sequencer;
  builder/ruleworld/choice → Rule Playground; htmllab → Page Builder), so new
  content does not declare a Make at all.

---

## 3. Authoring constraints (non-negotiable)

### `contentMd` is a TypeScript template literal

It is delimited by backticks. Inside it:

- **No backticks.** They terminate the string. Use 4-space indented blocks for
  code examples instead of fenced blocks.
- **No `${`.** It starts interpolation. Avoid it in prose entirely.

### Markdown cannot contain raw inline HTML

The renderer is `react-markdown` **without `rehype-raw`**, so an inline tag like
`<h1>` is silently **dropped** — `- <h1> is a heading` renders as
`- is a heading`.

- Name tags in prose without angle brackets: "h1 — a big heading".
- Put real markup in a 4-space indented block, which is a code block.

This is silent. Nothing warns you; the text just loses words.

### Starter HTML must be a fragment

`buildSrcdoc` (in `SandboxPreview.tsx`) assembles the document:

```
<html><head><style>…css…</style></head><body>…html…<script>…js…</script></body></html>
```

So a starter's `html` must **not** contain `<!doctype>`, `<html>`, `<head>`,
`<body>` or `<script>`. A full document still "works" because browsers append the
trailing script leniently, but it is wrong and it teaches boilerplate before
concepts — exactly the problem the logic track exists to fix.

### Lesson video is deferred in 2.1

The lesson page no longer renders a video player, and the parent editor no longer
offers `videoUrl` or `videoPath`. The API and database fields remain for a future
phase; do not advertise or add a lesson video until a player returns. Local
`/media/*` serving is unchanged.

### Authoring a Studio template

A template is a `StarterTemplate` in `apps/web/src/lib/templates.ts`: a `ProjectFiles`
trio, plus (optionally) a `knobs` schema and a kid-facing label. To add one:

- `html` is a fragment (above). `css` must not `@import` or `url(http…)`. `js` must
  compile (`new Function(js)`) and must not use `alert`, `confirm`, `prompt`,
  `localStorage`, `sessionStorage`, `indexedDB`, `fetch`, `XMLHttpRequest`,
  `WebSocket` or dynamic `import(` — the sandbox is `sandbox="allow-scripts"` and
  blocks all of them.
- Sound and helpers come from the injected `KIDLAB` prelude (`soundOn`,
  `unlockAudio()`, `tone()`, `beep()`, `chord()`, `rand()`, `pick()`, `shuffle()`,
  `exportPng()`). Never create an `AudioContext` before a gesture, and never call
  into audio when `KIDLAB.soundOn` is false.
- When a template animates, add a `@media (prefers-reduced-motion: reduce)` block
  (and check `matchMedia` in JS for programmatic motion) that replaces movement
  with a static/instant state.
- Add a `knobs: { specs, generate }` if the Explorer panel should drive it. Each
  spec's `default` must be valid for its kind, and `generate()` must return a safe
  fragment/JS.
- Add the `TEMPLATES` entry, a `PROJECT_KINDS` label, and a matching entry in
  `apps/api/src/routes/config.ts`.

#### Template criteria and anti-patterns

A template exists because it teaches something a lesson taught. It is a starter,
not a demo:

- one screen, one obvious extension seam; the working ceiling is about 160 lines
  of JS, and a feature is cut rather than exceeded;
- built from the sandbox envelope: DOM, CSS, canvas 2D, `requestAnimationFrame`,
  emoji, `data:`/`blob:` images, and WebAudio after a gesture. No `<audio>`/`<video>`,
  web fonts, `fetch`/XHR/WebSocket, storage, dialogs, downloads, fullscreen,
  clipboard or workers;
- small enough that a child can edit it, with no dead or fake controls;
- state is shown with text or an icon as well as colour;
- sound is off by default, and animation respects `prefers-reduced-motion`;
- never gated or filtered by tier; Explorer templates never require typing.

**Anti-pattern rule:** anything illogical for the student, or that does not help
the learning process, is a bug. Blocking examples: a control that silently
overwrites an unrelated project; hidden state the child must read code to find; a
model whose output is not computed from its inputs; a starter too large to edit; a
badge or link claiming an alignment the content does not have; colour-only
information. When a template and the rule conflict, cut the feature and record it.
A template a child ignores is a card taking space: fix it or remove it.

### Sandbox state model

A sandbox template may persist its model in `files.state` (optional,
`Record<string, unknown>`, capped at 64 KiB — INV-25). The loop is:

1. The child changes something in the sandbox; it calls `KIDLAB.saveState(obj)`.
2. The prelude posts `{ type: 'kidlab-state', state }`; `SandboxPreview` accepts
   it only from its own iframe and calls `onStateChange`.
3. `StudioEditor` throttles that into `files.state`; the normal autosave and
   Time Machine then store it with the project.
4. On a fresh document, `buildSrcdoc` injects the saved state as
   `KIDLAB.initialState`; the sandbox sanitises it and restores. Reset writes an
   empty model back.

Each sandbox owns its shape; the others must ignore it:

| Sandbox | State |
|---|---|
| Turtle Studio | `{ program: Command[], drawn: boolean }` (replayed on load) |
| Step Sequencer | `{ steps: { label, icon }[], loop: boolean }` |
| Rule Playground | `{ where, rule, picked }` — object rooms, conditions/joiner/action |
| Page Builder | `{ page: { header|main|footer: kind[] } }` — the built box tree |

The page style (palette) stays in `files.css`; state stores the tree, not styling.

`npm --prefix apps/web run check:templates` (also a CI step) enforces every rule
above, the API mirror and retired-id labelling. Two other gates cover the learning
flow: `npm --prefix apps/api run check:content` owns the canonical lesson → mission
map (`LESSON_CHALLENGE_LINKS` in `apps/api/src/data/curriculum.ts`), and
`npm --prefix apps/web run check:flow` owns lesson → Make / Play → Make
(`apps/web/src/lib/flow.ts`), which also proves every gallery template is
referenced by a lesson.

### Grading stays on the server

Grading always reads the full challenge from the database. `publicPuzzle()` in
`routes/challenges.ts` strips the hidden answer fields — `RWPuzzle.answer`, each
`ChoicePuzzle.options[].correct`, and `SequencePuzzle.correctOrder` — before the
payload is sent. Code challenges return their `checks` as `{ id, label }` only;
the expected patterns and values stay server-side. Turtle and builder puzzles
carry no hidden answer: their `goal` and targets are public by design. HTML-box
puzzles also carry no hidden solution tree: the goal assertions and
`styles.target` are public by design.

If you add a new puzzle field that reveals the solution, strip it there too.

---

## 4. Puzzle semantics

A rule world is data: `things` → `worlds` (fixtures) → `palette` (candidate
rules) → `goalWhen`.

| Concept | How it is expressed |
|---|---|
| AND | `when: [c1, c2]` — all must hold |
| OR | `any: [c1, c2]` — at least one must hold |
| NOT | `op: 'isNot'` on a single condition |
| Counter / loop | `then: [{ thing, prop, add: 1 }]` |
| Assignment | `then: [{ thing, prop, set: 'outside' }]` |

**Tick semantics:** all conditions are evaluated against the world *as it was at
the start of the tick*, then effects apply together. This is deliberate — it
makes "both branches executed" impossible to express, so the otherwise lesson
is true by construction rather than by convention.

The learner submits an **ordered** list of rule ids, so sequencing is
expressible. Unknown ids are ignored, duplicates dropped, and the count capped.

Each world may override the puzzle goal with `goalWhen`, which is how a single
puzzle requires different outcomes per room.

### 4.1 Pre-code kinds — turtle, builder, sequence

The pre-code track adds three no-typing kinds. All three are graded server-side in
`lib/ruleworld.ts`; the browser only animates the returned trace/state.

**Turtle** — `kind: 'turtle'`

```
grid:    { w, h }                       integer grid, x right, y down
start:   { x, y, heading: N|E|S|W }     N is up (y-1)
goal:    { type:'reach', x, y } | { type:'trail', cells:[{x,y}] }
walls?:  [{x,y}]
allowed: ('forward'|'turn'|'repeat')[]
maxSteps?: number                       default 400
```

Commands: `{op:'forward',steps}`, `{op:'turn',dir:'left'|'right'}`,
`{op:'repeat',times,body:[...]}`. A forward step into a wall or off the grid
stops the run and is a violation (the attempt fails). `trail` goals require the
set of visited cells to match the required cells exactly, so include the start
cell. `repeat` may nest; total commands and steps are capped.

**Builder** — `kind: 'builder'`

```
scene:   { rooms:[{id,label,emoji}], objects:[{id,label,emoji,room}] }
atoms:   [{ id,label,subject,verb:'in'|'is'|'isNot',target }]
actions: [{ id,label,verb:'move'|'join'|'go',subject,target }]
goal:    { description, checks:[{objectId,roomId}] }
joiner:  'and'|'or'|'both'              'both' lets the learner pick
```

An atom is true when `subject` is in room `target` (`isNot` inverts it). An
action moves `subject` to a room, or `join`s the room of an object (move
`mouse` to `cheese`). Grading lays out the learner's drag placement, tests the
WHEN, applies the chosen action, then checks the goal. No code is evaluated.

**Sequence** — `kind: 'sequence'`

```
items:       [{ id, label, emoji }]     shown in a shuffled order
correctOrder: [ids]                     STRIPPED from the public payload
```

Grading is exact order, with partial feedback (longest correct prefix and how
many steps are in the right place). Submission is `{ order: [ids] }`; unknown
ids never pass.

### 4.2 HTML box puzzles — `htmllab`

`htmllab` is the no-typing bridge between the pre-code track and real markup.
The learner drags element chips into fixed page boxes. The boxes (`zones`) are
the skeleton; the chips (`palette`) are the things placed inside them.

```
palette: [{ id, tag, label, emoji, text?, src? }]
zones:   [{ id, tag, label, parentZoneId?, accepts: tag[], max? }]
goal:    { assertions: [...] }
styles?: { enabled, zoneIds, props: ('background'|'size')[],
           target?: { zoneId, background?, size? } }
```

Exactly one zone is the root: `tag: 'body'` with no `parentZoneId`. Every other
zone points at a parent. The browser builds the fixed zone skeleton plus the
learner's chips into the submission:

```
{ tree: [{ id?, tag, text?, src?, style?, children? }] }
```

`tree` is the children of the implicit `body` root. A zone's `accepts` list is a
UI guide; the server grades the submitted tree against the tag allowlist below,
not against the zone list, so a hostile client cannot smuggle arbitrary tags.

**Allowlist** (enforced by `validateHtmlLabTree`; a violation is a `400`):

| Parent | May contain |
|---|---|
| `body` | `header`, `main`, `footer`, `div`, `section`, `h1`, `h2`, `p`, `button`, `img`, `ul` |
| `header`, `main`, `footer`, `div`, `section` | `div`, `section`, `h1`, `h2`, `p`, `button`, `img`, `ul` |
| `ul` | `li` only |
| `li`, `h1`, `h2`, `p`, `button`, `span`, `strong`, `em` | text plus `span`, `strong`, `em` |
| `img` | nothing (void) |

Also rejected: depth over **6**, more than **40** nodes, `script`/`style`/`iframe`
or any tag outside the table, unknown fields (Zod `.strict()` turns `onclick` or
an `attrs` bag into a `400`), and an `img` source that is not a
`data:image/(png|jpeg|gif|webp);base64,` URI. An `img` without a source renders
an inline emoji placeholder SVG.

**Assertions** are deterministic and never evaluate code:

| Type | Means |
|---|---|
| `contains` | a tag exists in the zone (or anywhere when `zoneId` is omitted); at least one, or exactly `count` when given |
| `childOf` | some node with `tag` has a direct parent with `parentTag` |
| `text` | some node with `tag` has text equal to `value` after whitespace normalisation and case-folding |
| `order` | the given `tags` appear as an ordered subsequence of the zone's direct children |

`styles.target` adds one extra result (`id: 'style'`, "Match the look") that
checks the selected zone's background swatch and text size. Backgrounds are
`sunshine|coral|mint|sky|grape|bubblegum`; sizes are `small|medium|large`. There
is no free-form CSS.

**Escaping and the preview.** `renderHtmlLab` is the only path from a submission
to markup: it emits allowlisted tags only and escapes `& < > " '` in text and alt
text. Text is never parsed as HTML, so a heading whose words are
`<script>alert(1)</script>` renders as visible text. The preview is returned from
`POST /challenges/:slug/simulate` and shown in the normal
`sandbox="allow-scripts"` iframe with the INV-3 CSP; there are no external
assets. `renderHtmlLabPeek` produces the same escaped, read-only HTML for the
Builder-only "peek at the tags" panel; Explorer profiles never receive the peek
toggle and see friendlier labels instead of tag names.

---

## 5. Check authoring traps

These have all caused real bugs in this project:

- **Substring checks are literal.** `includes('score = 10')` does *not* match
  `score === 10` (good), but `'score >= 1'` **is** a substring of
  `'score >= 10'` (bad). Use a regex with a lookahead: `score\\s*>=\\s*1(?!\\d)`.
- **Double the backslashes.** Patterns live inside template literals, so `\s`
  must be written `\\s` or it collapses to `s`.
- **Accept every spelling the course taught.** Module 8 teaches
  `score = score + 1`, so a check that only accepts `score += 1` fails a learner
  for following the course. Match both.
- **Check the outcome, not just the setup.** Count Your Bounces originally
  verified the element, the variable and the increment, but not that the score
  was ever written to the page — so a learner could pass with an invisible score.
- **A challenge with no checks cannot pass.** `/check` requires at least one
  result, so `kind: 'code'` challenges must define `checks`.
- **`jsEval` has `{ html, css, js, files }` in scope** and a 500 ms budget. It is
  the right tool for structural questions (`js.indexOf(…)` ordering), not for
  executing the learner's program (their code references `document`, which the
  check VM does not provide).

---

## 6. Pedagogy map

Each module targets a specific, documented misconception rather than a topic.

| Module | Targets | Source |
|---|---|---|
| 1 Rules of the World | statement vs command; cause → outcome before truth value | Rich et al. 2018 trajectory |
| 2 When This, Then That | one rule must work in every test world | trajectory goals 2, 4 |
| 3 Otherwise | *both branches execute*; "if" as "as soon as" | ICER 2025; Koli Calling C1.1/C1.2, C5 |
| 4 And · Or · Not | *OR read as exclusive-or*; AND/OR confusion | ICER 2025; conditional-reasoning literature |
| 5 Step by Step | all actions must be specified; first taste of debugging | trajectory goal 8 |
| 6 When It Happens | event fired but condition false | trajectory; Scratch event model |
| 7 Again and Again | *`repeat n` runs n+1*; body repeats as a unit | ICER 2025; ProMAT 2024 |
| 8 Remembering Things | Boolean as remembered condition; double-scoring bug | trajectory goal 10 |
| 9 Your First Screen | logic before markup; `id` as a name tag; punctuation has a job | PRIMM Predict |
| 10 Your First Game | loop + variables + AND + events, together | PRIMM; Use-Modify-Create |
| 11 Debugging | three bug classes: wrong operator, wrong order, wrong name | C4 scope errors; "first match wins" |

The logic track (lessons 6–13) is deliberately **unplugged** for all eight
lessons: the lesson page hides the editor and points at the matching challenge.

---

## 7. Verification

No test runner exists in this repository. Verify a content change with this
checklist.

**Build**

```bash
cd apps/api && npx tsc --noEmit && npm run build
cd apps/web && npx tsc --noEmit && npm run build
npm --prefix apps/api run check:content   # links resolve; each lesson names its mission + Make
npm --prefix apps/web run check:templates # gallery, API mirror, retired ids
npm --prefix apps/web run check:flow      # Learn → Play → Make contract
npm --prefix apps/web run check:art       # art keys, alt text, palette, no remote refs
```

**Fresh install + assertion matrix** — boot against a throwaway `DATA_DIR` and
drive the HTTP API:

```bash
DATA_DIR=/tmp/kidlab-check PORT=3100 NODE_ENV=production \
  node apps/api/dist/index.js
# first create a parent session (fresh DB), then reuse its cookie jar:
curl -c /tmp/kidlab.jar -X POST localhost:3100/api/setup \
  -H 'Content-Type: application/json' -d '{"parentPassword":"blue-frog-jumps"}'
```

Challenge checking now requires a session, so pass `-b /tmp/kidlab.jar` to every
`POST /api/challenges/:slug/check` in the matrix below.

Then assert, for every puzzle: the intended answer passes, and **each distractor
fails on its own**. For every `kind: 'code'` challenge: the untouched starter
must fail.

For `htmllab`, also drive the allowlist and escaping matrix: the empty zone
skeleton must fail, a hand-built solution must pass, and `li` outside `ul`,
depth over 6, more than 40 nodes, a `script`/`style`/`iframe` tag and an
`onclick` field must return `400`. Confirm that a heading whose text is
`<script>alert(1)</script>` comes back escaped from `/simulate`.

**Upgrade path** — roll the database back and reboot:

1. `UPDATE settings SET value='{"revision":N-1}' WHERE key='content_revision'`
2. restore the old lesson body / re-insert the retired challenge slug
3. reboot and confirm the new content, the new rows, the removed rows, and that
   a second boot changes nothing.

---

## 8. Known limits

- **Explorer tier is only partly adapted for puzzles.** The pre-code puzzle players
  (turtle/builder/sequence) and the HTML box player use large tap targets,
  tap-to-add and button-based reordering, so they work for Explorer without a
  separate layout. `HtmlBoxPuzzle` also hides tag names and the peek toggle from
  Explorer. `RuleWorld` still renders identically for both tiers. This remains in
  `ROADMAP.md`.
- **`tier: 'both'` renders as the badge "Bonus"** (pre-existing wording in
  `Learn`'s `tierName`).
- **No trace visualiser.** Debugging is taught by inspection and the console,
  not by stepping through execution.
