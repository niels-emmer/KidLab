# KidLab — Project Plan

**Last updated:** 11 December 2026
**Legend:** ✅ done · 🟡 partly done · ⬜ not started · ⏸ deferred on purpose

> Studio template expansion and the 1.5.0 illustration pass are shipped; see
> [`docs/PLAN-STUDIO.md`](./PLAN-STUDIO.md) for the template plan.

---

## Where we are

The curriculum now starts where the learner actually is.

A parent reported that the seeded six modules opened with real HTML and CSS —
"the quotes, divs, ids" — while the child was still consolidating
`if door=open then cat=outside` in natural language.

In response the curriculum was rebuilt in stages — now three:

- **Stage 0 (modules 1–4): before code.** Four unplugged lessons and twelve
  no-typing puzzles. A child builds an AND/OR/NOT rule by dragging chips, drives
  a turtle with command blocks and `repeat`, and puts steps in order. Nothing
  here needs a keyboard.
- **HTML is boxes (module 5): the bridge into markup.** One unplugged lesson and
  four `htmllab` puzzles. The learner drags element chips into header, main and
  footer boxes, nests a card inside main, builds a list, and matches a target
  style — still no typing. A Builder-only peek reveals the real tags.
- **Stage 1 (modules 6–13): logic before syntax.** Propositions, if/then, if/else,
  AND/OR/NOT, sequencing, events, loops, variables. No markup, no editor.
- **Stage 2 (modules 14–19): the original projects**, re-slotted behind Stage 1,
  with modules 14–16 rewritten to bridge from logic into code.

Nothing was deleted. The original soundboard, game, bug hunts and AI modules all
survive, in a position that makes sense.

**Studio template expansion — done (1.5.0).** The 5-template gallery grew to 16
with per-template Explorer knobs, a sound preference, a PNG export bridge and
honest tier/input labels. Ten lessons now link to the template that continues
them. The full plan is [`docs/PLAN-STUDIO.md`](./PLAN-STUDIO.md) and the research
is [`docs/RESEARCH-STUDIO-TEMPLATES.md`](./RESEARCH-STUDIO-TEMPLATES.md).

**Illustration pass — done (1.5.0).** The UI now has a painted, tier-aware
identity: Explorer classroom and Builder workshop rooms in day and night for the
launch and Home screens; three Byte mascot poses for loading, empty, success and
onboarding states; and eight artefact icons (notebook, beaker, palette, rocket,
magnifier, lightbulb, medal, gem) in section headers and trophies. Artwork is
bundled as hashed WebP, so there is no CDN or external asset request. Preparation
and placement decisions are recorded in [`docs/UI-SPEC.md`](./UI-SPEC.md) §4.4.

**Lesson ↔ mission continuity — done.** Every lesson now carries
`challengeSlugs`, so an unplugged lesson's "Do this one together" panel lists its
real missions (title + kind) and "Go to Play" opens the primary one instead of the
generic Play list. The challenge page shows a "From lesson" link back, and
`/challenges?lesson=<slug>` filters Play to that lesson's missions. The mapping is
validated at boot and in CI (`check:content`); existing databases upgrade via
`CONTENT_REVISION` 6.

---

## Curriculum status

| Ord | Module (slug) | Title | Challenges | State |
|---|---|---|---|---|
| 1 | `rules-around-you` | Rules All Around You | 3 builder (AND, OR, NOT) | ✅ |
| 2 | `turtle-first-steps` | Turtle First Steps | `turtle-reach-star`, `turtle-around-wall`, `turtle-two-apples` (turtle) | ✅ |
| 3 | `turtle-repeat` | Say It Once, Do It Many Times | `turtle-draw-square`, `turtle-draw-staircase` (turtle) | ✅ |
| 4 | `order-matters` | Order Matters | `order-morning-routine`, `order-make-a-sandwich`, `order-dance-moves` (sequence) | ✅ |
| 5 | `html-is-boxes` | HTML Is Boxes | `boxes-basic`, `boxes-card`, `boxes-list`, `boxes-style` (htmllab) | ✅ |
| 6 | `truth-and-rules` | Rules of the World | `rules-of-the-world` (choice) | ✅ |
| 7 | `when-then` | When This, Then That | `cat-and-the-door` (rule world) | ✅ |
| 8 | `otherwise` | Otherwise | `otherwise` (rule world) | ✅ |
| 9 | `and-or-not` | And · Or · Not | `both-at-once`, `badge-day` (rule world) | ✅ |
| 10 | `step-by-step` | Step by Step | `order-the-steps` (choice) | ✅ |
| 11 | `when-it-happens` | When It Happens | `when-it-happens` (rule world) | ✅ |
| 12 | `again-and-again` | Again and Again | `again-and-again` (rule world) | ✅ |
| 13 | `remembering-things` | Remembering Things | `remembering-things` (rule world) | ✅ |
| 14 | `how-apps-work` | Your First Screen | `add-a-rain-button` | ✅ rewritten |
| 15 | `game-loop-physics` | Your First Game | `count-your-bounces` | ✅ rewritten |
| 16 | `logic-state-debugging` | Debugging: Three Kinds of Wrong | 3 bug hunts | ✅ rewritten |
| 17 | `how-ai-learns` | How AI Models Learn & Predict | `teach-it-doubt` | 🟡 unchanged, still reads fine |
| 18 | `prompt-engineering` | Prompt Engineering & Guardrails | `rewrite-the-prompt` | 🟡 unchanged, still reads fine |
| 19 | `first-agentic-build` | Your First Agentic Build | `power-ups-and-scoreboard` (builder only) | 🟡 unchanged |

