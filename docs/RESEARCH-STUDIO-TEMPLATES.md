# KidLab Studio — Template Expansion Research

**Date:** 11 December 2026
**Scope:** Research and design only. No repository files were modified.
**Question:** Studio ships 5 starter templates. What should the next 12–16 be, and which bundle should we pick?

**Method.** Read the whole Studio path (`apps/web/src/lib/templates.ts`, `pages/Studio.tsx`, `pages/StudioEditor.tsx`, `components/ExplorerBuilder.tsx`, `components/SandboxPreview.tsx`), the template mirror in `apps/api/src/routes/config.ts`, all four curriculum files (19 lessons, 34 challenges), plus `docs/INVARIANTS.md` (INV-3, INV-7, INV-12), `docs/ARCHITECTURE.md`, `docs/CONTENT-GUIDE.md`, `docs/UI-SPEC.md` §6–§8 and `docs/PLAN.md`. Sandbox capability claims are derived from the actual CSP string and the `sandbox` attribute in `SandboxPreview.tsx`; anything I could not prove from the code is marked **[verify]**.

---

## 1. Executive summary

- **Studio's 5 templates are code, not data.** A template is a `ProjectFiles` string trio in `templates.ts` plus an entry in three places. Adding one needs no DB migration, no route, no schema change — the lowest-risk feature surface in the app. But three of the five mirror into a **hand-maintained duplicate list** in `apps/api/src/routes/config.ts`, and `PROJECT_KINDS` (the kid-facing label map) must be updated or the gallery shows "Starter project".
- **Alignment coverage is 5 of 19 lessons (26%).** `interactive-story` aligns to *nothing* in the curriculum; `canvas-arcade`, `ai-prompt-tester` and `mini-chatbot` cluster on three Stage-2 lessons. **Modules 1–13 — thirteen lessons, twenty-six challenges — have no make-side Studio project at all.** Space and pizza are better served than the events lesson.
- **The single biggest structural gap is sound.** Module 11 (`when-it-happens`, events) literally teaches with the sentence *"The soundboard. Click a button, hear a note."* There is no soundboard template, no audio in any of the 5 templates, and no `media-src` in the sandbox CSP. The events lesson points at a project that does not exist.
- **The second gap is loops (module 12).** A loop is best *felt* as a sequencer or a particle spray. KidLab has neither. Loops currently exist only as a puzzle and as an invisible `requestAnimationFrame` inside `canvas-arcade`.
- **Explorer (≈6–8) is badly served by the gallery.** All five templates render for both tiers with no filter. The only two touch-real templates are `blank-web-app` and `interactive-story`; the other three want a keyboard or a `textarea`. An Explorer who picks "2D Canvas Arcade Game" gets an unplayable game.
- **There is a live bug that blocks every future Explorer template.** `StudioEditor` opens Explorer-tier kids in **Explorer mode by default**, and `ExplorerBuilder` is a *single hard-coded platformer knob panel* that regenerates the platformer on any change — regardless of which template the project came from. A six-year-old who makes an Interactive Story, taps "Background colour", and loses the story. **Generalising the knob panel to per-template schemas is a prerequisite, not a nice-to-have.**
- **Delight and depth are separable.** Explorer wants *tap → something happens, zero typing, one screen, no failure state*. Builder wants *a system with an obvious extension seam* (add a level, add a tower, add a note). The 16 options below are sorted on that axis, and the three bundles trade deliberately between them.
- **Recommended shortlist:** build the **Explorer Confidence Pack** first (highest delight per hour, and it forces the knob refactor and the audio unlock). If the parent wants one thing tonight, build **Silly Sound Machine** — it is the cheapest template in the catalogue, the most curriculum-aligned, and it is the platform spike that unlocks three later templates.

---

## 2. Current state

### 2.1 The five templates

| id | Title | Tier badge | Tech | Input needed | Curriculum it reinforces | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `blank-web-app` | Blank Web App | Explorer | DOM + one button | tap | **weak** — vaguely `how-apps-work` | Not actually blank: a cheer generator. Teaches `addEventListener` + array index. |
| `interactive-story` | Interactive Story | Explorer | DOM, object map | tap | **none** | Best Explorer template in the app; no lesson, no challenge, no vocabulary backing it. |
| `canvas-arcade` | 2D Canvas Arcade Game | Builder | Canvas 2D, rAF, keydown | **keyboard** | `game-loop-physics`, `count-your-bounces` | Solid, but the only "game" — Explorers pick it and cannot play it on a tablet. |
| `ai-prompt-tester` | AI Prompt & Logic Tester | Builder | DOM, regex rules | **typing** | `how-ai-learns`, `prompt-engineering` | Keyword rules. Shows none of the lesson's actual ideas (training examples, confidence, edge cases). |
| `mini-chatbot` | Mini Chatbot Simulator | Builder | DOM, regex rules | **typing** | `prompt-engineering`, `rewrite-the-prompt` | Functionally the same engine as `ai-prompt-tester` with a chat skin. **Two templates, one concept.** |

Plus `explorerTemplate(options)` — not in the gallery, but the generator behind the Explorer knob panel. It emits a 480×320 platformer with emoji sprites, gravity, coins and wrap-or-wall edges.

### 2.2 How Studio actually works (the mechanics that constrain the design)

1. **Templates are static strings.** `TEMPLATES[]` in `apps/web/src/lib/templates.ts` is the gallery; `PROJECT_KINDS` is the label map; `apps/api/src/routes/config.ts` keeps a parallel `TEMPLATES[]` "must stay in sync" list. `config.templates` is **not read by the web app** — Studio uses the local array — so the API copy is documentation-shaped duplication that drifts silently.
2. **`projects.template` is a free-form string** — `lesson:<slug>` and now any id. No migration, no enum, no FK.
3. **Tier does not filter the gallery.** `Studio.tsx` maps `TEMPLATES` with no tier predicate; the badge is `template.tier === "explorer" ? "Explorer" : "Builder"`, so a `tier: "both"` template would render as **"Builder"** — an existing small lie.
4. **Mode defaults to tier.** `StudioEditor` sets `explorer` mode when `profile.tier === "explorer"`. Explorer mode renders `ExplorerBuilder` — *the same component for every project, of every template*.
5. **The knob panel is destructive.** `ExplorerBuilder.apply()` calls `onChange(explorerTemplate(next))`, replacing all three files with a regenerated platformer. It does not run on mount, so the story survives until the first tap on a knob — then it is gone. The panel even warns: *"your code is replaced with a fresh version."*
6. **Nothing is persisted in the sandbox.** The preview is a `srcdoc` iframe (`sandbox="allow-scripts"`, opaque origin) rebuilt on a 600 ms debounce. Every edit reloads the document; there is no storage, and the project files are the only state.
7. **`buildSrcdoc` assumes a fragment.** `html` must not contain `doctype`/`html`/`head`/`body`/`script` (CONTENT-GUIDE §3). New templates must follow the same rule.

