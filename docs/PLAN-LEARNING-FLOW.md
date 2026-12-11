# PLAN — Learning Flow: Learn ↔ Play ↔ Make

**Status:** phases 0–7 implemented. PR A (merged) delivered the contract, the data
and Learn/Play → Make; PR B delivered the four sandboxes, puzzle routing, UI
continuity and the first content pass. The two remaining learning-flow gaps are
closed: sandbox work now persists in `files.state` (INV-25), and all 19 lesson
bodies name their linked mission(s) and primary Make, enforced by `check:content`.
Phase 8's automated verification is green; the human kid test — a child doing
Learn → Play → Make without coaching — is still to come.
**Target release:** 1.6.0.
**Goal:** every lesson is a complete learning loop — a concept (Learn), a practice
mission (Play), and a creation (Make) — with links that work in both directions and
no dead ends.

## Decisions (locked by the parent)

1. Build **all four** sandboxes: Turtle Studio, Step Sequencer, Rule Playground,
   Page Builder.
2. Primary Make: **starter** for code lessons, **template** for unplugged lessons;
   the other is "Another way".
3. Project provenance line is **visible** ("From lesson / challenge").
4. `mini-chatbot` / `ai-prompt-tester` stay retired; `prompt-lab` covers both AI
   lessons.

## 1. Target model

Each lesson becomes a three-step path:

```
LEARN (concept)  ──►  PLAY (mission)  ──►  MAKE (sandbox project)  ──►  back to Learn
      ▲                    │                       │
      └──── "from lesson" ─┴──── "from challenge" ┴── "what's next"
```

Rules:

- **1 primary** mission and **1 primary** make per lesson; extras are secondary,
  never competing CTAs.
- Every mission offers a **next step to Make** (direct starter project for code
  challenges; a related sandbox for puzzle challenges).
- Every project remembers where it came from and links back.
- No generic `/challenges` or `/studio` hand-offs that lose context.

## 2. Current gaps (verified at 1.5.2)

| Leg | Coverage |
|---|---|
| Learn → Play | 19/19 (challengeSlugs, v1.5.2) |
| Play → Learn | reverse back-link exists |
| Learn → Make | 6/19 via lesson starter; 10/19 via template; **9 lessons have neither**; the 6 Stage-2 lessons offer two different Make projects |
| Play → Make | only a generic "Open Studio" link; 8 code challenges have starterFiles; 26 puzzle challenges have no sandbox |

Unused templates: `blank-web-app`, `interactive-story`, `tap-pet`,
`sticker-scene`, `dress-up-doll`, `fireworks-lab`, `pixel-art`.

## 3. Coverage matrix

New sandboxes marked ★. Every existing template is referenced at least once; the
seven previously unused ones get primary or secondary slots here.

| # | Lesson | Primary mission | Primary Make | Secondary / options |
|---|---|---|---|---|
| 1 | rules-around-you | rule-cat-and-mouse | ★ Rule Playground | quiz-show |
| 2 | turtle-first-steps | turtle-reach-star | ★ Turtle Studio | — |
| 3 | turtle-repeat | turtle-draw-square | ★ Turtle Studio | — |
| 4 | order-matters | order-morning-routine | ★ Step Sequencer | interactive-story |
| 5 | html-is-boxes | boxes-basic | ★ Page Builder | sticker-scene, blank-web-app |
| 6 | truth-and-rules | rules-of-the-world | quiz-show | — |
| 7 | when-then | cat-and-the-door | weather-window | tap-pet |
| 8 | otherwise | otherwise | weather-window | quiz-show |
| 9 | and-or-not | both-at-once | ★ Rule Playground | — (badge-day is a second mission, not a template) |
| 10 | step-by-step | order-the-steps | ★ Step Sequencer | interactive-story |
| 11 | when-it-happens | when-it-happens | silly-sound-machine | tap-pet |
| 12 | again-and-again | again-and-again | beat-machine | fireworks-lab |
| 13 | remembering-things | remembering-things | pop-the-bubbles | dress-up-doll |
| 14 | how-apps-work | add-a-rain-button | lesson starter | weather-window, blank-web-app |
| 15 | game-loop-physics | count-your-bounces | lesson starter | canvas-arcade |
| 16 | logic-state-debugging | bug-hunt-1/2/3 | lesson starter | bug-hunt-fixer |
| 17 | how-ai-learns | teach-it-doubt | lesson starter | prompt-lab |
| 18 | prompt-engineering | rewrite-the-prompt | lesson starter | prompt-lab |
| 19 | first-agentic-build | power-ups-and-scoreboard | lesson starter | platformer-kit, pixel-art |

