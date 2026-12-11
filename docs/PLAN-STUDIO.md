# Studio Template Expansion — Execution Plan (KidLab 1.5.0)

**Status:** approved for execution
**Target release:** `1.5.0`
**Retarget note:** Originally drafted as 1.4.0; retargeted to 1.5.0 because the zero-env installer release took 1.4.0.
**Deliverable:** one branch, one PR, one tagged release containing 13 new Studio templates, 5 platform fixes, and the retirement of 2 duplicate templates.
**Companion research:** `docs/RESEARCH-STUDIO-TEMPLATES.md` (the findings this plan fixes).

---

## 0. How to use this plan

This document is written to be executed **by an agent, unattended, in one session**, on the `becoming-neo` project. Read it top to bottom before writing code. Then work the phases **in order** — the order is a dependency graph, not a preference.

Non-negotiable operating rules for the run:

1. **One branch. One PR. No exceptions.** Branch `feat/studio-templates` off the current `main`. Never push to `main`. Never force-push. Never rewrite shared history.
2. **One conventional commit per template, per phase group otherwise.** Phase boundaries are commit boundaries unless a phase says otherwise.
3. **Stop at the checkpoint after Phase 6.** Do not run Phase 7 until a human confirms. Details in §7.
4. **Never invent a decision this plan does not cover.** If a phase needs a decision that is not written down, stop and report with `ao report --needs-input`.
5. **Every phase must leave the tree green**: `typecheck` both apps, `build` both apps, `check:templates`, `audit` both apps. A phase that ends red is not finished.
6. **Do not touch** `docs/` content prose that this plan does not name, the curriculum `contentMd`, `CONTENT_REVISION`, any DB schema, any dependency, or the sandbox's `sandbox` attribute.

---

## 1. Goal and definition of done

**Goal.** Every Studio template exists because it teaches something a lesson taught, and every lesson in Stage 2 has a make-side project a child can open next. A six-year-old can open any Explorer template and change it without typing, without destroying their work, and without hitting a dead control. A nine-year-old can open any Builder template and find the one obvious seam to extend it.

**Done when all of these are true:**

| # | Criterion | Proof |
| --- | --- | --- |
| D1 | 13 templates in the gallery, 2 retired, every id labelled | `check:templates` + a screenshot of `/studio` |
| D2 | Explorer mode never shows a control that overwrites a project it does not belong to | manual: open `interactive-story` as an Explorer |
| D3 | No Explorer template requires a keyboard or typing to use | manual, 5 templates, tablet-width window |
| D4 | Sound is off by default, toggles on from the header, survives reload | manual + `localStorage` inspect |
| D5 | A child can export a PNG from Pixel Art Studio | manual |
| D6 | 10 lessons link to an honest make-side template | manual, `/learn/:slug` |
| D7 | Both apps typecheck, build, and audit clean; CI green | CI |
| D8 | `CHANGELOG.md` has a 1.5.0 entry; three `package.json` read 1.5.0 | `grep` |
| D9 | The PR body passes its own checklist | PR |

---

## 2. Ground rules

### 2.1 The anti-pattern rule (governs every judgement call)

> **Anything that is illogical for the student, or does not help the learning process, is an anti-pattern.**

Concretely, this is what the rule rejects, and each of these is a **blocking** review point in this plan:

- A control that appears to do one thing and silently does another (the current Explorer knob panel overwriting an unrelated project).
- Hidden state a child must read code to find, when the thing it controls is visible on screen.
- A "model" whose output is not actually computed from its inputs (a fake confidence bar teaches the wrong lesson).
- A starter so large the child can only play it, not edit it.
- A hint, badge, or link that claims an alignment the content does not have.
- Decoration that carries information the text does not (colour-only state).

When a template and this rule conflict, **the template loses**. Cut the feature and note it in the PR's "Known risks".

### 2.2 Invariants that constrain the work

| Invariant | What it means here |
| --- | --- |
| **INV-3** — sandbox is `sandbox="allow-scripts"` only | Never add `allow-same-origin`, `allow-forms`, `allow-modals`, `allow-popups`, `allow-top-navigation`. Adding `allow="autoplay"` is permitted (Phase 3) and **must** be recorded in `docs/INVARIANTS.md` so it reads as deliberate. The CSP string does not change. |
| **INV-7** — zero telemetry, zero external assets | No CDN font, no external image, no outbound call, no analytics. Every template is self-contained. |
| **INV-12** — never gate a feature by tier | No tier filtering in the gallery. Ordering and labelling only. |
| **CONTENT-GUIDE §3** — starter HTML is a fragment | No `<!doctype>`, `<html>`, `<head>`, `<body>`, `<script>` in a template's `html`. |

### 2.3 What the sandbox can and cannot do (design envelope)

Works: DOM, CSS, canvas 2D, `requestAnimationFrame`, emoji, CSS art, `img` from `data:`/`blob:`, `canvas.toDataURL()`, WebAudio synthesis after a gesture, pointer and touch events.

Blocked: `<audio>`/`<video>` (no `media-src`), web fonts, `fetch`/XHR/WebSocket, `localStorage`/`sessionStorage`/IndexedDB (opaque origin throws), `alert`/`confirm`/`prompt` (no `allow-modals`), downloads from inside the frame (no `allow-downloads` — hence Phase 5), fullscreen, clipboard, Web Workers.

**Every template is built from canvas, DOM, CSS, emoji and synthesised audio, with all state living in the JS source.**

---

## 3. Facts this plan depends on