### 2.3 Sandbox capability matrix — what a template can do **today**

| Capability | Works? | Why |
| --- | --- | --- |
| DOM, CSS, transitions, keyframes | ✅ | Inline `<style>` |
| Canvas 2D + `requestAnimationFrame` | ✅ | Plain JS |
| Emoji as sprites / art | ✅ | System fonts |
| CSS-generated art (gradients, `box-shadow`, `clip-path`) | ✅ | Inline styles |
| `img` from `data:` / `blob:` | ✅ | CSP `img-src data: blob:` |
| `canvas.toDataURL()` into memory | ✅ | Not a fetch |
| **WebAudio synthesis** (`OscillatorNode`) | ✅ ⚠ | Works, but `AudioContext` starts `suspended` until a gesture **inside** the iframe — and the iframe has **no `allow="autoplay"`** attribute |
| `<audio>` / `<video>` playback (incl. `data:` URIs) | ❌ | No `media-src`, so it falls back to `default-src 'none'` |
| Web fonts | ❌ | No `font-src` |
| `fetch` / XHR / WebSocket | ❌ | `connect-src` falls back to `'none'` |
| `localStorage` / `sessionStorage` / IndexedDB | ❌ | Opaque origin → `SecurityError` on access |
| `alert` / `confirm` / `prompt` | ❌ | No `allow-modals` |
| Form *submission* (not JS submit handlers) | ❌ | No `allow-forms` (handlers that `preventDefault` are fine — `mini-chatbot` relies on this) |
| Downloading a file from inside the frame | ❌ | No `allow-downloads` |
| Fullscreen, pointer lock, clipboard write | ❌ | Not granted |
| `<input type="file">` + `FileReader` → data URI | ✅ **[verify]** | Should work; reading is not navigation |
| HTML5 drag-and-drop (mouse) | ✅ | Native |
| Touch/pointer events | ✅ | Native |
| Web Workers | ❌ | `worker-src` → `'none'` |
| Web Speech synthesis inside the frame | ⚠ **[verify]** | Likely gesture- and permission-gated in a sandboxed frame |

**Bottom line for design:** every option below must be built from *canvas, DOM, CSS, emoji and synthesised audio*, with state living in the JS source and decorative state nowhere else.

### 2.4 Alignment table — every lesson, its make-side project

Legend: **T** = a Studio template reinforces it · **C** = only a challenge project exists · **—** = nothing.

| Ord | Lesson (`slug`) | Challenges | Studio template? |
| --- | --- | --- | --- |
| 1 | `rules-around-you` | 3 builder (AND/OR/NOT) | — |
| 2 | `turtle-first-steps` | 3 turtle | — |
| 3 | `turtle-repeat` | 2 turtle | — |
| 4 | `order-matters` | 3 sequence | — |
| 5 | `html-is-boxes` | 4 htmllab | — |
| 6 | `truth-and-rules` | `rules-of-the-world` (choice) | — |
| 7 | `when-then` | `cat-and-the-door` (ruleworld) | — |
| 8 | `otherwise` | 2 ruleworld | — |
| 9 | `and-or-not` | 2 ruleworld | — |
| 10 | `step-by-step` | `order-the-steps` (choice) | — |
| 11 | `when-it-happens` (events) | 2 ruleworld | **—** ← *the lesson's own example is a soundboard* |
| 12 | `again-and-again` (loops) | 2 ruleworld | — |
| 13 | `remembering-things` (variables) | 2 ruleworld | **T** (only implicitly, inside `canvas-arcade`) |
| 14 | `how-apps-work` | `add-a-rain-button` | **T** weakly (`blank-web-app`) + **C** |
| 15 | `game-loop-physics` | `count-your-bounces` | **T** (`canvas-arcade`) + **C** |
| 16 | `logic-state-debugging` | 3 bug hunts | — (bug hunts are challenges; challenges are not Studio projects) |
| 17 | `how-ai-learns` | `teach-it-doubt` | **T** weakly (`ai-prompt-tester`, `mini-chatbot`) + **C** |
| 18 | `prompt-engineering` | `rewrite-the-prompt` | **T** (`ai-prompt-tester`, `mini-chatbot`) + **C** |
| 19 | `first-agentic-build` | `power-ups-and-scoreboard` | Agent mode in the editor (built-in), no template + **C** |

### 2.5 Gap analysis

**G1 — Events have no project (highest severity).** `when-it-happens` §4 says: *"The soundboard. 'Click a button, hear a note.' That is an event rule"* — and then admits it used to be HTML+JS. It was removed (`make-it-yours-soundboard` is in `RETIRED_CHALLENGE_SLUGS`) and never replaced by a Studio template. Events are the single most *makeable* concept in the whole curriculum and it has the emptiest shelf.

**G2 — Loops have no project.** Module 12 teaches counted repetition; module 15's game loop is the only loop a kid ever writes, and only if they pick the Builder-only arcade. A sequencer or a particle burst makes "the body runs exactly N times" visible in a way text cannot.

**G3 — Zero audio, zero drawing, zero pointer-driven art.** Across 5 templates there is not one `AudioContext`, not one `pointerdown`, not one freehand line. The sandbox supports all three. Every proven kids' platform leads with these (Scratch's starter shelf has Piano, Drum Sequencer, Spin Art, Stamp Studio, Make a Mouse Trail).

