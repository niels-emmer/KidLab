# KidLab — Project Plan

**Last updated:** 10 December 2026
**Legend:** ✅ done · 🟡 partly done · ⬜ not started · ⏸ deferred on purpose

---

## Where we are

The curriculum now starts where the learner actually is.

A parent reported that the seeded six modules opened with real HTML and CSS —
"the quotes, divs, ids" — while the child was still consolidating
`if door=open then cat=outside` in natural language.

In response the curriculum was rebuilt in two stages:

- **Stage 1 (modules 1–8): logic before syntax.** Propositions, if/then, if/else,
  AND/OR/NOT, sequencing, events, loops, variables. No markup, no editor.
- **Stage 2 (modules 9–14): the original projects**, re-slotted behind Stage 1,
  with modules 9–11 rewritten to bridge from logic into code.

Nothing was deleted. The original soundboard, game, bug hunts and AI modules all
survive, in a position that makes sense.

---

## Curriculum status

| Ord | Module (slug) | Title | Challenges | State |
|---|---|---|---|---|
| 1 | `truth-and-rules` | Rules of the World | `rules-of-the-world` (choice) | ✅ |
| 2 | `when-then` | When This, Then That | `cat-and-the-door` (rule world) | ✅ |
| 3 | `otherwise` | Otherwise | `otherwise` (rule world) | ✅ |
| 4 | `and-or-not` | And · Or · Not | `both-at-once`, `badge-day` (rule world) | ✅ |
| 5 | `step-by-step` | Step by Step | `order-the-steps` (choice) | ✅ |
| 6 | `when-it-happens` | When It Happens | `when-it-happens` (rule world) | ✅ |
| 7 | `again-and-again` | Again and Again | `again-and-again` (rule world) | ✅ |
| 8 | `remembering-things` | Remembering Things | `remembering-things` (rule world) | ✅ |
| 9 | `how-apps-work` | Your First Screen | `add-a-rain-button` | ✅ rewritten |
| 10 | `game-loop-physics` | Your First Game | `count-your-bounces` | ✅ rewritten |
| 11 | `logic-state-debugging` | Debugging: Three Kinds of Wrong | 3 bug hunts | ✅ rewritten |
| 12 | `how-ai-learns` | How AI Models Learn & Predict | `teach-it-doubt` | 🟡 unchanged, still reads fine |
| 13 | `prompt-engineering` | Prompt Engineering & Guardrails | `rewrite-the-prompt` | 🟡 unchanged, still reads fine |
| 14 | `first-agentic-build` | Your First Agentic Build | `power-ups-and-scoreboard` (builder only) | 🟡 unchanged |

Totals: **14 lessons, 18 challenges** (7 rule worlds, 3 choice, 8 code).
Modules 1–8 are unplugged: no editor, no starter project.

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

### 1. Explorer variants for puzzles — highest value ⬜

`tier` already exists on every lesson and challenge, and the app already has an
Explorer profile (the younger sibling). But `RuleWorld` ignores it: a 6-year-old
gets the same text-dense rule cards as the 9-year-old.

Work: an icon-first rendering of the same puzzle data — picture chips for
conditions, big tap targets, audio feedback, and 2-option rather than 3-option
palettes. No new puzzle data should be required; the same `RWPuzzle` should
render at both tiers.

Open question for the parent: same world with an icon-only UI, or a separate
simpler world per challenge?

### 2. Review pass on modules 12–14 ⬜

They predate the progression but teach pattern-matching and prompting rather than
syntax, so they have not gone stale the way 9–11 had. Worth one read-through for
callbacks to the new vocabulary (`rule`, `condition`, `branch`) and for the
`first-agentic-build` module, which is builder-tier only.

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
2. Does the AI track (modules 12–14) belong after the game, or would it be more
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