This table is the locked contract. It lives in code as
`apps/web/src/lib/flow.ts` (`LESSON_FLOW`, `CHALLENGE_MAKE`) and, for the seed, in
`apps/api/src/data/flow.ts` + `apps/api/src/data/lesson-make.json`. `check:flow`
fails CI if the two copies disagree, if any lesson or challenge is unclassified, or
if a referenced template id is neither a live gallery id nor a declared
Phase-4 sandbox.

## 4. New sandboxes (the main unlock)

Puzzle kinds are Play-only today. Four sandbox templates close that gap; each
reuses a proven interaction pattern but is an editable project:

1. **Turtle Studio** — command palette + canvas, same Forward/Turn/Repeat
   vocabulary as Play; project files hold the command list. *(S)*
2. **Rule Playground** — drag rooms/objects and conditions/actions, then run;
   mirrors Rule World and Builder. *(M)*
3. **Step Sequencer** — orderable steps with run/step highlighting; mirrors
   Sequence. *(S)*
4. **Page Builder** — drag header/main/footer/div + elements, live preview;
   mirrors HTML Boxes. *(M)*

Ship order: Turtle → Step → Rule → Page. If scope must shrink, ship Turtle + Rule
(the two most-used concepts) and label Step/Page lessons as "Play only"
temporarily.

All four shipped in PR B, so `PENDING_GALLERY_TEMPLATES` is empty and every lesson
opens its real primary Make. `check:flow` keeps the mechanism for the next sandbox:
a lesson may name an id that is not live yet only if it is listed there, and the
list must be pruned when it ships.

**Persistence (closed).** Each sandbox keeps its model in the project, not just
the iframe: it calls `KIDLAB.saveState(...)`, `StudioEditor` throttles that into
`files.state`, and the normal autosave / Time Machine stores it. On load the saved
state is injected as `KIDLAB.initialState` and the sandbox restores itself. State
is optional, capped at 64 KiB, and source-checked (INV-25). The shape per sandbox
is documented in `CONTENT-GUIDE.md` §3 ("Sandbox state model").

## 5. Play → Make routing

`makeTemplateId` is nullable on challenges, with kind defaults in code so every
challenge has a next step:

| Challenge kind | Make action |
|---|---|
| code | "Keep building" → new project from `starterFiles` |
| turtle | "Make your own turtle" → Turtle Studio |
| builder / ruleworld / choice | "Build your own rules" → Rule Playground |
| sequence | "Make your own sequence" → Step Sequencer |
| htmllab | "Build your own page" → Page Builder |

After a pass, show the next-step card inline; never auto-create a project without a
click.

## 6. Data & API changes (additive)

- `lessons.make_template_id` (nullable; a gallery id, or the sentinel `starter`
  for a code lesson whose own starter files are the Make).
- `lessons.alternative_template_ids` (JSON array, default `[]`) — the "Another
  way" links.
- `challenges.make_template_id` (nullable; kind defaults in code, not data).
- `projects.source_kind` (`lesson|challenge|template`) + `source_slug` (nullable)
  on create; exposed in API.
- `check:flow` CI gate:
  - every lesson has ≥1 mission and exactly 1 primary Make;
  - every challenge resolves to a Make route or is explicitly `playOnly`;
  - every template is referenced by ≥1 lesson;
  - no duplicate primary within a lesson; all slugs exist.