**G4 — Module 5 (`html-is-boxes`) dead-ends.** Four drag-element puzzles teach header/main/footer, nesting, lists and styles — then Studio offers a *full app* (`blank-web-app`) that assumes flexbox, classes and JS. There is no "keep stacking boxes" template (a card, a poster, a mini site).

**G5 — Debugging has no make-side.** `logic-state-debugging` ships three broken mini-apps as *challenges*. A kid cannot open one in Studio, keep the fix, or break it again. "Bug Hunt Fixer" as a template would let the lesson's three shapes (assignment vs comparison, branch order, typo'd id) be practised with the Time Machine right there.

**G6 — Two templates, one idea.** `ai-prompt-tester` and `mini-chatbot` are the same regex engine in two skins, both under `prompt-engineering`. Meanwhile `how-ai-learns` teaches **training examples, edge cases and confidence** — none of which either template shows. The AI shelf is wide and shallow where it should be narrow and deep.

**G7 — Explorer mode is one-size-fits-all and destructive.** §2.2 items 4–5. Any new Explorer template inherits the bug.

**G8 — No template filters by tier.** Explorers see Builder-only, keyboard-only projects with equal prominence.

**G9 — `interactive-story` is orphaned.** The best-loved format in kids' coding (Twine, Choose Your Own Adventure) has no lesson, no challenge, no vocabulary entry, and no sibling. Either back it with content or accept it as pure delight.

---

## 3. Option catalogue

Sixteen candidates. "Editing" is what the *child* must do to make it theirs: **K** = guided knobs only, **K+** = knobs with a read-only code peek, **C** = config object at the top of the JS, **F** = full code. "Effort" is engineering days including docs, gallery wiring and the three-file sync.

| # | Template | Tier | Pitch | Concepts | Alignment | Editing | Effort | Sandbox | Wow |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Tap Pet** | Explorer | A creature that reacts when you touch it | event, counter, state | `when-it-happens` | K | S | ✅ | ★★★★☆ |
| 2 | **Silly Sound Machine** | Explorer | Six giant pads, six silly noises | event→sound, loop over pads | `when-it-happens` | K | S | ✅⚠ audio | ★★★★★ |
| 3 | **Sticker Scene** | Explorer | Stamp stickers onto a scene, then clear and start again | pointer, arrays, layers | `boxes-card`, `when-it-happens` | K | S | ✅ | ★★★★☆ |
| 4 | **Pop the Bubbles** | Explorer | Tap bubbles before they float away | timers, spawn, score | `again-and-again`, `remembering-things` | K | S | ✅ | ★★★★☆ |
| 5 | **Dress-Up Doll** | Explorer | Arrow through hats, tops and faces | arrays, index var, state | `remembering-things` | K | S | ✅ | ★★★★★ |
| 6 | **Magic Paint** | Explorer | Drag to paint rainbow trails | pointer, canvas, loops | `turtle-draw-staircase` | K | S | ✅ | ★★★☆☆ |
| 7 | **Weather Window** | Both | Pick sun/rain/snow; the cat reacts | if/else, branches, DOM | `how-apps-work`, `add-a-rain-button` | K+ | S | ✅ | ★★★☆☆ |
| 8 | **Memory Match** | Both | Flip cards, find the pairs | arrays, compare, turn state | `remembering-things`, `and-or-not` | K+ | M | ✅ | ★★★★☆ |
| 9 | **Quiz Show** | Both | Ask questions, keep score, say why | arrays, if/else, feedback | `rules-of-the-world`, `boxes-list` | C | S | ✅ | ★★★☆☆ |
| 10 | **Beat Machine** | Builder | A 4×8 grid that plays a loop | nested loops, arrays, scheduling | `again-and-again`, `when-it-happens` | C | M | ✅⚠ audio | ★★★★★ |
| 11 | **Pixel Art Studio** | Builder | Paint a 16×16 grid, then animate it | 2D arrays, loops, export | `again-and-again`, `html-is-boxes` | C | M | ✅ | ★★★★★ |
| 12 | **Maze Runner** | Builder | A grid maze with levels and a goal | grid arrays, collision, levels | `turtle-reach-star`, `turtle-around-wall` | C | M | ✅ | ★★★☆☆ |
| 13 | **Fireworks Lab** | Builder | Tap the sky, blow it up | particle arrays, removal loop | `again-and-again`, `game-loop-physics` | C | S | ✅ | ★★★★★ |
| 14 | **Platformer Kit** | Builder | A tile platformer with coins and a flag | gravity, tiles, collision, levels | `game-loop-physics`, `power-ups-and-scoreboard` | C→F | L | ✅ | ★★★★★ |
| 15 | **Prompt Lab 2.0** | Builder | Train a tiny model, then watch it fail | training examples, confidence, edge cases | `how-ai-learns`, `teach-it-doubt`, `rewrite-the-prompt` | C | M | ✅ | ★★★★☆ |
| 16 | **Bug Hunt Fixer** | Builder | Three broken apps, three real bugs | debugging, branches, ids | `logic-state-debugging`, all 3 bug hunts | F | M | ✅ | ★★★☆☆ |

Bundles at a glance: **Explorer Confidence = 1–5** · **Sandbox Variety = 10, 11, 13, 14** · **Curriculum Alignment = 7, 9, 15, 16**. Options 6, 8, 12 are the bench.

---

### 3.1 Tap Pet — Explorer

**30 seconds.** A big emoji creature sits in the middle of a pastel screen, breathing. You tap it. It squashes, three hearts float up, a little squeak plays, and a counter ticks to 1. Tap again — it looks happier. Ignore it for ten seconds and it droops and yawns.

**Underneath.** One `pointerdown` handler, one `mood` counter, one `lastTap` timestamp, a CSS keyframe per reaction, plus a `setInterval` that decays mood. ~55 lines of JS.

**Knobs.** Pet (🐱🐶🦄🐢🦖), reaction set (hearts / stars / bubbles / confetti), squeak on-off, "gets sleepy if ignored" on-off.

**Why it works.** It is the cheapest possible cause-and-effect, it needs no reading, and it never fails. It also quietly teaches the thing module 11 is about: *the event fired, the condition was `mood < 5`*.

**Risk.** Low. The only platform dependency is the audio unlock, and it degrades silently if sound is off.

