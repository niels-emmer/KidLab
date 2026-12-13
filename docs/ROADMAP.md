# KidLab roadmap

**Current release: 2.1.1.** This is the roadmap, not a changelog: release history
lives in [CHANGELOG.md](../CHANGELOG.md) and GitHub Releases.

## Current state

- **Road to Coding:** six chapters, 19 lessons, 26 gating exercises and 34
  challenges. A lesson unlocks only when the previous one is mastered.
- **Learn → Play → Make:** one primary mission and one primary Make per lesson;
  extras are secondary and never competing CTAs. Projects carry provenance.
- **Four learning-flow sandboxes** — Turtle Studio, Step Sequencer, Rule
  Playground and Page Builder — inside a **20-template** Studio.
- **Seven statuses** from Noob to Coding Wizard, derived from completed chapters.
  Chapter and final certificates are family keepsakes, not official
  qualifications.
- **Lesson Q&A** is server-capped. Grading and point awards stay on the server;
  hidden answer fields are stripped from the payload.
- **One container, one SQLite file**, local media, no telemetry or CDN. An
  OpenAI-compatible LLM and SMTP are optional.
- A short README tour and a GitHub Pages showcase in `site/`.

## Decisions already taken

- Conditions open as **cause → outcome** (“door open → cat outside”) before
  true/false tables; the vocabulary is `WHEN` / `THEN` / otherwise.
- **One primary mission and one primary Make** per lesson. The flow contract is
  authored in `apps/web/src/lib/flow.ts`, mirrored for the seed, and gated by
  `check:flow`; see [CONTENT-GUIDE.md](CONTENT-GUIDE.md) and INV-24.
- **Rule worlds are declarative data**, never `eval`. Grading is
  server-authoritative and hidden answer fields are stripped.
- **Explorer and Builder are presentation tiers**, not permissions; neither tier
  loses functionality the other has.
- **No block editor.** A declarative puzzle plus a token editor does the
  conceptual work; block→text transfer evidence is mixed.
- **Godot is a later desktop graduation**, not part of the web progression: its
  export weight and WebAssembly CSP needs do not fit the web path at this age.
- **Certificates are keepsakes**, not official qualifications.

## Future work

### Template ideas

These are the still-useful ideas from the retired Studio research; the full
catalogue is not being carried forward.

- **Magic Paint** (Explorer) — a rainbow finger trail with brush-size and sparkle
  knobs. Cheap and lovely, but low extendability.
- **Memory Match** (Builder) — a pairs grid with a flip-back guard; a closed game,
  best as a Builder option rather than a bundle anchor.
- **Maze Runner** (Builder) — a level is a string grid, the best “a level is
  text” teaching device. Near-duplicate of Platformer Kit; ship one, not both.

### Deferred

- **Explorer rule-world rendering.** The pre-code puzzle players and HTML box
  player are already Explorer-first; `RuleWorld` still uses text-dense cards for
  both tiers.
  Open question: the same world with an icon-first UI, or a simpler world per
  challenge?
- **Trace/predict visualiser.** Step-through execution would attack
  conditional-scope misconceptions, but needs an instrumented interpreter and a
  child-appropriate step UI. Revisit after the Explorer work.
- **Parent authoring UI for rule worlds.** Lessons and challenges can be created
  through the parent API; rule worlds still need a parent-facing editor.
- **Chapters table.** Chapter metadata is seed data today. Promoting it to a table
  would let a parent rename or reorder chapters; certificate snapshots make a
  rename safe for already-issued rows.
- **Embedded editor for code gates.** Code gates currently link out to the
  challenge page, which keeps one server truth. Embedding would duplicate the
  editor and autosave.
- **Certificate presentation.** The print sheet is deliberately typographic and
  monochrome. Adding Paper Path art is possible but makes print heavier; keep it
  simple unless asked.

## Open questions

1. Explorer rule worlds: same world with an icon-only UI, or a genuinely simpler
   world per challenge?
2. Does the AI track belong after the game, or earlier once variables are
   understood?
3. Is a third curriculum tier wanted, or does Explorer stay “same content, easier
   interface”?
4. Chapters: keep seed constants, or promote to a parent-editable table?

## Verification

The definition of done is in [AGENTS.md](../AGENTS.md). Curriculum authoring and
review rules are in [CONTENT-GUIDE.md](CONTENT-GUIDE.md).