- Seed revision bump + in-place upgrade; existing projects get
  `source_kind='template'`, `source_slug=<template>` backfilled.

## 7. UI continuity

- **LessonDetail:** a three-step strip (Learn → Play → Make) with one primary CTA
  each; mission list and "another way to make it" secondary.
- **ChallengeDetail:** on pass, inline "Keep building / Make your own" card; always
  show "From lesson".
- **Studio gallery:** "Recommended for <lesson>" row when opened from a lesson;
  provenance banner on project pages; back-link to lesson/challenge.
- **Studio editor:** "What's next" suggestion after pass/save (next mission or next
  template).
- **Home:** "Continue your path" card showing the current lesson's next step.
- **Play/Learn lists:** small "has a Make project" / "has a mission" indicators; no
  tier gating.

## 8. Phases

| Phase | Work | Est. |
|---|---|---|
| 0 | Plan in repo (`docs/PLAN-LEARNING-FLOW.md`), freeze mapping constants, add `check:flow` skeleton | 0.5d |
| 1 | Data: lesson/challenge make fields, project provenance, migration + backfill | 1d |
| 2 | Standardise Learn → Make (one primary; starter beats template for code lessons; fill the 9 missing) | 1d |
| 3 | Play → Make for code challenges (starter project + provenance) | 1d |
| 4a | Turtle Studio + Step Sequencer sandboxes | 2d |
| 4b | Rule Playground + Page Builder sandboxes | 2–3d |
| 5 | Play → Make for puzzle kinds (routing table + inline CTA) | 1d |
| 6 | UI continuity (3-step strip, provenance, next-step, home path) | 1.5d |
| 7 | Content pass: lesson text names its mission and make; remove duplicate CTAs; kid-readable copy | 1d |
| 8 | Full verification + kid test (Learn → Play → Make without coaching) | 0.5d |

Total ≈ 10–12 focused days. Phase 4 is the only high-risk block; it can ship
incrementally.

## 9. Delivery shape

- One long-running worker, sequential phases (files overlap: `templates.ts`,
  `LessonDetail`, `ChallengeDetail`, `StudioEditor`).
- **Two PRs:** PR A = data + routing + Learn→Make standardisation + Play→Make code
  (phases 0–3); PR B = four sandboxes + puzzle routing + UI continuity + content
  (phases 4–7). Phase 8 verifies both.
- After each PR: typecheck/build both apps, `check:templates`, `check:flow`,
  `check:content`, audit 0; admin merge (pre-approved) only after green.
- Final: tag/release 1.6.0, deploy homeserver (`KIDLAB_IMAGE=kidlab:1.6.0`),
  verify live.

## 10. Quality gates (CI-enforced)

1. Every lesson: ≥1 mission, exactly 1 primary make, all slugs valid.
2. Every challenge: a make route (no orphan).
3. Every live template: referenced by ≥1 lesson (or marked `extra` with a reason).
4. No `/challenges` or `/studio` generic hand-off in lesson/challenge CTAs.
5. Every `createProject` call passes provenance.

## 11. Risks

- **Sandbox scope creep:** four new templates is the bulk of the work; keep each to
  one screen and one extension seam (≤160 JS lines).
- **Over-linking:** too many CTAs confuses kids; enforce one primary per step in
  `check:flow`.
- **Content drift:** lesson prose must name the actual mission and make; add to the
  content guide and review checklist.
- **Migration:** provenance backfill must be idempotent and keep existing projects
  playable.
- **Template quality:** reuse the Play vocabulary (Turtle/Rule/Step/Page) so the
  Make feels like the natural next step, not a new product.

## 12. Acceptance

A 9-year-old on a tablet can: open any lesson → do its mission → open the matching
Make with one tap → change something → come back and see both marked done; and an
Explorer can do the same without typing. Every one of the 19 lessons has that path.