**Borrowed from.** Scratch's *Virtual Pet* and *Dress Up Tera* starter projects.

---

### 3.2 Silly Sound Machine — Explorer ★ recommended first build

**30 seconds.** A wall of six enormous coloured pads: BOING, WHEE, DRIP, ZAP, POP, BRRR. Tap one — it flashes a colour, the whole screen pulses, a synthesised blip plays. Tap fast and it stacks into a rhythm. Hold and it slides in pitch.

**Underneath.** One `AudioContext`, one `OscillatorNode` + gain envelope per hit (no samples — `<audio>` is CSP-blocked, synthesis is not). Pads are a data array; one loop builds them. ~70 lines of JS including the unlock.

**Knobs.** Sound set (boing / bloop / chime / zap), pad count (4 / 6 / 9), colour theme, "echo" on-off.

**Why it works.** It is the loudest, most immediate template in the catalogue, and it is exactly the artefact module 11 names out loud. A four-year-old can use it; a seven-year-old can extend the pad array with one more line in the code peek.

**Risk.** Audio unlock. `AudioContext` starts suspended and the iframe carries no `allow="autoplay"`. Mitigation: a "Tap to start" curtain inside the template, and a one-line `allow="autoplay"` on the iframe (§5, item 2).

**Borrowed from.** Scratch *Piano* and *DJ Scratch Cat*; MakeCode Arcade's `music.tonePlayable`; p5's *Making a Beep*.

---

### 3.3 Sticker Scene — Explorer

**30 seconds.** An empty sky, a beach or a room. A tray of stickers (⭐🌈🐟🚀🍩🦋). Tap a sticker, then tap the scene — it stamps there, slightly rotated. Stamp forty of them. Tap the eraser, tap one to remove it. Tap "Start over" and the sky is empty again.

**Underneath.** A `stickers` array of `{emoji, x, y, rot, size}`, re-rendered into an absolutely-positioned layer on each change. ~65 lines. The re-render is the lesson: *an array of things, drawn by a loop*.

**Knobs.** Scene (sky / beach / room / space), sticker tray (six themes), sticker size, same-sticker-twice allowed or not.

**Why it works.** No goal, no score, no fail — pure composition. It is the natural successor to module 5's "make a card" and the first template where a kid *sees* that their picture is data.

**Risk.** Low. Touch needs `pointerdown`, not mouse events.

**Borrowed from.** Scratch *Stamp Studio*; Code.org Play Lab sprites.

---

### 3.4 Pop the Bubbles — Explorer

**30 seconds.** Bubbles drift up from the bottom of a sunny screen. Tap one — it pops with a ring and a sparkle, "Score 1". Miss one and it floats off the top; nothing bad happens, but the counter of *escaped* bubbles goes up. Every ten pops the bubbles speed up.

**Underneath.** `bubbles[]`, a `setInterval` spawner, a `requestAnimationFrame` mover, a hit test on `pointerdown` (distance, not rectangles — forgiving for small fingers). ~85 lines. This is the smallest honest *game loop* a six-year-old can own.

**Knobs.** Spawn speed, bubble size, colour set, "speeds up" on-off, sound on-off.

**Why it works.** It is the first template with a loop, a timer and a score at once — i.e. modules 11 + 12 + 13 in one screen — and it still needs zero typing.

**Risk.** `setInterval` inside a reloading iframe is fine, but the 600 ms preview debounce means the game restarts after every edit. Acceptable; note it in the template's copy.

**Borrowed from.** Scratch *Catch the Fish*; the bubble-popping genre in the Scratch "333 ideas" thread.

---

### 3.5 Dress-Up Doll — Explorer

**30 seconds.** A paper-doll silhouette. Three big arrows per row: hair, top, bottom, shoes, face. Tap an arrow — that layer changes instantly with a bounce. Build a unicorn-haired astronaut in eleven taps, then hit "Surprise me".

**Underneath.** Five arrays of emoji/CSS layers, five index variables, `index = (index + 1) % list.length` — the modulo trick is the entire technical payload, and it is a genuinely useful one. ~60 lines.

**Knobs.** Character base, wardrobe set (space / animals / fantasy / food), which layers are shown, "Surprise me" on-off.

**Why it works.** Dress-up is the most durable format in kids' software because the loop is *compose, admire, redo*. It teaches indexed state without a word of vocabulary. It is also the single most likely template for a younger sibling to open unprompted.

**Risk.** None technically. Content risk: keep the wardrobe gender-neutral and emoji-only.

**Borrowed from.** Scratch *Dress Up Tera* (a current official starter project) and the "character designer" tutorial.

---

### 3.6 Magic Paint — Explorer *(bench)*

**30 seconds.** Drag a finger and a fat rainbow line follows it. It fades behind you. Two sliders: brush size, and "sparkle" (drops stars along the line). A bin empties it.

**Underneath.** `pointermove` → push `{x,y,hue}` → draw on canvas with a hue that advances per point. ~45 lines, the shortest template in the catalogue.

**Knobs.** Brush size, rainbow vs single colour, trail length, stamp shape (line / dots / stars).

**Why it is on the bench.** It is lovely and it is also the least *extendable* — kids exhaust it in ten minutes. Cheap enough to add as a fifth Explorer pick later.

**Borrowed from.** p5's *Drawing Lines* example; Scratch *Spin Art* and *Make a Mouse Trail*.

---

### 3.7 Weather Window — Both

**30 seconds.** A window with a cat in it. Four big weather buttons — sun, rain, snow, storm. Tap rain: clouds slide in, blue droplets fall, the cat picks up an umbrella and the caption says "It is raining. The cat stays inside." Tap sun: the umbrella vanishes, the cat stretches out in a sunbeam.

**Underneath.** This is *literally* the `how-apps-work` lesson's own starter (`Cat and the Weather`) promoted into a full template: an `if/else` chain, a `setWeather(name)` function, CSS classes per weather state, a caption that is `textContent`. ~90 lines of JS + a nice pile of CSS.

**Knobs.** Cat or dog, season palette, add a fifth state (wind / rainbow), voice caption on-off.

**Why it works.** It closes G4 completely: a child who has just done `add-a-rain-button` can open a project that already has a rain button and add a *snow* button with a knob. It is the only template that is a **direct continuation of a lesson's own artefact**.

