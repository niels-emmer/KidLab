# Curriculum Content Guide

Conventions, hard constraints and known traps for editing KidLab's lessons,
challenges and puzzles. Read this before changing any seed content.

Related: [`PLAN.md`](./PLAN.md) for what is built and what is next.

---

## 1. Where content lives

| File | Contents |
|---|---|
| `apps/api/src/data/logic-curriculum.ts` | Stage 1, modules 1–8 (unplugged + puzzles) |
| `apps/api/src/data/curriculum.ts` | Stage 2, modules 9–14 (projects, games, AI) |
| `apps/api/src/lib/ruleworld.ts` | Rule-world + choice puzzle types, simulator, grading |
| `apps/api/src/db/seed.ts` | Seeding, ordering, content revisions |
| `apps/web/src/components/RuleWorld.tsx` | Rule-world player |
| `apps/web/src/components/ChoicePuzzle.tsx` | Multiple-choice player |

Lesson and challenge `ord` values form one sequence each. Stage 1 uses 1–8,
Stage 2 uses 9–14 (lessons) and 11–18 (challenges).

---

## 2. Seeding and content revisions

Seeding runs on every boot and is idempotent, in two mechanisms:

**Sentinels** guard *structural* seeding, which only ever inserts:

- `seeded_v1` — profiles, PIN, the original six modules.
- `seeded_v2` — Stage 1 and the re-slotted ordering.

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
concepts — exactly the problem Stage 1 exists to fix.

### Answer keys never reach the browser

`publicPuzzle()` in `routes/challenges.ts` strips `RWPuzzle.answer` and each
`ChoicePuzzle.options[].correct`. Grading always reads the full puzzle from the
database.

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
makes "both branches executed" impossible to express, so module 3's lesson is
true by construction rather than by convention.

The learner submits an **ordered** list of rule ids, so sequencing is
expressible. Unknown ids are ignored, duplicates dropped, and the count capped.

Each world may override the puzzle goal with `goalWhen`, which is how a single
puzzle requires different outcomes per room.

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

Stage 1 is deliberately **unplugged** for modules 1, 2, 3, 4, 5, 6, 7 and 8:
the lesson page hides the editor and points at the matching challenge.

---

## 7. Verification

No test runner exists in this repository. Verify a content change with this
checklist.

**Build**

```bash
cd apps/api && npx tsc --noEmit && npm run build
cd apps/web && npx tsc --noEmit && npm run build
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

**Upgrade path** — roll the database back and reboot:

1. `UPDATE settings SET value='{"revision":N-1}' WHERE key='content_revision'`
2. restore the old lesson body / re-insert the retired challenge slug
3. reboot and confirm the new content, the new rows, the removed rows, and that
   a second boot changes nothing.

---

## 8. Known limits

- **Explorer tier is not implemented for puzzles.** `tier` exists and is
  respected by the list endpoints, but `RuleWorld` renders identically for both
  tiers. This is the top item in `PLAN.md`.
- **`tier: 'both'` renders as the badge "Bonus"** (pre-existing wording in
  `Learn`'s `tierName`).
- **No trace visualiser.** Debugging is taught by inspection and the console,
  not by stepping through execution.