| Fact | Value | Consequence |
| --- | --- | --- |
| Templates are static strings | `apps/web/src/lib/templates.ts` | No DB, no migration, no route. Lowest-risk surface in the app. |
| Gallery list is duplicated | `apps/api/src/routes/config.ts` `TEMPLATES[]` | Must be kept in sync; Phase 1 enforces it mechanically. |
| `config.templates` is unread by web | Studio imports the local array | The mirror is for API consumers; drift is invisible without a check. |
| Label map is separate | `PROJECT_KINDS` in `templates.ts` | A missing entry renders "Starter project" to a child. Phase 1 enforces coverage. |
| Tier badge is a ternary | `template.tier === "explorer" ? "Explorer" : "Builder"` | `both` currently renders as "Builder". Fixed in Phase 4. |
| Explorer mode is the default for Explorer tier | `StudioEditor.tsx` | The knob panel bug affects every Explorer session. Fixed in Phase 2. |
| Version throttle | `VERSION_THROTTLE_MS = 60_000` server-side | Safe to auto-snapshot before a knob regeneration; repeated taps collapse to one version. |
| CI runs typecheck, build, audit only | `.github/workflows/ci.yml` | `build` proves types, not behaviour. Phase 1 adds the behavioural gate. |
| No test runner exists | `docs/CONTENT-GUIDE.md` §7 | Verification is scripted checks + a manual smoke matrix. |
| `CONTENT_REVISION = 5` | `apps/api/src/db/seed.ts` | **Do not touch.** This plan changes no curriculum content, so no revision bump. |
| Release flow | `docs/DEPLOY.md` §Release flow | Branch protection requires a PR + green CI. Tag from a merged `main`. |

---

## 4. Phase order and dependency graph

```
P0  plan committed in-tree
 └─ P1  CI template gate ────────────────┐ (every later phase is checked)
     └─ P2  knob schema + destructive fix │ (defines the interface templates implement)
         └─ P3  audio foundation ─────────┤ (Sound Machine + Tap Pet need it)
             └─ P4  gallery & registry ───┤ (gallery must tell the truth before it grows)
                 └─ P5  export bridge ────┤ (Pixel Art needs it)
                     └─ P6  Bundle A (5) ─┴─ ★ CHECKPOINT ★
                         └─ P7  Bundle C (4)
                             └─ P8  Bundle B (4)
                                 └─ P9  curriculum links
                                     └─ P10 docs + changelog + version
                                         └─ P11 PR + release hand-off
```

| Phase | Work | Est. days | Commit(s) |
| --- | --- | --- | --- |
| 0 | Plan in tree | 0.1 | 1 |
| 1 | CI template gate | 0.5 | 1 |
| 2 | Knob schema + destructive-panel fix | 1.5 | 2 |
| 3 | Audio foundation | 1.0 | 2 |
| 4 | Gallery & registry | 0.5 | 1 |
| 5 | Export bridge | 1.0 | 1 |
| 6 | **Bundle A** — 5 Explorer templates | 3.5 | 5 |
| 7 | **Bundle C** — 4 alignment templates | 3.5 | 4 |
| 8 | **Bundle B** — 4 Builder templates | 4.5 | 4 |
| 9 | Curriculum links | 0.5 | 1 |
| 10 | Docs + changelog + version | 1.0 | 1 |
| 11 | PR + hand-off | 0.2 | — |
| | **Total** | **≈18 days** | **23 commits** |

---

## 5. Template registry

Thirteen templates. Every one states: id, title, emoji, tier, kid-facing pitch (≤ 8 words, per UI-SPEC §7), concepts, alignment, knobs, and the acceptance observation.

### 5.1 Bundle A — Explorer Confidence (Phase 6)

Every one of these must be fully usable with **one finger and zero typing**.

#### A1 · `silly-sound-machine` · "Silly Sound Machine" · 🎹 · explorer

- **Pitch:** "Six big pads. Tap one, hear a noise."
- **Concepts:** event → sound, sound is data (frequency), arrays, one loop builds the pads.
- **Alignment:** `when-it-happens` (the lesson names this project in §4), `rules-around-you`.
- **Knobs:** sound set (`boing|bloop|chime|zap`, choice, default `boing`); pad count (`4|6|9`, choice, default `6`); theme (`candy|space|forest`, choice); echo (`toggle`, default off).
- **Tech:** 6 pads as `<button>`; `AudioContext` + `OscillatorNode` + gain envelope per hit (no samples — `<audio>` is CSP-blocked); one `for` loop builds pads from a data array.
- **Size:** ~70 lines JS.
- **Reduced motion:** not required (no motion beyond a scale pulse), but the pulse must respect it if added.
- **Acceptance:** tap a pad and hear a tone within 100 ms of the first tap; tap 4 pads rapidly and hear 4 overlapping tones; with sound off, pads still flash.

#### A2 · `tap-pet` · "Tap Pet" · 🐱 · explorer

- **Pitch:** "Tap your pet. It is happy to see you."
- **Concepts:** event, counter (mood), state that decays over time, conditions on state.
- **Alignment:** `when-it-happens`, `remembering-things`.
- **Knobs:** pet (`🐱🐶🦄🐢🦖`, choice); reactions (`hearts|stars|bubbles|confetti`, choice); squeak (`toggle`, default on); gets sleepy (`toggle`, default on).
- **Tech:** `pointerdown` on the pet; `mood` counter; `lastTap` timestamp; `setInterval` decay; CSS keyframes per reaction; floating emoji elements removed on `animationend`.
- **Size:** ~55 lines JS.
- **Reduced motion:** required — no floating particles, no squash; a static face swap instead.
- **Acceptance:** tap → visible reaction + counter increments; wait 10 s → droops; tap again → recovers.

#### A3 · `dress-up-doll` · "Dress-Up Doll" · 🎀 · explorer

- **Pitch:** "Change the hair, the top, the shoes."
- **Concepts:** arrays of options, an index per layer, wrap-around with `%`, "Surprise me" = random index.
- **Alignment:** `remembering-things`.
- **Knobs:** base (`kid|cat|robot`, choice); wardrobe (`space|animals|fantasy|food`, choice); layers shown (hair/top/bottom/shoes/face, toggles); surprise button (`toggle`, default on).
- **Tech:** five layer arrays of emoji; five index variables; `next = (index + 1) % list.length`; layered absolutely-positioned rows.
- **Size:** ~60 lines JS.
- **Reduced motion:** required — replace the bounce with an instant swap.
- **Acceptance:** eleven taps produce a visibly different character; "Surprise me" changes every layer at once.

#### A4 · `pop-the-bubbles` · "Pop the Bubbles" · 🫧 · explorer