**Risk.** Low. Slightly "schoolish" compared with a pet or a soundboard — the wow is craft, not surprise.

**Borrowed from.** Code.org Play Lab weather scenes; the lesson itself.

---

### 3.8 Memory Match — Both *(bench)*

**30 seconds.** A grid of 4×3 face-down cards. Tap two. If the emoji match they stay up and chime; if not they flip back after a beat. Moves counter, "you win" when the last pair falls.

**Underneath.** A shuffled array of pairs, `flipped[]` (max 2), a `setTimeout` guard so a third tap during the flip-back is ignored — that guard is the whole lesson and it is exactly the "turn state" bug every beginner writes. ~95 lines.

**Knobs.** Grid size (3×4 / 4×4 / 4×5), emoji theme, peek-at-start on-off, timer on-off.

**Why it is on the bench.** Excellent concept, but it is *closed*: there is no obvious seam for a kid to extend beyond grid size. It is a game, not a system. Good as a Builder option, not a bundle anchor.

**Borrowed from.** The classic pairs game; Scratch *Hide and Seek*.

---

### 3.9 Quiz Show — Both

**30 seconds.** "Which one is a sentence?" Three big answer buttons. Tap the right one — green flash, a fanfare arpeggio, score +1, next question slides in. Tap the wrong one — the button wobbles and the card explains *why* in one line.

**Underneath.** A `questions[]` array of `{ask, options, correct, why}`; one render function; a `showWhy()` branch. Deliberately shallow code so that "add your own question" is a two-line edit a Builder can definitely do. ~70 lines.

**Knobs.** Question set (true/false, animal facts, maths, "about me"), timer on-off, sound on-off.

**Why it works.** It is the only template that gets a kid to *write content* rather than code — and writing the questions is where the learning hides, because a question with two right answers is a bug they can feel.

**Risk.** Low, but note: `alert()` is blocked, so all feedback must be in-page (which is better anyway).

**Borrowed from.** Scratch *Community Quiz*; Code.org's Play Lab quiz patterns.

---

### 3.10 Beat Machine — Builder

**30 seconds.** A 4-row × 8-column grid: kick, snare, hat, bell. Cells are off. Tap four of them. Hit ▶ and a light sweeps the columns, and your beat plays — looped. Add a bell on the off-beat, it gets funkier. Hit ▶ again and it stops. Tempo slider.

**Underneath.** `grid[row][col]` booleans, a `setInterval` clock at `60000 / bpm / 2`, a scheduler that reads the current column and triggers an oscillator per active row — the classic "lookahead" scheduling pattern. ~120 lines. It is the most *architecturally* instructive template on the list: it is a nested loop you can hear.

**Knobs.** Instrument kit (drums / bells / bloops), grid size, tempo, swing on-off.

**Why it works.** Module 12's line — *"Everything inside the loop repeats together, in order"* — becomes audible. And the extension seam is obvious and fun: add a row.

**Risk.** Medium. WebAudio scheduling drift is real; use a `setInterval` at 25 ms with a lookahead window, not `setTimeout` per note. Needs the audio unlock.

**Borrowed from.** MakeCode Arcade *Create a Music Player*; Scratch *Drum Sequencer*; p5 *Playing Melodies* / sequencer exercises in *Code as Creative Medium*.

---

### 3.11 Pixel Art Studio — Builder

**30 seconds.** A 16×16 grid of grey squares. Pick a colour, drag across cells — they fill. Pick "fill", tap a region, it floods. A preview pane shows the sprite at 4× on a stage. Hit ▶ and the sprite bounces across the preview.

**Underneath.** `pixels[y][x]` of colour strings, a render loop that paints a canvas from the grid, a flood fill (the one genuinely algorithmic function in the catalogue), and a `toDataURL` export. ~150 lines.

**Knobs.** Grid size (8/16/32), palette, symmetric mirror on-off, animate preview on-off.

**Why it works.** It produces an *asset* — something a kid can carry into Platformer Kit, Sticker Scene or their own page. It is the only template whose output outlives the session. Export is where the platform gap bites (§5, item 5).

**Risk.** Medium-high: the one template that wants a download. Without `allow-downloads` the child can only *look* at their sprite or copy a data URI. Plan the export bridge or accept "see it big".

**Borrowed from.** Scratch *Stamp Studio* / costume editor; p5 pixel-manipulation examples; micro:bit LED matrix designers.

---

### 3.12 Maze Runner — Builder *(bench)*

**30 seconds.** A 12×10 grid maze drawn from strings, a blue dot, a gold star. Arrow keys (or four big on-screen arrows). Hit a wall, you stop. Reach the star, the next level loads — a harder one.

**Underneath.** The level is a `LEVELS` array of string rows (`"#########"`, `"#S.....##"`), which is the single best teaching device in the whole catalogue: *a level is text*. Movement is a grid-step with a wall lookup. ~110 lines.

**Knobs.** Level set, tile theme, on-screen arrows vs keyboard, collect-the-keys mode.

**Why it is on the bench.** Strong concept, but it is near-duplicate territory with Platformer Kit, and it is the least "wow" of the Builder set. Ship one of the two, not both, first.

**Borrowed from.** Scratch *Maze Starter*; Code.org Course C maze stages; turtle puzzles `turtle-reach-star` and `turtle-around-wall` (same grid, same walls, different surface).

---

### 3.13 Fireworks Lab — Builder

**30 seconds.** A dark sky. Tap anywhere — a shell shoots up from the bottom, then bursts into 60 coloured sparks that fall, fade and vanish. Tap-drag and the sky fills with overlapping bursts. A slider for gravity, a picker for burst style (ring / willow / crackle).

**Underneath.** `particles[]` with position, velocity, life; the update loop *removes dead particles while iterating backwards* — the exact pattern that fixes the classic "array shrinks while you loop" bug. ~90 lines for an enormous visual payoff.

**Knobs.** Burst style, gravity, spark count, trail on-off, auto-launch on-off.

**Why it works.** Highest wow-per-line in the catalogue. It is also the friendliest introduction to "objects in arrays" — a concept KidLab has no other visual for.

**Risk.** Low. Performance is fine to ~1,500 particles; cap the array in the starter and say why.