`predict-the-rule` is a challenge-only choice puzzle in the Stage 0 track (it has
no lesson of its own).

Totals: **19 lessons, 34 challenges** (8 code, 7 rule world, 4 choice, 3 builder,
5 turtle, 3 sequence, 4 htmllab). Modules 1–13 are unplugged or no-typing: no
editor, no starter project. The HTML-is-boxes bridge shipped as
`CONTENT_REVISION` 5 in 1.3.0 and lesson → challenge links as revision 6; the
three Stage 2 AI modules (17–19) are the open review item below.

---

## Decisions taken (do not silently reverse)

1. **Outcome before truth value.** Conditionals open as cause → outcome
   ("door open → cat outside"), not as `true`/`false`. Children grasp "a
   conditional connects a condition to an outcome" *before* "a condition is
   something that can be true or false" (Rich et al., 2018; Luo et al. in the
   same literature). Starting with truth tables inverts the trajectory.
2. **No block editor — for now.** Research on block→text transfer is mixed; the
   one well-designed study (micro:bit MakeCode → Python) got its gains from
   explicit bridging, not from blocks. A declarative puzzle plus a token editor
   does the conceptual work for a fraction of the cost. If blocks are ever added,
   use Blockly (MIT) with a JS generator and a blocks/text toggle, like Pencil
   Code.
3. **Godot is a later graduation step, not part of the web progression.** MIT
   licence fits the project's values, but a ~6 MB WebAssembly payload per
   project, a WebGL2-only export, and a full scene-tree/inspector editor are the
   wrong weight for age 9 — and the export would require relaxing the sandbox CSP
   to allow `wasm-unsafe-eval`. Revisit at ~11–12 on the desktop.
4. **Rule worlds are declarative data, never code.** No `eval`, no user-authored
   expressions. Every puzzle is things → worlds → conditions → effects. This
   keeps grading deterministic and makes "both branches executed" unrepresentable.
5. **Grading is server-authoritative.** The browser never decides whether an
   answer is right, and answer keys are stripped from the payload the browser
   receives.

---

## Next, ranked

### 1. Explorer variants for puzzles — partly done 🟡

The Stage 0 players (turtle, builder, sequence) are Explorer-first by
construction: large tap targets, tap-to-add, and up/down buttons instead of
drag-only. The remaining gap is `RuleWorld`, which still renders the same
text-dense rule cards for a 6-year-old and a 9-year-old.

Work: an icon-first rendering of the same `RWPuzzle` data — picture chips for
conditions, big tap targets, audio feedback, and 2-option rather than 3-option
palettes. No new puzzle data should be required; the same `RWPuzzle` should
render at both tiers.

Open question for the parent: same world with an icon-only UI, or a separate
simpler world per challenge?

### 2. Review pass on modules 17–19 ⬜

They predate the Stage 0/1 expansion but teach pattern-matching and prompting
rather than syntax, so they have not gone stale the way 9–11 had. Worth one
read-through for callbacks to the new vocabulary (`rule`, `condition`, `branch`)
and for the `first-agentic-build` module, which is builder-tier only.

### 3. A trace/predict visualiser ⏸ deferred

Step-through execution (à la Python Tutor) would attack conditional-scope
misconceptions directly. Expensive: an instrumented interpreter plus a
nine-year-old-appropriate step UI. Worth revisiting once the Explorer work lands
and the puzzles have real usage.

### 4. Authoring tooling for the parent ⏸ deferred

Lessons and challenges can already be created through the parent API, but there
is no UI. A parent-facing editor for rule worlds is a natural follow-on once the
puzzle schema has settled.

### 5. Block editor ⏸ deferred on purpose

See decision 2.

### 6. Godot module ⏸ deferred on purpose

See decision 3.

---

## Open questions for the parent

1. Explorer puzzles: same world, icon-only UI — or a genuinely simpler world?
2. Does the AI track (modules 17–19) belong after the game, or would it be more
   motivating earlier, once variables are understood?
3. Is a third curriculum tier wanted for the sibling's next step, or does
   Explorer simply stay "same content, easier interface"?

---

## Verification

There is no test runner in this repository. Verification for a curriculum change
is a checklist — see [`docs/CONTENT-GUIDE.md`](./CONTENT-GUIDE.md) § Verification.
Minimum bar before committing:

1. `tsc --noEmit` and a production build for both `apps/api` and `apps/web`.
2. Every challenge starter must fail its own challenge.
3. Correct answers must pass; each distractor must fail on its own.
4. A database at the previous `CONTENT_REVISION` must upgrade correctly.