- **Pitch:** "Pop the bubbles before they float away."
- **Concepts:** the loop (spawn + move), a timer, a score variable, hit-testing by distance, difficulty rising.
- **Alignment:** `again-and-again`, `remembering-things`, `game-loop-physics`.
- **Knobs:** spawn speed (`1–10`, slider, default 4); bubble size (`24–64`, slider, default 40); colours (`sea|candy|mono`, choice); speeds up (`toggle`, default on); sound (`toggle`, default on).
- **Tech:** `bubbles[]`; `setInterval` spawner; `requestAnimationFrame` mover; `pointerdown` hit test by radius (forgiving for small fingers); escaped counter.
- **Size:** ~85 lines JS.
- **Reduced motion:** required — bubbles fade in place rather than drift; still poppable.
- **Acceptance:** pop 5 bubbles → score 5; miss 3 → escaped 3; nothing ever "loses".

#### A5 · `sticker-scene` · "Sticker Scene" · ⭐ · explorer

- **Pitch:** "Pick a sticker. Tap the sky. Make a picture."
- **Concepts:** arrays of objects, re-render by loop, layers, remove-one-from-array.
- **Alignment:** `when-it-happens` (a tap is an event), `boxes-card` (composition and layering).
- **Knobs:** scene (`sky|beach|room|space`, choice); tray (`space|sea|sweets|bugs`, choice); sticker size (`24–72`, slider, default 48); allow repeats (`toggle`, default on).
- **Tech:** `stickers[]` of `{emoji,x,y,rot,size}`; full re-render into an absolutely-positioned layer on change; eraser mode; clear.
- **Size:** ~65 lines JS.
- **Reduced motion:** not required (no autonomous motion).
- **Acceptance:** stamp 10 stickers; erase one; clear empties it; nothing else changes.

### 5.2 Bundle C — Curriculum Alignment (Phase 7)

#### C1 · `weather-window` · "Weather Window" · 🌦️ · both