**Borrowed from.** p5 *Fireworks* tutorials and the fireworks particle-shower exercise in *Code as Creative Medium*.

---

### 3.14 Platformer Kit — Builder

**30 seconds.** A little character on a tiled level. Left/right/jump. Coins to grab, a flag at the end, a death pit that respawns you where you started. Level 2 is one screen over.

**Underneath.** Tile map from strings, AABB collision with a "was I on the ground last frame" check, gravity, coyote-free simple jump, coin removal, level advance. ~220 lines — the largest starter, and the only one that should ship with comments.

**Knobs.** Level maps, character emoji, gravity/speed, coins on-off, double-jump on-off.

**Why it works.** It is the thing a nine-year-old actually wants to make, and it is the direct continuation of `power-ups-and-scoreboard` (which is already a Star-Catcher arcade). The seam is explicit: the `LEVELS` string array.

**Risk.** Highest of the set. 220 lines is a lot to hand a kid; it risks becoming "a thing I play, not a thing I edit". Mitigate by shipping it with three tiny, honest extension points documented at the top of the JS, and by making level 1 deliberately boring.

**Borrowed from.** Scratch *Platformer Starter Project* (griffpatch); Code.org *Flappy Code* event/collision framing; MakeCode Arcade platformer tutorials.

---

### 3.15 Prompt Lab 2.0 — Builder

**30 seconds.** Left panel: seven labelled example cards ("red things", "round things", "animals"). Right panel: a tray of test items. Tap "Train". Now drag a test item in — the model answers with a **confidence bar**, not a sentence. Feed it a purple elephant and watch it say 52% — then add the elephant to the training set and watch it jump to 98%.

**Underneath.** A nearest-feature classifier over a `training[]` array (colour/shape/size tags), a `confidence` computed as match count over training size, and a "tell me when you're not sure" branch below a threshold. This is `teach-it-doubt` as a UI. ~140 lines.

**Knobs.** Training set, feature list (colour/shape/size/sound), the uncertainty threshold, confidence bar vs plain answer.

**Why it works.** It replaces *two* weak templates with one that actually shows `how-ai-learns`: training examples are the whole world, edge cases break it, confidence is not correctness. This is the single biggest curriculum *quality* upgrade available, not just a coverage one.

**Risk.** Medium: it must stay honest. A fake confidence bar that always reads the same number teaches the wrong lesson. The classifier has to be real, even if tiny.

**Borrowed from.** Code.org *AI for Oceans* (training-data framing); Teachable Machine's confidence display.

---

### 3.16 Bug Hunt Fixer — Builder

**30 seconds.** Three tabs: "The Fair Judge", "The Greedy Branch", "The Missing Element". Tab 1 opens a scoring app that always says "You win!". The hint bar says *"one character is in the wrong place."* Change `=` to `===`, the preview reloads, the app now judges honestly.

**Underneath.** Three complete mini-apps in one project, switched by a `const WHICH = 1|2|3` at the top of the JS — because Studio has one preview per project. ~180 lines (three small apps). Each is a real, working app with one injected bug.

**Knobs.** Which bug is active, "show the hint" on-off, "highlight the line" on-off.

**Why it works.** It is the only template where the *task* is reading, and it maps one-to-one onto the three bug shapes the lesson names. Combined with Time Machine, a kid can break it on purpose, save the break as a version, and compare.

**Risk.** Medium. The three-in-one trick is a bit artificial; the alternative is three separate templates, which triples the gallery for one lesson. Ship the switcher and say so in the description.

**Borrowed from.** The curriculum's own `bug-hunt-1-fair-judge`, `bug-hunt-2-greedy-branch`, `bug-hunt-3-missing-element`.

---

## 4. Three bundles

Each bundle states the trade it makes. Build order is the order I would actually ship.

### Bundle A — Explorer Confidence Pack (5)

| # | Template | Why it is in |
| --- | --- | --- |
| A1 | **Silly Sound Machine** | The platform spike: forces the audio unlock and `allow="autoplay"`. Biggest single gap in the curriculum. |
| A2 | **Tap Pet** | The cheapest possible win. Proves the new per-template knob schema on something low-risk. |
| A3 | **Dress-Up Doll** | Highest unprompted-use probability; the sibling magnet. |
| A4 | **Pop the Bubbles** | First template with loop + timer + score, still zero typing. Bridges Explorer toward Builder. |
| A5 | **Sticker Scene** | Creative free-play; produces something to show a parent. |

**Prerequisite (not optional):** the `ExplorerBuilder` per-template knob refactor (§5 item 1). Without it, A2–A5 each ship with a knob panel that regenerates a platformer over them.

**Trade-off.** Maximum delight and equity between the two kids; **zero** direct Stage-2 alignment except A1 and A4. A Builder will find this pack childish and will correctly ignore it.

**Build order:** A1 → A2 (schema designed against A2, not in the abstract) → A4 (first loop) → A3 → A5.
**Rough cost:** 5 engineering days + 1 day for the knob refactor.

---

### Bundle B — Sandbox Variety Pack (4)

| # | Template | Why it is in |
| --- | --- | --- |
| B1 | **Fireworks Lab** | Highest wow per line in the catalogue; introduces arrays-of-objects. |
| B2 | **Beat Machine** | Loops you can *hear*; module 12's missing project. Reuses A1's audio work. |
| B3 | **Pixel Art Studio** | Produces a reusable asset; forces the export decision. |
| B4 | **Platformer Kit** | The thing a nine-year-old actually wants. Continuation of `power-ups-and-scoreboard`. |

**Trade-off.** Maximum depth and long-tail engagement for the Builder; **nothing here works for an Explorer** and it leaves the younger kid watching. It is also the most expensive bundle (Platformer Kit alone is 3–5 days) and the one most likely to produce "a game I play, not a game I edit" — mitigate by shipping Platformer Kit *last*, after the smaller ones have taught the kid to read a `LEVELS` array.

**Build order:** B1 → B2 → B3 → B4. Fireworks first because it is small and it teaches array removal; Beat Machine second because it shares B1's loop muscle; Pixel Art third because Platformer Kit consumes its output.

**Rough cost:** 9–11 engineering days.

---

### Bundle C — Curriculum Alignment Pack (4)

| # | Template | Which lesson it closes |
| --- | --- | --- |
| C1 | **Weather Window** | `how-apps-work` + `add-a-rain-button` — the lesson's own starter, promoted |
| C2 | **Bug Hunt Fixer** | `logic-state-debugging` + all three bug hunts |
| C3 | **Prompt Lab 2.0** | `how-ai-learns` + `teach-it-doubt` + `prompt-engineering` (and retires one of the two duplicate AI templates) |
| C4 | **Quiz Show** | `truth-and-rules` + `rules-of-the-world`, plus `boxes-list`/`boxes-card` |

**Trade-off.** This is the "sharpen the curriculum" pack — it makes every Stage-2 module have a next step, and C3 is a genuine quality upgrade rather than a coverage patch. It is the least *delightful* pack: C1 and C4 are schoolish, and C2 is literally homework. It is also the safest: three of the four are S/M effort and none of them need new platform work.

**Build order:** C1 → C2 → C4 → C3. C1 first because it is the cheapest and the alignment is exact. C3 last because its classifier must be honest, which is the only piece of real design work in the pack.

**Rough cost:** 6–7 engineering days.

---

### Choosing between them

| | Delight | Depth | Alignment | Effort | Serves Explorer | Serves Builder |
| --- | --- | --- | --- | --- | --- | --- |
| **A — Explorer Confidence** | ★★★★★ | ★★☆☆☆ | ★★☆☆☆ | 6 d | ★★★★★ | ★☆☆☆☆ |
| **B — Sandbox Variety** | ★★★★☆ | ★★★★★ | ★★★☆☆ | 10 d | ★☆☆☆☆ | ★★★★★ |
| **C — Curriculum Alignment** | ★★☆☆☆ | ★★★☆☆ | ★★★★★ | 7 d | ★★★☆☆ | ★★★☆☆ |

**If the parent must pick one:** A, because it fixes the equity problem (the Explorer currently has two usable templates) *and* forces the two platform changes (knob schemas, audio unlock) that make B and C cheaper afterwards. Then C, then B.

---

## 5. What the sandbox and API would need — ranked by effort vs value

Ordered by value per engineering day. Items 1–3 are prerequisites for the bundles above; 4–8 are optional.

| # | Change | Effort | Value | Notes |
| --- | --- | --- | --- | --- |
| 1 | **Per-template knob schemas** in `ExplorerBuilder` | M | ★★★★★ | Replace the single hard-coded platformer panel with `StarterTemplate.knobs: KnobSpec[]` (`choice`/`slider`/`toggle` + a `generate(options)` per template). Fixes the story-destroying bug (§2.2) and is a prerequisite for 4 of 5 Explorer templates. Also: knob changes currently *replace* all files, so a Builder's manual edits are lost — offer "apply only at creation" or patch marked regions. |
| 2 | **`allow="autoplay"` on the preview iframe** + a template-level "tap to start" unlock helper | S | ★★★★★ | One attribute in `SandboxPreview.tsx`; it does not touch `sandbox` or the CSP, so INV-3 stays intact — but it should get an explicit sentence in `INVARIANTS.md` so a future reader does not think it was an oversight. Without it, WebAudio depends on gesture inference inside an opaque-origin frame. |
| 3 | **A shared prelude kit**, injected like `CONSOLE_BRIDGE` | S–M | ★★★★☆ | `sound.tap(freq)`, `sound.beep()`, `unlockAudio()`, `rand(n)`, `pick(list)`, `shuffle(list)`. Keeps every starter 15–25 lines shorter, keeps the audio unlock identical everywhere, and means a kid who learns `pick()` in one template has it in the next. Mirrors the `CONSOLE_BRIDGE` pattern already in the codebase. |
| 4 | **Tier-aware gallery + a real `both` badge** | S | ★★★★☆ | Filter or group `TEMPLATES` by `profile.tier` (Explorer sees Explorer + both, Builder sees all), and fix the `tier === "explorer" ? "Explorer" : "Builder"` ternary so `both` stops rendering as Builder. Two small changes, immediately visible. |
| 5 | **Export bridge** (`postMessage` → parent download) | M | ★★★★☆ | A new validated message type alongside `kidlab-console`: `{type:"kidlab-save", dataUrl, filename}`. The parent turns it into a `Blob` + `<a download>`. This is what makes Pixel Art, Sticker Scene and any drawing template *produce something*. **Needs a security pass**: it introduces a file-write path, so validate the MIME, cap the size, and keep the `event.source === iframe.contentWindow` check. |
| 6 | **Documented "no dialogs" rule for template authors** | S | ★★★☆☆ | `alert`/`confirm`/`prompt` are blocked. Nothing says so. Add one line to `CONTENT-GUIDE.md` so nobody builds a quiz that silently fails. |
| 7 | **Seeded RNG** (`rand` with a seed, seed shown in the UI) | S | ★★★☆☆ | Makes a game reproducible and shareable ("play my level: seed 4417"), and makes "why does it look different every time?" a teachable moment. Low urgency; cheap once the prelude kit exists. |
| 8 | **Save/restore game state into the source** | L | ★★★☆☆ | The sandbox cannot persist anything and cannot write its own source. Options: (a) parent patches a `// STATE` block in the JS after a `kidlab-save` message; (b) rely on Time Machine and declare it sufficient. (b) is free and probably right for now — high scores do not need to survive a page reload in a 7-year-old's soundboard. |
| 9 | **Image upload → data URI** | M | ★★☆☆☆ | Technically free (`<input type=file>` + `FileReader` + `img-src data:`), but it invites photos of the child into a project file. Prefer an extended emoji/sticker palette; revisit only if a kid asks. |
| 10 | **Networking, multiplayer, sharing between siblings** | — | — | Structurally impossible under INV-3/INV-7 and should stay that way. Do not put it in a template pitch. |

Two smaller findings worth writing down:

- **`apps/api/src/routes/config.ts` keeps a hand-synced copy of the template list that nothing reads.** Either drop it or derive it, but adding 5–16 templates makes the drift worse. Same for `PROJECT_KINDS` — a template with no entry shows the child "Starter project".
- **Preview debounce is 600 ms and reloads the whole document.** Timed templates (Pop the Bubbles, Beat Machine, Fireworks) reset on every edit. That is correct behaviour, but the template copy should say so, or a kid thinks their game is broken.