- **Pitch:** "Pick the weather. Watch the cat react."
- **Concepts:** if / else if / else, branching on a value, DOM classes per state, functions with a parameter.
- **Alignment:** `how-apps-work` (this *is* the lesson's starter, promoted), `add-a-rain-button` (exact).
- **Knobs:** animal (`cat|dog|frog`, choice); palette (`day|dusk|snow`, choice); fifth state (`wind|rainbow|none`, choice, default `none`); captions (`toggle`, default on).
- **Tech:** `setWeather(name)`; a branch per state; CSS class on `<body>`; `textContent` caption.
- **Size:** ~90 lines JS.
- **Reduced motion:** required — droplets/clouds become static overlays.
- **Acceptance:** each of the 4 weather buttons changes sky, character prop, and caption together.

#### C2 · `bug-hunt-fixer` · "Bug Hunt Fixer" · 🐞 · builder

- **Pitch:** "Three broken apps. Find the bug."
- **Concepts:** the three bug shapes — assignment vs comparison, unreachable branch, typo'd id — plus reading a console error.
- **Alignment:** `logic-state-debugging`, `bug-hunt-1-fair-judge`, `bug-hunt-2-greedy-branch`, `bug-hunt-3-missing-element`.
- **Knobs:** hint visible (`toggle`, default on); highlight the line (`toggle`, default **off** — the child must find it).
- **Tech:** three self-contained mini-apps in one file, selected by **three big buttons in the app** ("Fair Judge / Greedy Branch / Missing Element"). **No hidden `const WHICH`** — that would be a hidden-state anti-pattern.
- **Size:** ~180 lines JS total (three small apps).
- **Reduced motion:** not required.
- **Acceptance:** each tab shows a working app with exactly one injected bug; fixing it produces correct behaviour without touching the other two.

#### C3 · `prompt-lab` · "Prompt Lab" · 🧠 · builder

- **Pitch:** "Train a tiny model. Watch it get it wrong."
- **Concepts:** training examples are the whole world; edge cases break a model; confidence is not correctness; a threshold for "I'm not sure".
- **Alignment:** `how-ai-learns`, `teach-it-doubt`, `prompt-engineering`, `rewrite-the-prompt`.
- **Knobs:** training set (`starter|fruit|animals`, choice); features (`colour|shape|size|sound`, multi-toggle); threshold (`0.4–0.9`, slider, default 0.7); show confidence (`toggle`, default on).
- **Tech:** a **real** nearest-feature classifier over `training[]`; `confidence = matches / training.length`; a below-threshold branch that answers "I'm not sure". A hard-coded confidence number is forbidden — it would teach the opposite of the lesson.
- **Size:** ~140 lines JS.
- **Reduced motion:** not required.
- **Acceptance:** adding one training example changes the confidence number; an unseen input reads below threshold; the "I'm not sure" branch fires.

#### C4 · `quiz-show` · "Quiz Show" · ❓ · both

- **Pitch:** "Ask a question. Pick the right answer."
- **Concepts:** arrays of objects, checking an answer, feedback branches, writing questions as data.
- **Alignment:** `truth-and-rules`, `rules-of-the-world`, `boxes-list`.
- **Knobs:** question set (`true-false|animals|maths|about-me`, choice); timer (`toggle`, default off); sound (`toggle`, default on).
- **Tech:** `questions[]` of `{ask, options, correct, why}`; one `render()`; wrong answers show `why` in one sentence. All feedback in-page — `alert` is blocked.
- **Size:** ~70 lines JS.
- **Reduced motion:** required — no slide-in; instant swap.
- **Acceptance:** a right answer scores and advances; a wrong answer explains itself and stays until retried; adding a question to the array works with no other edit.

### 5.3 Bundle B — Sandbox Variety (Phase 8)

#### B1 · `fireworks-lab` · "Fireworks Lab" · 🎆 · builder

- **Pitch:** "Tap the sky. Blow it up."
- **Concepts:** arrays of objects, per-frame update, iterating **backwards** to remove, gravity on particles, lifespan.
- **Alignment:** `again-and-again`, `game-loop-physics`.
- **Knobs:** burst (`ring|willow|crackle`, choice); gravity (`0–10`, slider, default 3); sparks (`30–120`, slider, default 60); trails (`toggle`, default on); auto-launch (`toggle`, default off).
- **Tech:** `particles[]` with `{x,y,vx,vy,life,hue}`; update loop iterating from `length-1` down; hard cap at 1,500 particles with a comment saying why.
- **Size:** ~90 lines JS.
- **Reduced motion:** required — a single static burst image per tap, no animation.
- **Acceptance:** tap → burst within one frame; 20 rapid taps do not exceed the cap or drop frames below ~30 fps.

#### B2 · `beat-machine` · "Beat Machine" · 🥁 · builder

- **Pitch:** "Tap squares. Press play. Make a beat."
- **Concepts:** nested loops, a grid as data, a clock, scheduling with a lookahead window, arrays of arrays.
- **Alignment:** `again-and-again`, `when-it-happens`, `count-your-bounces`.
- **Knobs:** kit (`drums|bells|bloops`, choice); grid (`4x8|4x16|5x8`, choice); tempo (`60–160`, slider, default 100); swing (`toggle`, default off).
- **Tech:** `grid[row][col]` booleans; a 25 ms `setInterval` with a lookahead scheduler (not one `setTimeout` per note — that drifts); one oscillator + envelope per active row per column; a playhead indicator.
- **Size:** ~120 lines JS.
- **Reduced motion:** required — playhead becomes a colour change, not a moving light.
- **Acceptance:** four active cells produce a repeating four-hit bar; tempo change is audible within one bar; stop/start is clean with no stuck notes.

#### B3 · `pixel-art` · "Pixel Art Studio" · 🎨 · builder

- **Pitch:** "Paint a tiny grid. Make a sprite."
- **Concepts:** 2D arrays, nested loops, a render-from-data loop, flood fill, export.
- **Alignment:** `again-and-again`, `html-is-boxes`, `turtle-draw-square`.
- **Knobs:** grid (`8|16|32`, choice, default 16); palette (`bright|pastel|gameboy`, choice); mirror (`toggle`, default off); animate preview (`toggle`, default on).
- **Tech:** `pixels[y][x]` colour strings; canvas render loop; flood fill; `KIDLAB.exportPng(canvas, 'my-sprite')` (Phase 5); a 4× preview pane.
- **Size:** ~150 lines JS.
- **Reduced motion:** not required (user-driven).
- **Acceptance:** drag paints multiple cells; fill fills a region; export downloads `my-sprite.png`; the preview updates live.

#### B4 · `platformer-kit` · "Platformer Kit" · 🏃 · builder

- **Pitch:** "Run, jump, grab the coins, reach the flag."
- **Concepts:** gravity, velocity, AABB collision, "was I on the ground last frame", a level as text, respawn.
- **Alignment:** `game-loop-physics`, `power-ups-and-scoreboard` (the challenge and the follow-on).
- **Knobs:** level (`1|2|3`, choice — three built-in maps); character (`🐸🚀🐱`, choice); gravity (`1–10`, slider, default 5); coins (`toggle`, default on).
- **Tech:** `LEVELS` as an **array of strings** (`"####.....#"`, `"#S...o..#"`, `"#...^^..#"`) — the single documented extension seam, called out in a comment at the top of the JS. Gravity, horizontal velocity, ground check, coin removal, flag → next level, pit → respawn, score.
- **Size:** **≤ 150 lines JS.** Power-ups, enemies and level editing are deliberately *not* in the starter — they are what the child adds.
- **Reduced motion:** not required (user-driven), but no screen shake.
- **Acceptance:** reach the flag on level 1 in under 30 s; fall in a pit and respawn at start; changing one character in a `LEVELS` string changes the level.

### 5.4 Retirements (Phase 4)

| id | Reason | Handling |
| --- | --- | --- |
| `ai-prompt-tester` | Superseded by `prompt-lab`, which shows what the lesson actually teaches | Remove from `TEMPLATES`; **keep** the `PROJECT_KINDS` entry so existing projects still read "Prompt tester" |
| `mini-chatbot` | Same regex engine in a chat skin; no distinct concept | Remove from `TEMPLATES`; keep the `PROJECT_KINDS` entry "Chatbot" |

Existing projects are unaffected: `projects.files` is stored, and `templateLabel()` falls back to `PROJECT_KINDS`.

---

## 6. Phases

### Phase 0 — Plan lands in the tree

**Goal:** the running worker reads its instructions from the repository, not from a prompt that can drift.

**Files:** `docs/PLAN-STUDIO.md` (new — this document, verbatim), `docs/RESEARCH-STUDIO-TEMPLATES.md` (new — the companion research report, verbatim, so the PR body's reference is real rather than dangling).

**Work:** copy both documents into the repo. Add a one-line pointer from `docs/PLAN.md` ("Studio template expansion is planned and specified in `docs/PLAN-STUDIO.md`").

**Verification:** `npm --prefix apps/api run typecheck` and `npm --prefix apps/web run typecheck` clean (no code touched).

**Commit:** `docs: add the Studio template expansion plan`

**Exit gate:** both files exist under `docs/`, and `docs/PLAN.md` links to the plan.

---

### Phase 1 — CI template gate

**Goal:** make template regressions impossible to merge. Today `npm run build` proves a template *typechecks*, not that it *works*.

**Files:**
- `apps/web/scripts/check-templates.ts` (new)
- `apps/web/package.json` — add `"check:templates": "node --experimental-strip-types scripts/check-templates.ts"`
- `.github/workflows/ci.yml` — add a step after "Typecheck web"

**Why `--experimental-strip-types`:** Node 22 can execute the TS directly. `templates.ts` uses only types and interfaces (no enums, no namespaces, no parameter properties), and its one path-aliased import is `import type`, which is erased before resolution. **No new dependency, no lockfile churn.**

**Work — the script asserts, for every entry in `TEMPLATES`:**

1. `id` is unique, kebab-case, non-empty.
2. `html` contains no `<!doctype`, `<html`, `<head`, `<body`, `<script` (case-insensitive) — it must be a fragment (`buildSrcdoc` wraps it).
3. `js` is syntactically valid: `new Function(js)` does not throw. Report the template id and the error.
4. `css` contains no `@import` and no `url(http`.
5. No banned token in html/css/js: `alert(`, `confirm(`, `prompt(`, `localStorage`, `sessionStorage`, `indexedDB`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `import(`.
6. `tier` is one of `explorer | builder | both`; `title`, `description`, `emoji` non-empty.
7. Every id has a `PROJECT_KINDS` entry.
8. Every id in `apps/api/src/routes/config.ts`'s `TEMPLATES[]` matches the web ids exactly (parse that file's text for `id: '<value>'` occurrences; comment in both files that the check exists).
9. Every `description` is ≤ 90 characters (the gallery card is small; long copy truncates).

Print a per-template OK/FAIL table, exit `1` on any failure.

**Fallback if `--experimental-strip-types` fights Node 22:** add `tsx` (`^4.19.2`, the version already pinned in `apps/api`) as a `devDependency` of `apps/web` and run the script with `tsx`. Record the reason in the commit body. Do **not** reach for a test framework.

**Verification:** `npm --prefix apps/web run check:templates` passes on the current 5 templates; then temporarily add `<!doctype html>` to one template's `html` and confirm the script fails with that template's id, then revert.

**Commit:** `test(web): gate Studio templates in CI`

**Exit gate:** CI green, and the negative test above demonstrated.

---

### Phase 2 — Knob schema and the destructive-panel fix

**Goal:** remove the worst bug in Studio. Today every Explorer-tier project opens in Explorer mode and gets `ExplorerBuilder`, which is one hard-coded platformer panel that regenerates a platformer over whatever project was opened — so a child's story is destroyed by tapping "Background colour".

**Files:**
- `apps/web/src/lib/templates.ts` — add `KnobSpec`, `TemplateKnobs`, per-template `knobs`, and move `explorerTemplate()`'s generator behind `canvas-arcade`.
- `apps/web/src/components/ExplorerBuilder.tsx` — rewrite internals; rename the exported component to `TemplateBuilder` (same file, or rename the file to `TemplateBuilder.tsx` and update the one import).
- `apps/web/src/pages/StudioEditor.tsx` — pass `templateId`, wire the pre-replace snapshot.
- `apps/web/src/lib/api.ts` — no change.

**Types:**

```ts
export type KnobSpec =
  | { kind: "choice"; id: string; label: string; hint: string;
      options: { value: string; label: string; swatch?: string }[]; default: string }
  | { kind: "slider"; id: string; label: string; hint: string;
      min: number; max: number; step: number; default: number }
  | { kind: "toggle"; id: string; label: string; hint: string; default: boolean };

export interface TemplateKnobs {
  specs: KnobSpec[];
  generate(values: Record<string, string | number | boolean>): ProjectFiles;
}
```

**Behaviour — three rules, each answering an anti-pattern:**

1. **No schema, no panel.** If the opened project's `template` has no `knobs`, Explorer mode shows a plain, friendly panel: *"This project doesn't have any settings. Open Builder to change the code."* It must **never** show another template's controls. `lesson:*` projects always land here.
2. **Never destroy silently.** Before the **first** regeneration in a session, call `api.createVersion(project.id, "Before make-it-your-own")`. The panel says so in one line under the controls. This uses the existing Time Machine — no new storage, no new table. The server's 60 s version throttle means repeated taps collapse into one snapshot, which is the desired behaviour.
3. **Explorer keeps instant feedback.** A knob change regenerates immediately (that *is* the feature); the snapshot is what makes it safe. Do not add a confirm dialog — a modal for a colour swatch fails the anti-pattern rule.

**Also in this phase:** `canvas-arcade` becomes the only template using `explorerTemplate()`; `defaultExplorerOptions` / `EXPLORER_BACKGROUNDS` / `EXPLORER_CHARACTERS` move behind it and are no longer exported globally.

**Verification:**
- Open `interactive-story` as an Explorer → the "no settings" panel, story intact.
- Open `canvas-arcade` as an Explorer → knobs present, one tap changes the game, a version appears in Time Machine labelled "Before make-it-your-own".
- Edit `canvas-arcade`'s code in Builder, return to Explorer, tap a knob → the previous version is restorable.
- `check:templates` extended: every template with `knobs` has at least one spec and every `default` is a valid value for its spec.

**Commits:**
1. `refactor(web): give each template its own knob schema`
2. `fix(web): stop the explorer panel overwriting unrelated projects`

**Exit gate:** both typechecks and builds clean; the four manual checks above pass.

---

### Phase 3 — Audio foundation

**Goal:** make sound legitimate. `docs/UI-SPEC.md` §4.6 mandates a muted default with a `kidlab.sound` preference; the code has neither, and two of the thirteen templates are audio-first.

**Files:**
- `apps/web/src/lib/storage.ts` — `getSoundEnabled()` / `setSoundEnabled()`, key `kidlab.sound`, default `false`.
- `apps/web/src/components/AppShell.tsx` — a header sound toggle in the action cluster (48 px Explorer / 44 px Builder, `aria-pressed`, icon + label, persists on change).
- `apps/web/src/components/SandboxPreview.tsx` — add `allow="autoplay"`; inject a `SOUND_BRIDGE` prelude before user JS (next to `CONSOLE_BRIDGE`); accept `soundOn` as a prop.
- `apps/web/src/pages/StudioEditor.tsx` — read the preference, pass it down, re-render the preview when it changes.
- `docs/INVARIANTS.md` — extend **INV-3** with one sentence: `allow="autoplay"` is granted deliberately so a tap inside the preview can start synthesised audio; the `sandbox` attribute and CSP are unchanged.
- `docs/UI-SPEC.md` §4.6 — mark the preference as implemented.

**The prelude exposes one small, documented surface** (a child should learn `KIDLAB.beep()`, not WebAudio):

```js
window.KIDLAB = {
  soundOn: false,                 // baked in from the family preference
  unlockAudio(),                  // idempotent; call on first pointerdown
  tone(freq, ms, type),           // one oscillator + gain envelope
  beep(), chord([freqs]),        // convenience
  rand(n), pick(list), shuffle(list),
  exportPng(canvas, name),        // added in Phase 5
};
```

**Audio rules for every template:**
- Never create an `AudioContext` before a user gesture; create it lazily inside `unlockAudio()`.
- When `KIDLAB.soundOn === false`, never call into audio at all — the toy must still work silently.
- Sound never carries information the visuals do not (INV/UI-SPEC §4.6).

**Verification:**
- With the toggle off: `silly-sound-machine` is silent, pads still flash.
- Toggle on, reload: still on (persisted); the soundboard plays after the first tap; no `AudioContext was not allowed to start` warning in the console.
- Toggle off mid-session: the next pad tap is silent.
- `curl` the built SPA and confirm no CSP change: `/api/health` and `/api/config` unaffected.

**Commits:**
1. `feat(web): add a family sound preference and start muted`
2. `feat(web): allow preview audio after a tap and ship a template prelude`

**Exit gate:** the four manual checks pass; `INVARIANTS.md` records the `allow` decision.

---

### Phase 4 — Gallery and registry

**Goal:** the gallery tells the truth before it grows from 5 to 16 cards.

**Files:** `apps/web/src/pages/Studio.tsx`, `apps/web/src/lib/templates.ts`, `apps/api/src/routes/config.ts`.

**Work:**
1. **Badge.** Replace the ternary with `tierBadge(tier)` → `"Explorer"` / `"Builder"` / **`"All ages"`** (for `both`). `both` currently reads "Builder", which is a lie.
2. **Order, not filter.** `INV-12` forbids gating. For an Explorer profile order `explorer` → `both` → `builder`; for Builder the reverse; declaration order within a group. Add a one-line note above the grid for Explorer profiles: *"Start at the top. The bigger ones need a keyboard."*
3. **Honesty hint.** Add `needsKeyboard?: boolean` to `StarterTemplate`. Set it on `canvas-arcade` and `platformer-kit` (playing needs arrow keys) — **not** on tap-only templates. Render a small chip "Needs a keyboard".
4. **Retire.** Remove `ai-prompt-tester` and `mini-chatbot` from `TEMPLATES`; keep their `PROJECT_KINDS` entries. Add `export const RETIRED_TEMPLATE_IDS = ["ai-prompt-tester", "mini-chatbot"]` so the check script can assert they stay labelled.
5. **API mirror.** Update `apps/api/src/routes/config.ts` to the same 3 ids (5 − 2) and add a comment naming the check script as the enforcer.

**Verification:** `/studio` shows 3 cards, badges read Explorer / Explorer / Builder, the arcade has the keyboard chip; an old `mini-chatbot` project still reads "Chatbot"; `check:templates` passes.

**Commit:** `fix(web): make the template gallery honest about tier and input`

**Exit gate:** gallery correct for both profiles; mirror in sync; CI green.

---

### Phase 5 — Export bridge

**Goal:** a child can keep what they made. Downloads are blocked inside the sandbox, so the frame asks the parent page to do it.

**Files:**
- `apps/web/src/lib/export.ts` (new) — validation + download.
- `apps/web/src/components/SandboxPreview.tsx` — handle the new message type in the existing `handleMessage` (which already checks `event.source === frame.contentWindow`).
- `apps/web/src/lib/templates.ts` (prelude string lives with `SOUND_BRIDGE`).
- `docs/INVARIANTS.md` — a short new section documenting the bridge.

**Contract:**

```js
// inside the sandbox
parent.postMessage({ type: "kidlab-save", dataUrl: canvas.toDataURL("image/png"), filename: "my-sprite" }, "*");
```

**Validation on the parent side — all of it mandatory:**
- `dataUrl` must start with exactly `data:image/png;base64,`.
- Decoded payload must be ≤ 2 MiB.
- `filename` sanitised to `[a-z0-9-_]{1,60}`; default `kidlab-artwork`.
- Anything else: silently ignore, and `console.warn` one line on the parent side. Never throw into the child's preview.
- Keep the source check. Do not loosen it.

**Also:** expose `KIDLAB.exportPng(canvas, name)` in the prelude so templates never hand-build the message.

**Verification:** Pixel Art (once built) exports a real PNG; a hand-crafted bad message (`data:text/html`, `data:image/svg+xml`, 10 MiB string) does nothing and logs once. **This phase needs a reviewer pass before merge** — it is the only new file-write path in the app.

**Commit:** `feat(web): let a template hand a PNG to the browser to save`

**Exit gate:** the valid path downloads; all three invalid paths are inert.

---

### Phase 6 — Bundle A (5 templates) · then ★ STOP ★

**Goal:** fix the equity problem. An Explorer currently has two usable templates and three that need a keyboard or a text box.

**Work:** build A1–A5 from §5.1, in this order: `silly-sound-machine` → `tap-pet` → `pop-the-bubbles` → `dress-up-doll` → `sticker-scene`.

The order is deliberate: sound first (proves Phase 3 on the smallest template), then the two simplest (prove the knob schema on trivial code), then the first loop (the hardest Explorer template), then the two composition toys.

**Per template, in the same commit:**
- the `ProjectFiles` const, the `KnobSpec[]`, the `generate()`, the `TEMPLATES` entry,
- the `PROJECT_KINDS` entry,
- the `apps/api/src/routes/config.ts` mirror entry,
- reduced-motion block where §5 requires it.

**Verification per template:** `check:templates` green; typecheck/build green; open it as an Explorer on a ~768 px window and confirm the acceptance line in §5; confirm every knob changes the preview; confirm nothing needs a keyboard.

**Commits** (one each): `feat(web): add the silly sound machine template`, `feat(web): add the tap pet template`, `feat(web): add the pop the bubbles template`, `feat(web): add the dress-up doll template`, `feat(web): add the sticker scene template`

**Exit gate:** 8 templates in the gallery; all five pass their acceptance lines; **then stop and run §7.**

---

### Phase 7 — Bundle C (4 templates)

**Goal:** close the Stage-2 dead ends. Do not start until the Phase 6 checkpoint is confirmed.

**Work:** build C1–C4 from §5.2, in this order: `weather-window` → `bug-hunt-fixer` → `quiz-show` → `prompt-lab`.

`prompt-lab` is last because its classifier must be genuinely computed — it is the only template with real logic to get right, and it is the one where a shortcut would be an anti-pattern.

**Verification:** the four acceptance lines; plus for `prompt-lab`, assert by hand that adding a training example visibly changes the confidence number, and that an unseen input falls below threshold.

**Commits:** `feat(web): add the weather window template`, `feat(web): add the bug hunt fixer template`, `feat(web): add the quiz show template`, `feat(web): replace the prompt tester with a real prompt lab`

**Exit gate:** 12 templates; every acceptance line passes.

---

### Phase 8 — Bundle B (4 templates)

**Goal:** depth for the Builder. Everything here depends on Phases 3 and 5.

**Work:** build B1–B4 from §5.3, in this order: `fireworks-lab` → `beat-machine` → `pixel-art` → `platformer-kit`.

Fireworks first (smallest, teaches array removal), Beat Machine second (reuses the audio envelope), Pixel Art third (reuses Phase 5's export), Platformer last (largest, and the one most likely to become a demo rather than a starter).

**Hard constraint on `platformer-kit`:** ≤ 150 lines of JS. If it grows past that, **cut features** — coins, then the second level, then the character picker — and say what was cut in the PR's "Known risks". Do not ship a 220-line starter.

**Verification:** the four acceptance lines; for `platformer-kit`, additionally confirm the `LEVELS` comment at the top of the JS is the first thing a reader sees, and that editing one character in a level string changes the level.

**Commits:** `feat(web): add the fireworks lab template`, `feat(web): add the beat machine template`, `feat(web): add the pixel art studio template`, `feat(web): add the platformer kit template`

**Exit gate:** 16 templates; every acceptance line passes; `check:templates` green.

---

### Phase 9 — Curriculum links

**Goal:** close the orphaned-lesson gap without touching curriculum content, `contentMd`, or `CONTENT_REVISION`.

> **Superseded (1.6.0, PR A).** `LESSON_TEMPLATE_LINKS` was replaced by
> `apps/web/src/lib/flow.ts` (`LESSON_FLOW`) plus the `check:flow` gate, which
> covers all 19 lessons instead of ten. This section is kept as the record of the
> 1.4 phase that shipped it.

**Files:** `apps/web/src/lib/templates.ts` (the map), `apps/web/src/pages/LessonDetail.tsx` (render + create).

**Work:** add `LESSON_TEMPLATE_LINKS: Record<string, string>` and, where a lesson has an entry, a second button beside "Try This Now": **"Open in Studio"** → `api.createProject({ profileId, title: template.title, template: template.id, files: template.files })` → navigate. Reuse the existing `tryThisNow` shape; do not duplicate the error handling.

**The map — exactly these ten, and no more:**

| Lesson slug | Template |
| --- | --- |
| `how-apps-work` | `weather-window` |
| `game-loop-physics` | `canvas-arcade` |
| `when-it-happens` | `silly-sound-machine` |
| `again-and-again` | `beat-machine` |
| `remembering-things` | `pop-the-bubbles` |
| `logic-state-debugging` | `bug-hunt-fixer` |
| `how-ai-learns` | `prompt-lab` |
| `prompt-engineering` | `prompt-lab` |
| `first-agentic-build` | `platformer-kit` |
| `truth-and-rules` | `quiz-show` |

**Deliberately absent:** `rules-around-you`, `turtle-first-steps`, `turtle-repeat`, `order-matters`, `html-is-boxes`, `when-then`, `otherwise`, `and-or-not`, `step-by-step`. They are puzzle lessons and no template honestly continues them. **Do not invent a link to fill the table** — a dishonest link is the anti-pattern this whole plan is built to avoid. Note the omission in the PR body.

**Verification:** `/learn/when-it-happens` shows "Open in Studio" and lands in a working soundboard; `/learn/turtle-repeat` shows only the original button; `check:templates` asserts every mapped slug exists in the lesson list and every mapped template id exists in `TEMPLATES` (since 1.6.0 that assertion lives in `check:flow`).

**Commit:** `feat(web): link lessons to the templates that continue them`

**Exit gate:** ten links work, nine lessons correctly have none.

---

### Phase 10 — Docs, changelog, version

**Goal:** the release body writes itself and the docs stay true.

**Files and required updates:**

| File | What must change |
| --- | --- |
| `docs/ARCHITECTURE.md` | "5 starter templates" → the real count; describe `TemplateBuilder` and the knob schema in `src/lib/templates.ts`'s line |
| `docs/CONTENT-GUIDE.md` | a short **"Authoring a Studio template"** section: html is a fragment; no dialogs/storage/fetch; reduced-motion block when it animates; `js` must compile; knobs + `generate()`; the check script |
| `docs/INVARIANTS.md` | INV-3 note (`allow="autoplay"`) and the export-bridge section from Phase 5 |
| `docs/UI-SPEC.md` | §4.6 marked implemented; §6.15 `TemplateBuilder`; gallery badge/order/`needsKeyboard` |
| `docs/DEBUGGING.md` | new rows: *no sound in a template* → check the header toggle and `kidlab.sound`; *a project shows "Starter project"* → missing `PROJECT_KINDS` entry; *export does nothing* → message failed validation, check the console |
| `docs/PLAN.md` | mark the Studio expansion done, point at this plan |
| `AGENTS.md` | template count in the architecture map |
| `CHANGELOG.md` | `## [1.5.0] - <date>` with **Highlights**, Added, Changed, Fixed, Removed — one bullet per template grouped by bundle |
| `package.json`, `apps/api/package.json`, `apps/web/package.json` | `1.3.0` → `1.5.0` |

**Verification:** `grep -r "1.5.0" package.json apps/*/package.json` returns three hits; `CHANGELOG.md` mentions every one of the 13 ids; the link from `docs/PLAN.md` resolves.

**Commit:** `chore(release): bump to 1.5.0`

**Exit gate:** all nine files updated; the changelog names all 13 templates.

---

### Phase 11 — PR and hand-off

**Work:**
1. Push `feat/studio-templates`.
2. Open one PR into `main` using `.github/PULL_REQUEST_TEMPLATE.md`, filled per §8.
3. Wait for CI. If it fails, fix and push — do not disable or skip a step.
4. Post the kid-test sheet (§7.2) as a PR comment.
5. **Stop.** Do not merge, do not tag, do not publish. Report with `ao report --done` including the PR URL and the hand-off commands in §9.

**Exit gate:** PR open, CI green, kid-test sheet posted, report filed.

---

## 7. Checkpoint protocol

### 7.1 The stop

After Phase 6's last commit, **stop the run**:

```
ao report --needs-input --note "Phase 6 complete: 8 templates live, all gates green. Awaiting the Bundle A kid test before Phase 7."
```

Do not start Phase 7 until a human replies. This is the only checkpoint in the plan, and it exists because there is no automated test for *delight* — the rest of the plan can be verified by a machine, but "does a six-year-old want to tap it twice" cannot.

While waiting, the run may: fix anything the human reports, and pre-read Phase 7's specs. It may not: start Phase 7, edit templates outside the report, or change the plan.

### 7.2 The kid-test sheet (posted in the PR, run by a parent)

Five minutes. No coaching. Watch, don't direct. For each, record **one** of: `used again unprompted` / `used once, moved on` / `needed help` / `ignored`.

| # | Template | The observation |
| --- | --- | --- |
| 1 | Silly Sound Machine | Did they tap more than one pad, and did they tap the *same* pad twice? |
| 2 | Tap Pet | Did they wait to see what it does when ignored? |
| 3 | Pop the Bubbles | Did they understand "pop" without being told? |
| 4 | Dress-Up Doll | Did they use the arrows without being told what they do? |
| 5 | Sticker Scene | Did they make a picture, or just test the stickers? |

**Decision rule, agreed in advance:**
- 4–5 "used again" → Phase 7 proceeds unchanged.
- 2–3 → Phase 7 proceeds, but the two weakest templates get the finding written into the PR's "Known risks" rather than a rushed redesign.
- 0–1 → **stop and re-plan.** A template a child ignores is worse than no template: it is a card taking space. Report what happened before changing anything.

---

## 8. PR body

Use the repository template's headings. Content:

**What** — Adds thirteen Studio starter templates (five Explorer, four Builder, four curriculum-aligned), replaces the hard-coded Explorer knob panel with a per-template schema, adds a family sound preference and a PNG export path, fixes the tier badge, and retires two duplicate AI templates. `1.5.0`.

**Why** — Alignment coverage was 5 of 19 lessons. Module 11 taught events through a soundboard that did not exist; modules 1–13 had no make-side project; the Explorer had two usable templates and three that needed a keyboard; and the Explorer knob panel overwrote any project it was shown on. Full findings in `docs/RESEARCH-STUDIO-TEMPLATES.md`.

**How** — Twelve phases, in dependency order, per `docs/PLAN-STUDIO.md`. Templates are static `ProjectFiles` strings plus a `KnobSpec[]` and a `generate()`; no schema change, no migration. A CI script (`apps/web/scripts/check-templates.ts`, dependency-free) enforces fragment HTML, valid JS, no banned APIs, id uniqueness, label coverage and the API mirror. The sandbox's `sandbox` attribute and CSP string are unchanged; `allow="autoplay"` is the only new permission and is recorded in `INVARIANTS.md`.

**Checklist** — the template's own ten boxes, plus: `npm --prefix apps/web run check:templates` passes; the kid-test sheet is attached; all 13 acceptance observations were run manually.

**Known risks / follow-ups** — whatever the phases actually produced: cut features on `platformer-kit` if it hit its line cap; any template that scored below "used again" in the kid test; the nine lessons deliberately left without a Studio link and why; the API template mirror is still hand-maintained (a shared source is future work).

---

## 9. Release hand-off

After a human merges the PR:

```bash
git switch main
git pull --ff-only
# confirm the merge commit is the one CI passed
git log -1 --oneline

git tag -a v1.5.0 -m "KidLab 1.5.0"
git push origin v1.5.0
gh release create v1.5.0 --notes-from-tag --title "KidLab 1.5.0"
```

Then edit the release notes to lead with the 13 templates (the tag message is one line; the notes should be the changelog's Highlights block).

**Rules:** never tag from an unmerged branch; never move a tag; never force-push; no admin bypass unless a human explicitly authorises it in the moment. The container does not need a registry image — the home server builds from the checked-out commit (`docs/DEPLOY.md`).

**Post-release smoke on the home server:**

```bash
docker compose -f docker/docker-compose.homeserver.yml up -d --build
# from the proxy hostname:
curl -fsS <host>/api/health
# then, in a browser: /studio shows 16 cards; /learn/when-it-happens has "Open in Studio"
```

---

## 10. Risk register

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| `platformer-kit` becomes a demo, not a starter | High | Medium | Hard 150-line cap; cut features rather than exceed it; the `LEVELS` comment is the first line of the JS |
| `prompt-lab`'s confidence is fake in practice | Medium | High | Acceptance requires the number to move when training changes; a reviewer check in Phase 7 |
| Explorer templates are ignored by the actual child | Medium | High | The checkpoint's decision rule is written down before the result is known |
| Audio fails silently in the opaque-origin frame | Medium | Medium | `allow="autoplay"` + lazy `unlockAudio()` + graceful silent mode; spike on the smallest template first |
| The export bridge becomes an injection path | Low | High | Strict `image/png` prefix, 2 MiB cap, filename sanitiser, source check, reviewer pass |
| The API template mirror drifts | Medium | Low | Phase 1's check compares the two lists mechanically |
| 22 commits in one PR is unreviewable | High | Medium | One commit per template; the PR body indexes them by bundle; a reviewer can read the diff order |
| Someone "helpfully" bumps `CONTENT_REVISION` | Low | High | Explicitly forbidden in §0 and §2.2; no content changes are in scope |
| A phase ends red and the next starts anyway | Medium | High | §0 rule 5; every phase's exit gate is a command, not a feeling |

---

## 11. Kickoff prompt for the orchestrator

Paste this as the task, with the plan in the tree:

> Execute `docs/PLAN-STUDIO.md` end to end on the `becoming-neo` project.
>
> **Goal:** ship KidLab 1.5.0 — 13 new Studio templates, 5 platform fixes, 2 template retirements, one PR, one release.
>
> **Rules, in priority order:**
> 1. Work the phases in order. The order is a dependency graph.
> 2. One conventional commit per template; phase boundaries are commit boundaries otherwise.
> 3. Every phase ends green: both typechecks, both builds, `npm --prefix apps/web run check:templates`, both audits.
> 4. **Stop after Phase 6** and report `--needs-input` for the Bundle A kid test. Do not start Phase 7 without a reply.
> 5. When a phase needs a decision the plan does not cover, stop and report rather than choosing.
> 6. The anti-pattern rule in §2.1 overrides any template feature that conflicts with it.
> 7. Do not touch `contentMd`, `CONTENT_REVISION`, the DB schema, any dependency, or the sandbox's `sandbox` attribute.
> 8. End at an open PR with green CI. Do not merge, tag, or publish; hand off with §9's commands.
>
> **Definition of done:** §1's D1–D9, all with evidence in the PR body.