---

## 6. Top recommendation

**Build `Silly Sound Machine` (A1) next.**

Six reasons, in order of weight:

1. **It closes the sharpest gap in the curriculum.** Module 11 (`when-it-happens`) teaches events through a soundboard, in prose, and admits it used to be a real project. The artifact the lesson names does not exist. Every other candidate is an addition; this one is a repair.
2. **It needs no new platform capability that is not already half-there.** WebAudio synthesis already works under the current CSP; only the autoplay affordance is missing, and that is one attribute plus a tap-to-start curtain. Nothing else in the catalogue is this cheap *and* this aligned.
3. **It is the audio spike that pays for three later templates.** Tap Pet's squeak, Beat Machine's kit, Fireworks' pops, Quiz Show's fanfare — all of them ride on the `unlockAudio()` helper written for A1. Do it once, in the smallest possible template.
4. **It is the most Explorer-proof thing in the catalogue.** One tap, one delight, no reading, no failure, no typing, and a nine-year-old can still extend it (add a seventh pad, change a frequency) in the code peek. It is the only option that scores highly for both tiers.
5. **It is small enough to be a real spike.** ~70 lines of JS. If the audio story turns out to be worse than expected inside the opaque-origin iframe, that is discovered on day one with a template the family will use anyway, not on day three of a platformer.
6. **The failure mode is graceful.** No sound means six big colourful pads that pulse when tapped. Still a good template. Nothing else on the list degrades that well.

**Immediately after it:** the per-template knob refactor (§5 item 1), designed *against* Tap Pet — because until that lands, every new Explorer template ships with a panel that overwrites it.

**If the parent wants a one-evening win instead:** build **Tap Pet** (A2). It is 40 minutes of work, needs no audio at all, and it is the template the younger kid will open without being asked. It is the lowest-risk possible demonstration that the whole pipeline works.

**Explicitly do not build first:** Platformer Kit, Tower Defence (cut from the list — too large for a starter and it teaches nothing new), or anything requiring storage, networking or uploaded photos.

---

## 7. Sources

**Scratch (formats that persist because kids actually use them)**
- Scratch Team, *Starter Projects* — https://scratch.mit.edu/starter-projects.html (official shelf: Dress Up Tera, Pong Starter, Piano, Drum Sequencer, Spin Art, Stamp Studio, Mouse Trail, Maze Starter, Hide and Seek, Story Starter, Community Quiz).
- Scratch Wiki, *Starter Projects* — https://en.scratch-wiki.info/wiki/Starter_Projects
- Scratch Coach, *Clicker Game: 45 Top Picks* — https://en.scratch.coach/segment/clicker-game/
- Roam, *Scratch games to make: 10 easy ideas* — https://roam.gg/make/scratch-games-to-make/ (clicker, catch, chase, jumping, Pong, virtual pet, character designer; then maze, quiz, duel).
- Scratch Discussion, *333 Project Ideas* — https://scratch.mit.edu/discuss/topic/677130/ (tower defence, whack-a-mole, Simon Says, dress-up prevalence).

**Code.org (sequencing → events → loops in a fixed pedagogical order)**
- Code.org, *CS Fundamentals Course C* — https://curriculum.code.org/csf-18/coursec.pdf (Lesson 11 *The Big Event*, Lesson 12 *Build a Flappy Game*, Lesson 14 *Chase Game with Events*, Lesson 6 *Artist*).
- Code.org, *Flappy Code* — https://studio.code.org/s/flappy
- Code.org, *Hour of Code: Plugged lesson plans* — https://curriculum.code.org/hoc/plugged.pdf

**p5.js (the reference implementations for particle/audio/drawing starters)**
- p5.js *Examples* — https://p5js.org/examples/ (Drawing Lines, Animation with Events, Snowflakes, Smoke Particles, Connecting Particles, Sound → Making a Beep / Playing Melodies / Echo Synth).
- p5.js *Libraries directory* — https://p5js.org/libraries/directory/
- Golan Levin & Tega Brain, *Code as Creative Medium* exercise solutions — https://github.com/golanlevin/exercises (fireworks particle shower, sequencer I & II, theremin).

**Twine (the branching-story lineage behind `interactive-story`)**
- *Twine Cookbook* — https://twinery.org/cookbook/
- *Harlowe 3 manual* — https://twine2.neocities.org/ (passages, links, `$variables`, `(if:)`; explicitly designed for authors with no HTML/JS/CSS).

**MakeCode Arcade / micro:bit (the sequencer and sound-effect vocabulary)**
- MakeCode Arcade, *Music reference* — https://arcade.makecode.com/reference/music
- MakeCode Arcade, *Create a Music Player* tutorial — https://arcade.makecode.com/tutorials/music
- MakeCode Arcade, *play Sound Effect* — https://arcade.makecode.com/reference/music/play-sound-effect

**Web Audio and browser policy (why the audio unlock matters)**
- MDN, *Web Audio API best practices — Autoplay policy* — https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices
- MDN, *Autoplay guide for media and Web Audio APIs* — https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay
- MDN, *Audio for Web games* — https://developer.mozilla.org/en-US/docs/Games/Techniques/Audio_for_Web_Games
- Chrome for Developers, *Autoplay policy in Chrome* — https://developer.chrome.com/blog/autoplay

**KidLab internal**
- `apps/web/src/lib/templates.ts`, `apps/web/src/pages/Studio.tsx`, `apps/web/src/pages/StudioEditor.tsx`, `apps/web/src/components/ExplorerBuilder.tsx`, `apps/web/src/components/SandboxPreview.tsx`
- `apps/api/src/routes/config.ts`, `apps/api/src/data/{curriculum,logic-curriculum,precode-curriculum,htmllab-curriculum}.ts`
- `docs/INVARIANTS.md` (INV-3, INV-7, INV-12), `docs/ARCHITECTURE.md`, `docs/CONTENT-GUIDE.md`, `docs/UI-SPEC.md` §6.14, §7, §8.4–8.7, `docs/PLAN.md`
