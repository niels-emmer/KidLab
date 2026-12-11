# KidLab UI Spec — kid-friendly refresh

A build-ready specification for a future frontend refresh. This is **not code**; it
names tokens, states, sizes, and files so an implementer can work without inventing
design decisions. Nothing here permits weakening `docs/INVARIANTS.md` (especially
INV-3, INV-7, INV-11, INV-12).

---

## 1. Principles

Distilled from Eleken, *UX Design for Children* (2021) — the uxmag.com and eleken.co
copies are the same article. Each principle is cited and adapted honestly to this app.

| # | Principle (article) | Adaptation for KidLab |
| --- | --- | --- |
| P1 | **Design for a specific age band** — "Kids develop fast… divide children into smaller age groups" (§5, *Design for your target age group*). | Two bands, already modelled: **Explorer ≈6–8** and **Builder ≈9–11**, stored as `profiles.tier`. Tier changes presentation, not permissions (INV-12). |
| P2 | **Motor skills differ** — younger kids "type slowly or have limited control of the mouse" (§*Physical differences*). | Minimum 48×48 px targets in Explorer, 44 px absolute floor; one-primary-action screens; no drag-only interactions; large, forgiving hit areas. Current `touch-target` is 44 px and several controls are 36 px — see §3. |
| P3 | **Cognition differs** — short attention, "less patient", "kids want interaction", need "constant feedback" (§*The cognitive difference*). | One decision per screen; immediate inline feedback after every action; visible progress; no dead ends. |
| P4 | **Transparency & safety** — kids "might not know the consequences"; "design should be very transparent about what's going to happen"; they "can barely distinguish advertising from real content" (§*Extra safety precautions*). | Confirmations state consequences in plain words; no ads, upsells, or disguised buttons; the app says where data lives. |
| P5 | **Consistency** — "kids just like adults appreciate consistency" (§*What's similar*). | One button hierarchy, one card anatomy, one back pattern, one icon size per context. |
| P6 | **Avoid unnecessary complexity** — "too many design elements make it unclear which ones they can interact with" (§*What's similar*). | Max three primary destinations; progressive disclosure for code, console, versions, settings. |
| P7 | **Careful colour and fonts** — "choose child-friendly fonts… 14 point for younger kids and 12 for older"; "don't be afraid to add more colors" (§5, *Choose the color palette and fonts carefully*). | Rounded system stack, larger body sizes than the article's print points (see §4.2, deviation noted), and a warm accent set layered over a calm semantic base. |
| P8 | **A friendly digital helper** — "a virtual helper, cool and cute character… can make the user experience smoother" (§5, *Create a digital helper*). | One recurring helper character (**Byte**, a small robot) who appears in empty states, the mentor sheet, and celebrations — never as a nag. |
| P9 | **Constant feedback and reward** — "add progress tracking elements and proofs of achievement" (§5, *Provide constant feedback and reward*). | Progress rings, check marks, a celebration on success. Rewards are informational, never streaks or loss-aversion. |
| P10 | **Intuitive, familiar patterns** — "implement general and familiar design patterns"; "your youngest users might not be able to read" (§5, *Make it as intuitive as possible*). | Standard back/next/tab patterns; icon + text labels; read-aloud hooks; picture-first Explorer flows. |

---

## 2. Audience & jobs

Two personas drive every screen decision.

**Alex — 9, Builder.** Reads fluently, types slowly but deliberately, plays games on a
tablet and a laptop, wants to "make a real game". Has seen enough apps to expect a
back button and a save state. Gets frustrated by unexplained errors; will abandon a
screen that shows a wall of red text. Wants to show a finished thing to a parent.

**Sam — 6–7, Explorer.** Recognises letters, reads short words, cannot reliably read a
sentence. Uses a tablet with thumbs. Cannot type code and should not have to. Needs
one big choice at a time, pictures, and immediate cause-and-effect ("I tapped red, the
world turned red"). Gets bored in under a minute without feedback.

Jobs per screen:

| Screen | Alex (Builder) needs | Sam (Explorer) needs |
| --- | --- | --- |
| Launch | Recognise their name+avatar fast; see which tier they are | Pick a picture; no reading required |
| Home | One obvious next step; resume last project | Same, with giant tiles and ≤4 words per tile |
| Learn | Scan titles, see duration/tier, open a lesson | See a picture card; tap to play |
| Lesson | Read technical prose, run the starter | Hear/watch it; tap "Try This Now" |
| Challenges | Understand the goal, check code, use hints one at a time | A picture goal and a "Check" button; hints read aloud |
| Studio | Code editor, versions, agent diffs | Block-style builder, hide code by default |
| Parent | n/a (adult) | n/a (adult) |

---

## 3. Current-state audit

Verified against the code at `c920453` (v1.3.0). "Today" values are real
classes/props, not impressions. The palette is calm and competent — the problem is
*scale and framing*, not taste.

### 3.1 Global shell — `apps/web/src/components/AppShell.tsx`

- Four child destinations (`Learn`, `Play`, `Make`, `Trophies`) plus a **My stuff**
  sheet and the account chip; the article's "avoid unnecessary complexity" (P6)
  argues for three child destinations, with Trophies kept as a returning place.
- Nav links are `px-3 py-2 text-sm` ≈ 36 px tall — below the 48 px Explorer target (P2).
- Tier is shown twice (sub-label and badge) and truncated at `max-w-[9rem]`.
- Footer copy is adult-facing ("runs on your family's home server").
- `theme` labels are hidden below `sm`, leaving three unlabeled icon buttons.

### 3.2 `/` Launch — `apps/web/src/pages/Launch.tsx`

- `/` is the front door, not a profile picker. It renders one of three screens from
  the server's onboarding state (`GET /api/config`): `LoginScreen` (a username +
  password form for kids and grown-ups, with a "Forgot your password?" path),
  `SetupWizard` (first run: create the one parent account), or `MigrationScreen`
  (a legacy PIN install upgrading to accounts).
- `/join` and `/join/:code` are the invite landing pages; `/reset/:token` is the
  password-reset form. All three are public and outside the app shell.
- The sign-in card is `max-w-md`, inputs `h-14 text-lg`, with Byte, a "Welcome
  back" badge, and a read-aloud button. There is no profile tile and no PIN gate.

### 3.3 `/home` — `apps/web/src/pages/Home.tsx`

- Three equal destination cards → no single recommended next action.
- Descriptions are `text-sm` (14 px) — under the proposed 18–20 px floor.
- Daily-AI card: `Progress` turns **`bg-destructive`** at 100 % (`Progress.tsx`
  line 25), so "you used your help" is rendered as an error state. That is a guilt
  signal (P9, §11 guardrails).
- "Tip for today" is a static paragraph; no resume-last-project affordance.
- A **"Continue your path"** card now sits directly under the hero: the current
  lesson (first not opened, else the last), its mission count, and two actions —
  **Lesson** and **Play: <primary mission>** — so the next step of the path is one
  tap from home.

### 3.4 `/learn` — `apps/web/src/pages/Learn.tsx`

- `xl:grid-cols-3` of cards with `line-clamp-3 text-sm` summaries and `text-xs` badges.
- Tier filter is a Radix `Select` (`h-11`, 44 px) whose options are
  "All tiers / Explorer / Builder / Bonuses" — "Bonuses" is internal vocabulary
  (`tier === "both"`).
- No progress indicator: nothing shows which lessons were opened or finished.
- The whole card is a `<Link>`; the only affordance is the "Open lesson" text.

### 3.5 `/learn/:slug` — `apps/web/src/pages/LessonDetail.tsx`

- `.prose-kidlab` sets body at **15 px**, inline code at 13 px, code blocks at 13 px
  (`apps/web/src/index.css`), below the proposed floor.
- The page opens with a **three-step path strip** (`Your lesson path`): Step 1 Learn
  (marked done — this page), Step 2 Play (one primary mission plus a "More missions"
  list), Step 3 Make (one primary "Try This Now" / "Open in Studio" plus a small
  "Another way: …" row). Exactly one primary action per step; the header no longer
  repeats them (it used to show two competing Make buttons). The strip is
  `md:grid-cols-3`, stacked on tablet/phone, and the mobile sticky bar repeats one
  Play and one Make action.
- Back link is `text-sm` at ~20 px tall.
- Video is either a local `<video>` or a YouTube iframe; the local path is printed as
  raw text under the player ("Local video from your home server: /media/…").

### 3.6 `/challenges` — `apps/web/src/pages/Challenges.tsx`

- Completion comes from the server (`GET /api/challenges` includes `completed` for
  the session profile) and is shown as a `text-xs` "Done" label.
- `line-clamp-3 text-sm` summaries again.
- "Start challenge" / "Play again" is `text-sm font-bold text-primary` inside the card.

### 3.7 `/challenges/:slug` — `apps/web/src/pages/ChallengeDetail.tsx`

- Code challenges use a fixed `h-[68vh]` editor + preview workspace and a `320px`
  mission sidebar: on a 768 px tablet the editor gets ~400 px. The six no-typing
  kinds replace the editor with a dedicated player: `RuleWorld`, `ChoicePuzzle`,
  `TurtlePuzzle`, `BuilderPuzzle`, `SequencePuzzle`, `HtmlBoxPuzzle`.
- "Check" is a default button (`h-11`, 44 px); the primary action of the screen is
  visually equal to "Reset code".
- Check results are `text-sm` list rows; the pass/fail icon is colour + shape (good),
  but the detail line is `text-xs`.
- Hint reveal is a button that *grows the list*; there is no "I'm stuck" escalation
  beyond hints.
- The mission text is Markdown at 15 px.
- After a pass, a code challenge shows an inline "Keep building" card action that
  opens a Studio project made from the learner's own code, so the work continues
  instead of restarting from the starter. Studio shows "From challenge: <title>"
  (and "From lesson: <title>") with a working back-link.

### 3.8 `/studio` — `apps/web/src/pages/Studio.tsx`

- Template cards are good; the "Create" button is `h-11`.
- Delete is a `size-9` (36 px) ghost icon — below target, and adjacent to "Open".
- The project card prints `{project.template}` raw, so kids see `lesson:how-apps-work`
  or `canvas-arcade` — internal ids leaking as visible copy.
- No empty-state illustration or next step beyond one line of text.

### 3.9 `/studio/:id` — `apps/web/src/pages/StudioEditor.tsx`

- Header packs title input (`h-9`), mode tabs, save state, Save version (`size="sm"`,
  `h-9`), Time Machine (`h-9`), Mentor (`size="sm"`) into one wrapping row; at 360 px
  the mode tab labels disappear (`hidden sm:inline`) leaving three unlabeled icons.
- CodeMirror is **13.5 px** (`CodeEditor.tsx` line 68) and the console **12.5 px**
  (`ConsolePanel.tsx` line 49). That is a developer tool's density, not a 9-year-old's.
- The Explorer tab exists (good, INV-12) but is one of three equally-weighted modes;
  the tier does not select the default mode.
- Agent diff `<pre>` is `text-[12px]` inside a scroll box; the approval checkbox is
  `size-5` (20 px).
- Console has no filtering, no "clear on run" affordance beyond the tiny Clear button
  (`px-2 py-1 text-[11px]` ≈ 24 px).

### 3.10 `/parent` — `apps/web/src/pages/Parent.tsx`

- The grown-ups area opens only for the parent session (`RequireParent`,
  `account.role === "parent"`). There is no PIN gate and no PIN form.
- `PageHeading` "Manage KidLab" + the family stats card, then six tabs: Kids, Stats,
  Invites, Lessons, Mentor logs, Settings. Tabs wrap (`h-auto flex-wrap`) on mobile
  and the triggers are ≈ 36 px, below the 44 px floor.
- Settings uses dialogs (`SettingsDialogs.tsx`) for the AI provider, email/SMTP and
  server settings; secrets show as "set"/"not set", never as values.
- Settings copy is adult and accurate; the limit input placeholder says `20` while the
  real default is `50` (`SettingsTab.tsx` `useState("20")`,
  `ProfilesTab.tsx` `dailyAiLimit: "20"`) — a copy inconsistency, not a security issue.
- The header menu offers **View as Explorer** / **View as Builder**, which starts a
  hidden preview profile for the real kid UI (`/api/parent/preview`).

### 3.11 `/scoreboard` — `apps/web/src/pages/Scoreboard.tsx`

- "Trophies": a window switch (This week / This month / All time), a champion banner
  "Last week's champion", a "Family board" with ranks/avatars/points, a per-day story
  timeline, and a "Badge shelf" with earned/locked badges and a next-badge hint.
- Read-aloud buttons are present on the timeline and badge shelf; the champion crown
  is decorative and labelled.
- Loads three endpoints in parallel (`/api/scoreboard`, `/timeline`, `/badges`); a
  parent account gets `403 profile_required`, and a kid sees only their own row when
  the parent turns the leaderboard off.

### 3.12 Cross-cutting findings

| Finding | Evidence | Impact |
| --- | --- | --- |
| Muted, blue-grey palette + slate-950 consoles + oneDark editor | `index.css` tokens; `ConsolePanel` `bg-slate-950`; `CodeEditor` `oneDark` | Reads as an adult dev tool (P7 wants more colour) |
| 44 px is the de-facto max target, 36 px common | `touch-target` 44 px; `size="sm"` 36 px; nav 36 px | Misses the 48 px Explorer target (P2) |
| Body text 13–15 px in the densest surfaces | prose 15 px, CodeMirror 13.5 px, console 12.5 px, diffs 12 px | Hard for the target age (P7) |
| No read-aloud, no icon-only fallback | no `aria-live` narration, no TTS | Blocks non-readers (P10) |
| Colour used as a lone signal in a few places | `Progress` red-at-100 %; done badge green only in list | P4/P9 |
| Internal vocabulary surfaced | "Bonuses", `template` ids, "Daily AI coach" | Confusing for a child |
| No single next action on Home | three equal cards | Decision fatigue (P6) |

---

## 4. Design language

### 4.1 Colour tokens

Semantic tokens stay namespaced so existing `hsl(var(--…))` classes keep working. The
refresh replaces the *values* and adds a kid-accent ramp that is decoration-only.
**Every ratio below is for the stated pair; verify with a contrast checker before
merge** (targets: 4.5:1 body text, 3:1 large text/UI borders).

Light theme (default):

| Token | CSS var | Hex | Use | Contrast |
| --- | --- | --- | --- | --- |
| `bg` | `--background` | `#FBFAFF` | App background | — |
| `surface` | `--card` | `#FFFFFF` | Cards, sheets | — |
| `ink` | `--foreground` | `#131A2A` | Primary text | 16.1:1 on `bg` |
| `ink-muted` | `--muted-foreground` | `#5B6478` | Secondary text | 5.9:1 on `bg` |
| `border` | `--border` | `#E3E0F0` | Hairlines | 1.2:1 (decorative) |
| `brand` | `--primary` | `#5B4BE0` | Primary action, links | 6.0:1 on white |
| `brand-ink` | `--primary-foreground` | `#FFFFFF` | Text on brand | 6.0:1 |
| `brand-strong` | (new) `--primary-strong` | `#4536C4` | Pressed/hover | 8.1:1 on white |
| `brand-soft` | `--secondary` | `#EDEAFF` | Selected chip, tints | 6.0:1 ink on it |
| `success` | `--success` | `#146C43` | Pass, saved | 6.4:1 on white |
| `success-soft` | (new) | `#DFF5E8` | Success banner bg | 5.8:1 ink on it |
| `warning` | `--warning` | `#8A5300` | Caution text/icons | 6.2:1 on white |
| `warning-fill` | (new) | `#F5A524` | Warning badges | 8.9:1 with `#2B1B00` |
| `danger` | `--destructive` | `#B3261E` | Errors, delete | 6.5:1 on white |
| `danger-soft` | (new) | `#FDE3E1` | Error banner bg | 5.2:1 ink on it |
| `focus` | `--ring` | `#5B4BE0` | 2 px ring + 2 px offset | 6.0:1 |

Kid accent ramp — **fills and illustration only, always paired with an icon or label**,
never the sole carrier of meaning:

| Name | Hex | Tailwind token | Typical use |
| --- | --- | --- | --- |
| coral | `#FF7A45` | `accent-coral` | Explorer primary fill, avatar ring |
| sunshine | `#FFC53D` | `accent-sunshine` | Rewards, coins, highlights |
| mint | `#3DDC97` | `accent-mint` | "Done" fills, growth |
| sky | `#4CC9F0` | `accent-sky` | Learn/lessons |
| grape | `#7C5CFF` | `accent-grape` | Studio/make |
| bubblegum | `#FF5CA8` | `accent-bubblegum` | Challenges/play |

Each accent pair: `*-soft` at 12 % tint for backgrounds (`bg-accent-sky/12`) with
`text-ink`. Text on an accent fill must be `#1B1206` (ink-on-warm) or `#0B1020`
(ink-on-cool), not white — white fails 4.5:1 on sunshine/mint/sky.

Dark theme:

| Token | Hex | Notes |
| --- | --- | --- |
| `bg` | `#0E1220` | |
| `surface` | `#161C2E` | |
| `ink` | `#EEF1F8` | 14.9:1 on `bg` |
| `ink-muted` | `#A6AEC2` | 7.8:1 on `bg` |
| `border` | `#2A3350` | |
| `brand` | `#8B7CFF` | 7.3:1 on `bg`; `brand-ink` `#141031` |
| `success` | `#4ADE80` | `success-ink` `#052E16` |
| `warning` | `#FBBF24` | `warning-ink` `#2B1B00` |
| `danger` | `#F87171` | `danger-ink` `#2A0A0A` |

Rules:

- Theme follows `ThemeProvider` (light / dark / system) — keep the three-way control.
- Never use a kid accent as the *only* difference between states. Pass/fail always has
  an icon (`Check` / `X`) plus text.
- The editor and console stop being `slate-950` by default: the console becomes
  `surface` with `ink` text in light mode and `#0B1020` in dark mode, retaining
  level colours (`log` ink, `info` sky, `warn` warning, `error` danger) tuned for both.

### 4.2 Typography

System stack only (INV-7 forbids external fonts):

```css
font-sans: ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
font-mono: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
```

Scale (rem / px), with Explorer and Builder floors:

| Role | Tailwind | Size | Line height | Explorer | Builder |
| --- | --- | --- | --- | --- | --- |
| Display | `text-5xl` | 3rem / 48px | 1.05 | — | hero only |
| H1 | `text-4xl` | 2.25rem / 36px | 1.15 | 2.5rem / 40px | 2.25rem |
| H2 | `text-3xl` | 1.875rem / 30px | 1.2 | 2rem / 32px | 1.875rem |
| H3 | `text-xl` | 1.25rem / 20px | 1.3 | 1.5rem / 24px | 1.25rem |
| Body | — | **1.25rem / 20px** | 1.6 | 20px | **1.125rem / 18px** |
| Caption/meta | — | 0.875rem / 14px | 1.4 | 1rem / 16px | 0.875rem |
| Code (inline) | — | 0.95em | 1.5 | hidden by default | 0.95em |
| Code (editor) | — | **1rem / 16px** | 1.6 | 1.125rem read-only | 1rem |
| Console | — | **0.9375rem / 15px** | 1.55 | 1rem | 15px |

**Deviation note.** The article recommends 14 pt (~18.7 px) for younger children and
12 pt (16 px) for older. We set 20 px for Explorer and 18 px for Builder: at or above
the article on both counts, because screen viewing distance varies and the densest
surfaces (code, console) need headroom. We do not use the named infant fonts
(Sassoon Primary, Gill Sans Infant) because they cannot be bundled without violating
INV-7; `ui-rounded` is the closest system family.

Weights: 400 body, 600 labels/buttons, 700 headings, 800–900 display. Never below 400.
Letter-spacing: `-0.01em` on ≥30 px, `0` elsewhere. Max measure 68ch.

### 4.3 Spacing, radius, elevation

- **Spacing** — 4 px base: `1=4, 2=8, 3=12, 4=16, 6=24, 8=32, 12=48, 16=64`.
  Section rhythm: 32 px between blocks (24 px on mobile), 16 px card padding on
  mobile / 24 px on desktop.
- **Radius** — `--radius: 0.875rem` (14 px). Controls `rounded-lg` = 10 px, cards
  `rounded-2xl` = 18 px, sheets `rounded-3xl` = 24 px, pills `rounded-full`.
  Explorer controls get `rounded-2xl` for a chunkier feel.
- **Elevation** — three levels only:
  - `e1` resting card: `0 1px 2px hsl(230 40% 12% / .06)`
  - `e2` raised/hover: `0 12px 32px -16px hsl(230 40% 12% / .28)` (today's `shadow-soft`)
  - `e3` dialog/sheet: `0 24px 64px -24px hsl(230 40% 12% / .40)`
- **Grid** — 12-col max width `1280px`, gutters 16 px (360) / 24 px (768) / 32 px (1280).

### 4.4 Iconography & illustration

- **Icons** — Lucide only (already a dependency). 20 px (`size-5`) default, 24 px
  (`size-6`) Explorer, 2 px stroke, `currentColor`. Every icon that is the only content
  of a button carries an accessible label.
- **Helper character — Byte** — one small robot, drawn as inline SVG (three shapes +
  two eyes), react to state: `idle` (empty), `cheer` (success), `think` (loading),
  `oops` (error, never scary). Replaces emoji-as-UI where state matters; emoji stays
  for avatars and template tiles.
- **Illustration** — flat, 2-tone (accent + `brand-soft`), rounded caps, no gradients
  heavier than 12 %. Empty states get a 96–128 px spot illustration, not a full scene.
- **Artwork library (1.5.x)** — `apps/web/src/assets/{illustrations,mascot,icons}`.
  Two room backgrounds per tier (day/night, 1344×756 WebP), three 512 px mascot
  poses (`robot-hi`, `robot-smile`, `robot-happy`) and eight 256 px artefact icons
  (`beaker`, `magnifier`, `medal`, `lightbulb`, `rocket`, `palette`, `notebook`,
  `gem`). All are transparent WebP, so no grey plates appear in the UI; the gold
  icons sit on a `bg-card` medallion with an accent ring. The launch backdrop
  uses the last signed-in tier and a ≥65 % theme scrim (eager); Home shows the
  tier room as a hero strip. Backgrounds load only on Launch and Home; all other
  artwork is `loading="lazy"`. Day art is never used in dark mode.
- **Avatar** — emoji is fine (already `profiles.avatar`, `AVATARS` in `ProfilesTab`);
  framed in a 4 px accent ring by tier. No photo upload (no storage surface for it).

### 4.5 Motion

| Motion | Duration | Easing | Notes |
| --- | --- | --- | --- |
| Hover / colour | 120 ms | `ease-out` | |
| Press | 90 ms | `ease-out` | `scale(0.98)` |
| Enter (fade+rise) | 200 ms | `cubic-bezier(.2,.8,.2,1)` | existing `fade-in` |
| Celebration (pop) | 220 ms | `cubic-bezier(.2,.9,.3,1.2)` | existing `pop` |
| Sheet / drawer | 240 ms | `ease-out` | slide from edge |
| Progress fill | 300 ms | `ease-out` | |

Rules: nothing loops except a loading spinner; no parallax; no motion that moves more
than 24 px; `@media (prefers-reduced-motion: reduce)` collapses all durations to 1 ms
and removes transforms (keep opacity). Add a visible **Reduce motion** switch in
Parent → Settings that sets `data-motion="reduced"` on `<html>` so it works even when
the OS setting is unchanged.

### 4.6 Sound (optional, default muted) — implemented

- Default **off**. The speaker icon in the header is the only sound switch; it
  persists the choice in `localStorage` (`kidlab.sound`), default `"off"`.
- When on: success chime ≤400 ms, soft click ≤60 ms, no background music, no voice.
- Never autoplay (guardrails). Sound never carries information that text does not.
- Implemented by `apps/web/src/lib/storage.ts` (`getSoundEnabled`/`setSoundEnabled`)
  and `AppShell`'s `SoundToggle`. Templates see `KIDLAB.soundOn` and the
  `KIDLAB.tone()/beep()/chord()` helpers injected by `SandboxPreview`.

---

## 5. Layout & navigation

### 5.1 Destinations

Four primary destinations for a child. Trophies is a destination because the family
board is a place a kid returns to, not a settings page. Keep it last so
Learn/Play/Make stay the first choice.

| Order | Label | Route | Accent | Icon |
| --- | --- | --- | --- | --- |
| 1 | **Learn** | `/learn` | sky | `BookOpen` |
| 2 | **Play** | `/challenges` | bubblegum | `Swords` |
| 3 | **Make** | `/studio` | grape | `Wand2` |
| 4 | **Trophies** | `/scoreboard` | sunshine | `Trophy` |

`Home` becomes the *landing state* of a persistent **My stuff** surface rather than a
fourth tab. **My stuff** is a header affordance (avatar + name) opening a sheet with:
continue-last-project, my projects, my badges, log out, and — for a parent — the
Grown-ups area and **View as Explorer/Builder**. This satisfies "three primary
destinations" while keeping everything reachable.

Header (desktop): logo · Learn · Play · Make · spacer · theme · My stuff chip.
Header (≤768): logo · three icon+label tabs in a bottom bar instead of the top nav
(thumb zone). Parent moves into My stuff, not the top bar.

### 5.2 Breadcrumbs

Max depth two, always text + back chevron, 48 px tall:

```
Learn  ›  How Apps Actually Work
Play   ›  Count Your Bounces
Make   ›  My Rocket Game
```

A crumb is a link; the last crumb is plain text with `aria-current="page"`. No
three-level breadcrumbs — the studio is a leaf.

### 5.3 Account menu

- Persistent chip in the header: avatar, first name, tier dot.
- Opens a sheet with large rows (≥64 px): My badges, Log out, and — for the parent
  account — Grown-ups (`/parent`) and View as Explorer / View as Builder.
- There is no profile switching without signing in: each kid has their own account.
  Logging out returns to `/`.
- While previewing, the header shows a clear **Exit preview** row and returns to
  `/parent`.
- The tier dot is **not** the only signal: the row shows the word "Explorer"/"Builder".

### 5.4 Split-pane behaviour

| Width | Studio / Challenge workspace | Nav |
| --- | --- | --- |
| 360–767 | One pane at a time, segmented control `Code · Preview · Console`; no resizer; toolbar wraps to two rows | Bottom tab bar, 56 px + safe area |
| 768–1023 | Editor + preview stacked 55/45 vertically; console collapsible 160 px; resizer hidden | Bottom bar or rail |
| 1024–1279 | Side-by-side, default 52/48, resizer enabled, clamp 32–68 | Top nav |
| ≥1280 | Side-by-side, default 55/45, max content 1280 px centred | Top nav |

Rules: no horizontal scroll anywhere (`overflow-x: clip` on `body`); the resizer is
keyboard-operable (Arrow keys, ±4 %, `aria-valuenow`); panels never collapse below
280 px; the console is reachable in one tap from every pane.

### 5.5 Touch targets & thumb zones

- Minimum **48×48 px** in Explorer, **44×44** in Builder; 8 px minimum gap between
  adjacent targets.
- Primary actions on mobile sit in the bottom 30 % of the viewport (thumb zone) or in a
  sticky bottom bar; never top-right only.
- Destructive actions are never within 16 px of a primary action (today: Studio delete
  icon sits beside Open — fix by moving delete into an overflow menu).
- All controls must be usable with a fat finger: no <24 px icon-only buttons.

---

## 6. Component specs

Every component lists anatomy, states, and the **kid-mode** variant. Sizes are
height × padding; "kid" = Explorer variant.

### 6.1 Button — `apps/web/src/components/ui/button.tsx`

- **Anatomy:** optional leading icon (20/24 px) · label · optional trailing icon.
- **Variants:** `primary` (brand fill), `secondary` (brand-soft fill, ink text),
  `ghost` (transparent, hover tint), `danger` (danger fill), `link`.
- **Sizes:** `sm` 40 px (Builder secondary only), `md` **48 px** default,
  `lg` 56 px, `kid` **64 px** with 20 px label, `icon` 48×48.
- **States:** rest, hover (+6 % lightness), active (`scale .98`, 90 ms), focus
  (2 px ring, 2 px offset), disabled (40 % opacity, no pointer), loading (spinner
  replaces leading icon, label stays).
- **Kid mode:** `size="kid"`, icon 24 px, label 20 px, radius 16 px, full-width when
  it is the screen's single primary action.
- **Rules:** one `primary` per screen region; never two primaries side by side; label
  is a verb ("Check my code", not "Submit").

### 6.2 Card

- **Anatomy:** media/icon slot · title · one-line description · action row.
- **States:** rest (`e1`), hover (`e2`, 2 px lift only when the whole card is a link),
  selected (2 px brand border + `brand-soft` tint), disabled.
- **Kid mode:** icon 56 px in a 72 px tile, title 24 px, description ≤ 8 words, action
  is a full-width `kid` button. Never more than 2 cards per row on mobile.

### 6.3 Badge

- **Anatomy:** optional icon (14/16 px) + 1–2 words.
- **Variants:** `neutral`, `brand`, `success`, `warning`, `danger`, and one per kid
  accent. Height 24 px (Builder) / 28 px (Explorer), `text-xs`/`text-sm`, radius full.
- **Rule:** a badge never replaces a sentence; pair with a label when it encodes state
  ("Done" + check icon).

### 6.4 Progress ring / bar

- **Bar:** height 10 px (Builder) / 12 px (Explorer), track `--muted`, fill `brand`
  (never `danger` for "used up" — use `warning-fill` at 100 %), rounded, `aria-valuenow`.
- **Ring:** 72–96 px, 8 px stroke, centre label (`3/6`), used for lesson progress and
  daily mentor budget.
- **States:** determinate only; indeterminate spinner is a separate component.
- **Copy:** "8 of 50 hints left" not "42 used". Never red for exhaustion.

### 6.5 Tabs

- **Anatomy:** horizontal list, active pill (`surface` on `muted`), optional icon.
- **States:** rest (muted text), hover, active (ink + `e1`), focus ring, disabled.
- **Kid mode:** icon + label, 56 px tall, equal widths, max 4 tabs; if more, use a
  select.
- **Rule:** tabs switch views in place; navigation between routes uses links, not tabs.

### 6.6 Dialog

- **Anatomy:** title · description · body · footer (secondary left, primary right,
  stacked on mobile).
- **States:** open (overlay `#0B1020/60`, `e3`, pop-in 220 ms), closing, focus trapped.
- **Kid mode:** max width 420 px, title 24 px, body 18 px, primary button `kid` size,
  one decision. Destructive dialogs repeat the object's name and say what is lost
  ("This deletes *My Rocket Game* and its saved versions").

### 6.7 Toast / celebration

- **Toast:** bottom-centre on mobile, bottom-right on desktop; icon + title + one line;
  auto-dismiss 5.2 s; `role="status"`; never blocks.
- **Celebration:** full-width success banner with Byte `cheer`, the achievement named,
  and exactly one next action ("Try another challenge"). Confetti is a single 600 ms
  burst, disabled under reduced motion. No sounds unless sound is on.

### 6.8 Empty / error / loading

- **Empty:** spot illustration (96 px) · title · one sentence · one action. Explorer:
  illustration 128 px, title 24 px, action `kid`.
- **Error:** Byte `oops` (never a red face) · plain-language title · what to do next ·
  "Try again" (retry) and, where useful, "Back". No raw error strings; the technical
  message goes behind a "Details" disclosure.
- **Loading:** skeleton blocks for content, spinner + label for actions. Skeletons match
  final layout to avoid reflow. `aria-busy` on the region.

### 6.9 Slider

- Track 12 px, filled `brand`, thumb **28 px** (Builder 24 px), focus ring, value shown
  as a number chip above the thumb (`Speed: 5`). Keyboard: ←/→ step, Home/End.
- Kid mode: thumb 32 px, ± buttons on each side (44 px) so a drag is optional.

### 6.10 Colour picker

- Grid of 12 swatches, 56 px (Explorer 64 px), each a button with `aria-pressed` and a
  name ("Mint", "Sunshine") visible under the swatch. Never a native colour input as the
  only control. Selected = 3 px ink ring + check icon (not colour alone).

### 6.11 Avatar picker

- Grid of emoji tiles 64 px (Explorer 72 px), 6 per row on mobile, 8 on desktop.
- Selected = brand ring + check. Each tile has an `aria-label` (the emoji's name) so a
  screen reader is not read a codepoint.

### 6.12 Mentor panel — `apps/web/src/components/MentorDrawer.tsx`

- **Anatomy:** header ("Ask Byte" + provider badge) · four mode chips · answer area ·
  usage footer (`n of limit left today`).
- **States:** idle (helper + prompt), thinking (Byte `think`, skeleton lines), answered,
  capped (429 → calm copy, no red, "Hints reset tomorrow; keep experimenting").
- **Kid mode:** chips are 64 px rows with 24 px icons and 18 px labels; answer text
  18 px; the mode labels become "What does this do?", "Why didn't it work?",
  "Give me a clue", "Challenge me".
- **Rules:** the sheet covers the right 400 px on desktop and the full screen on mobile;
  focus returns to the trigger on close; never auto-sends.

### 6.13 Console drawer — `apps/web/src/components/ConsolePanel.tsx`

- **Anatomy:** header (icon + "Console" + count + clear) · scroll area · empty hint.
- **States:** empty, has entries, error entries (icon + text, not colour only).
- **Kid mode:** collapsible bottom drawer with a handle, 15–16 px mono, level icons,
  a "Clear" button 44 px tall, and a friendly empty line ("Your messages will show up
  here."). Auto-opens on the first error with a one-line explanation.

### 6.14 Editor toolbar — `apps/web/src/components/CodeEditor.tsx`

- **Anatomy:** file tabs (HTML/CSS/JS) · optional run/format · read-only badge.
- **States:** active tab, dirty (dot), read-only.
- **Kid mode:** default tab is the file the lesson is about; font 18 px; tabs 48 px
  tall; a "Show me the code" toggle in Explorer reveals this read-only.
- Editor chrome switches from `oneDark` to a light token theme in light mode with
  matching syntax colours; dark mode keeps a dark theme with the new palette.

### 6.15 Diff-review chunk — `apps/web/src/components/AgentWorkflow.tsx`

- **Anatomy:** checkbox (48 px hit area) · file badge · summary · unified diff block.
- **States:** unapproved, approved (success border + check), applying, applied.
- **Kid mode:** one chunk per card, plain-language summary above the diff, diff font
  15 px, additions `success-soft` background, deletions `danger-soft`, max height 240 px
  with "Show all" expand. Checkbox is a full-row tap target, not a 20 px box.

### 6.16 Template builder — `apps/web/src/components/TemplateBuilder.tsx`

- **Anatomy:** header ("Make it your own" + Start over + Show code) · one card per
  `KnobSpec` (choice swatches / slider / toggle) · a one-line safety note.
- **States:** no-schema (friendly "This project doesn't have any settings. Open
  Builder to change the code."), snapshotting, ready, error.
- **Kid mode:** controls are ≥64 px, identical to the old Explorer panel. A template
  with no `knobs` shows the no-schema card and never another template's controls.
  The first change saves a "Before make-it-your-own" Time Machine version; if that
  save fails the code is not replaced.

---

## 7. Explorer vs Builder adaptations

| Dimension | Explorer (≈6–8) | Builder (≈9–11) |
| --- | --- | --- |
| Default studio mode | **Template builder** (guided controls) | **Builder** (code editor) |
| Controls | 64 px primary, 48 px minimum, icon + label | 48 px, icon optional if label present |
| Navigation | 3 bottom tabs, icon 24 px + word | 3 top tabs, icon 20 px + word |
| Decisions per screen | 1 | 2–3 |
| Code visibility | hidden; "Show me the code" is read-only | visible, editable |
| Copy | ≤ 8-word sentences, present tense, no jargon | one-line definitions allowed ("a *loop* repeats") |
| Read-aloud | every heading and body block has a speaker button | speaker on lesson body only |
| Errors | "Hmm, that didn't work. Try the blue button." | "ReferenceError on line 7 — is `score` created?" |
| Progress | pictures + big ring, "3 of 6" | ring + list with checkmarks |
| Colour | full accent ramp | accents on actions only |
| Mentor | 2 modes by default (clue, why) | 4 modes |

**Read-aloud hook.** Use the Web Speech API (`speechSynthesis`) behind a
`useReadAloud()` hook: button per block, `lang="en-US"`, stop on navigation, respect
the sound-off default but allow speech independently (speech is an accessibility
feature, not "sound"). No external TTS service (INV-7).

**Vocabulary.** Ship a plain-language glossary (reuse the `GLOSSARY` in
`apps/api/src/lib/mentor.ts` as the seed) with one-line definitions:
*code, loop, bug, function, variable, prompt, agent, diff, test*.

**Tier switching.** A parent can change tier in Parent → Profiles; the app re-renders
with the new defaults without data migration. Never gate a feature by tier (INV-12).

---

## 8. Page-by-page redesign

Each page has **one goal**. Wireframes are descriptive, mobile-first.

### 8.1 `/` Launch — goal: *get the right person signed in*

The front door is a login, not a profile picker. One form serves kids and
grown-ups; the server decides what is shown.

```
┌──────────────────────────────────────────┐
│ 🧪 KidLab                       [theme]  │
│                                          │
│                (Byte)                    │
│           [ Welcome back ]               │
│            Log in to KidLab              │
│   Everyone logs in here — kids and grown-ups.  🔊│
│  ┌────────────────────────────────────┐  │
│  │ Username                           │  │
│  │ [ e.g. robin                     ] │  │
│  │ Password                           │  │
│  │ [ Your password                  ] │  │
│  │ [            Log in            ]   │  │
│  │ Forgot your password?              │  │
│  └────────────────────────────────────┘  │
│  New here? Ask a grown-up for an invite. │
│  Your work stays on this home computer.  │
└──────────────────────────────────────────┘
```

- Keep the `max-w-md` card, 56 px inputs and 17 px helper text; they are already
  readable. Add the read-aloud control next to the heading, not buried.
- **Three states replace three old screens.** `needsSetup` → the setup wizard
  ("Make the grown-ups account", parent password + confirmation + live policy
  lesson). `needsMigration` → the legacy upgrade screen (old PIN once, then a
  parent password). Otherwise → login.
- **`/join/:code`** previews the invite (name/avatar/tier) and asks for a username
  and password; `/join` lets a kid type the code. **`/reset/:token`** asks for a
  new password. Both stay outside the app shell and use the same card.
- The "Forgot your password?" path always shows the same "check your email"
  message whether or not the account exists (P4 honesty without enumeration).
- No profile tiles, no PIN lock icon, no "who's playing?" heading.

### 8.2 `/home` — goal: *start the next thing*

```
Hi Alex!  [avatar]
┌──────────────────────────────────────────┐
│ ▶ Keep building: My Rocket Game   [Open] │
└──────────────────────────────────────────┘
┌──────────────────────────────────────────┐
│ Continue your path: Rules All Around You │
│ 3 missions · then a Make project         │
│ [Lesson]  [Play: Cat, Mouse and Cheese]  │
└──────────────────────────────────────────┘
[ Learn ]   [ Play ]   [ Make ]     ← 3 big tiles
┌──────────────────────────────────────────┐
│ Hints left today  ●●●●●○○○○○  32 of 50   │
└──────────────────────────────────────────┘
```

- **Resume card first** when a project exists (from `GET /profiles/:id/projects`,
  newest `updatedAt`); otherwise the three tiles lead.
- Tiles 160 px tall with icon 56 px + one line; no third "tip" block competing.
- Mentor budget is a neutral ring/bar, `warning-fill` at 100 %, copy "32 of 50 hints
  left" — never red (fixes `Progress` `bg-destructive`).
- Remove the greeting's dependency on time-of-day for testability? Keep it; it is warm.

### 8.3 `/learn` — goal: *pick a lesson*

- 2 columns at ≥768, 1 at 360; card: accent tile 56 px, title 20–24 px, one-line
  summary, tier chip, progress check.
- Replace "Bonuses" with **"All levels"** / "For everyone".
- Add a per-lesson progress check from `/api/progress` (server-side, follows the
  account across devices).
- Add a read-aloud button per card in Explorer (reads title + summary).

### 8.4 `/learn/:slug` — goal: *understand, then try it*

- Header: breadcrumb · title · summary · **one** primary "Try This Now" (`kid`/`lg`).
  Remove the duplicate in the aside; the aside becomes "What you'll build" with the
  starter's title and a preview thumbnail.
- Body 18–20 px; code blocks 15–16 px; the raw media path line is removed.
- Add a "Read aloud" control and a sticky "Try This Now" bar on mobile.
- **Try This Now** creates a project (`template: lesson:<slug>`) and opens
  `/studio/:id` in Explorer or Builder mode by tier. Show a 600 ms "Building your
  starter…" state with Byte, then navigate.

### 8.5 `/challenges` — goal: *pick a puzzle*

- Card grid like Learn, accent bubblegum, with a big pass/fail stamp.
- Show "Done" from `/api/challenges` (`completed`) — server-side, so it follows the
  profile across devices.
- Filter chips instead of a Select: `All · Explorer · Builder`, 48 px pills.

### 8.6 `/challenges/:slug` — goal: *make the checks pass*

```
[‹ Play]  Count Your Bounces        [Check my code →]
┌───────────────┬──────────────────────────┐
│ Your mission  │  Code | Preview | Console│
│ (3 short      │  ┌────────────────────┐  │
│  bullet steps)│  │                    │  │
│               │  │   editor           │  │
│ Hints (0/3)   │  │                    │  │
│ [Need a clue] │  └────────────────────┘  │
│               │  Checks: ✅ ⬜ ⬜          │
└───────────────┴──────────────────────────┘
```

- Mission becomes a numbered 3-step checklist, not prose; each step ≤ 10 words.
- **One player per kind.** `code` keeps the editor + preview; `ruleworld`,
  `choice`, `turtle`, `builder`, `sequence` and `htmllab` swap the editor pane for
  their dedicated player (rule chips, choice cards, command blocks, drag objects,
  order rows, page boxes) and still show the same mission, hints and checks.
  Players keep 48 px targets and never require typing.
- Sticky bottom "Check my code" (56–64 px) on mobile; secondary "Reset" moves into an
  overflow menu (it is destructive).
- Check results: per-check row with icon + label + one-line "how to fix", 16–18 px.
- Hint button is always enabled until the last hint: "Need a clue (1 of 3)"; revealing
  one does not shift the layout (reserve space).
- Success: celebration banner, next-challenge button, and "Make it mine in Studio".

### 8.7 `/studio` — goal: *start or resume a project*

- Two sections: **Continue** (up to 3 recent projects, large cards) then **Start
  something new** (20 templates). Between them, **"Recommended for <lesson>"**
  appears only when the page was opened with `?lesson=`.
- Template card: emoji 48 px, title, one-line, tier chip, `Create` 48 px. The tier
  chip reads **Explorer / Builder / All ages** (`both` is not "Builder"). Templates
  with `needsKeyboard` carry a "Needs a keyboard" chip.
- Ordering only, never filtering (INV-12): Explorer sees explorer → both → builder
  and gets "Start at the top. The bigger ones need a keyboard."; Builder sees the
  reverse. Declaration order within each group.
- Project card: display title only; the raw `template` id is mapped to a human label
  ("Lesson starter", "Arcade game") — no `lesson:` strings visible.
- Delete moves into a per-card overflow menu (`⋯`) with a confirm dialog that names
  the project.
- Arriving with `?lesson=<slug>` adds a **"Recommended for <lesson>"** section
  between Continue and Start something new: the lesson's primary Make first, then
  its "another way" templates, each a normal template card, with "Back to the
  lesson" beside the heading. The lesson page links here as "More Make starters".
- Every Create button disables while any creation is in flight (one project per
  tap), and the card markup is one `TemplateCard` component shared by both rows.

### 8.8 `/studio/:id` — goal: *make something and see it run*

```
[‹ Make]  [My Rocket Game      ]  Builder|Explorer|Agent   ✓ Saved   [⏱] [💡] [⋯]
From lesson: Your First Game · What's next: Play "Count Your Bounces"
┌──────────────────────────┬──────────────────────────────┐
│ HTML CSS JS              │  LIVE PREVIEW                │
│                          │                              │
│  editor (16–18 px)       │                              │
│                          │                              │
├──────────────────────────┴──────────────────────────────┤
│ Console ▾  (slides up)                                  │
└─────────────────────────────────────────────────────────┘
```

- Header: back 48 px · title input 48 px · mode segmented control (tier default) ·
  save state text · Time Machine · Mentor. "Save version" moves into the `⋯` menu.
- Default mode = tier (Explorer → Template builder). Switching is one tap and labelled.
- Editor 16 px (Builder) / 18 px read-only (Explorer); console 15 px with a drawer
  handle 44 px.
- Autosave indicator stays; on failure it is a `warning` chip with a retry, not silent.
- A project that came from a lesson or challenge shows **"From lesson/challenge:
  <title>"** under the header, linked only once the target resolves (a deleted
  module renders the slug as plain text, never a dead link), and **"What's next:
  Play <mission>"** for a lesson project.

### 8.9 Time Machine (inside Studio)

- Bottom sheet listing checkpoints as a vertical timeline; each row: label, time,
  "Restore" (48 px). Restoring asks once, names the checkpoint, and states "Your
  current code is saved first."
- Empty state: Byte + "Save a checkpoint before you try something risky."

### 8.10 Agentic Spec → Plan → Diff → Test (`AgentWorkflow.tsx`)

- **Step 1 Spec:** one textarea 18 px with 3 example chips ("add a score", "make it
  sparkle", "add a timer"). One primary "Make a plan".
- **Step 2 Plan:** numbered cards, each ≤ 12 words, plus the questions block in
  `warning-soft`. One primary "Show me the changes".
- **Step 3 Diff:** one card per change, full-row checkbox (48 px), plain summary above
  the diff, diff 15 px with tinted add/remove lines. Primary "Apply 2 changes" is
  disabled until ≥1 is approved, with an inline hint rather than a toast.
- **Step 4 Test:** pass/fail rows with icons, a one-line explanation for failures, and
  "Fix and try again" that returns to step 3.
- Stepper header shows 1–4 with the current step highlighted; completed steps get a
  check.

### 8.11 `/parent` — goal: *configure safely*

- No PIN gate: the route is already parent-session-only. Drop the "show PIN" toggle;
  there is nothing to reveal. A parent who is not signed in lands on `/`.
- Header: "Manage KidLab" + the family stats card (accounts, learners, AI usage,
  points, leaderboard highlights), then six tabs: Kids · Stats · Invites · Lessons ·
  Mentor logs · Settings.
- Tabs become a left rail at ≥1024 and a 3×2 grid of 56 px tabs on mobile.
- Kids: avatar grid 64 px, tier as two big radio cards with a one-line description,
  a "new claim code" action and a "set password" fallback.
- Stats: numbers as cards, per-learner table; never show another family (there is
  only one).
- Invites: create (name/avatar/tier/email optional), copy code, revoke; show
  used/expired/revoked as chips.
- Settings: fix the `20` vs `50` placeholder mismatch; show the real default from
  `/api/config`; add Reduce motion / Sound / Read-aloud default toggles.
- Settings **dialogs** (`SettingsDialogs.tsx`) hold the AI provider (base URL, model,
  key), email/SMTP and other server settings; keep the secret fields as
  "set / not set" with a replace action, never a value.
- Header menu: **View as Explorer** / **View as Builder** starts a hidden preview
  profile (`POST /api/parent/preview`) and a visible "Exit preview" affordance; the
  preview never appears in profile lists, stats, logs or the board.
- Logs: show provider and mode as chips, answer text 16 px, filter by profile.

### 8.12 `/scoreboard` — goal: *see how the week is going*

```
Trophies                         [ This week | This month | All time ]
┌──────────────────────────────────────────────────────────┐
│ 👑 Last week's champion: Alex — 120 points                │
└──────────────────────────────────────────────────────────┘
┌──────────────────────────────┬───────────────────────────┐
│ Family board                 │ Your story                │
│ 1 🚀 Alex        120         │ Mon  ●●● 45 pts           │
│ 2 🐣 Sam          80         │ Tue  ● 20 pts             │
│                              │ …  [ show more ]          │
└──────────────────────────────┴───────────────────────────┘
┌──────────────────────────────────────────────────────────┐
│ Badge shelf   ●●●●●○○○  5 of 8   Next: 82 of 100         │
└──────────────────────────────────────────────────────────┘
```

- Window switch is three 48 px pills, not a Select; "All time" is explicit.
- Champion banner is one line + crown; it never claims a live lead — it is the last
  closed week.
- Ranks share ties (1, 2, 2, 4); the requesting kid's row is highlighted.
- Badges are derived: show earned in colour and locked in outline with the next-badge
  hint; no "lost" state and no countdown.
- Parent sees no board (`403 profile_required`); when the parent disables the
  leaderboard, a kid sees only their own row and the copy says the family board is
  off.
- Read-aloud on the timeline and badge shelf.

---

### 8.13 Learning-flow sandboxes (gallery templates)

Four Studio starters continue the Play vocabulary, so the Make half of a lesson
feels like the next step of the same idea rather than a new product. All four are
fragment-html + inline CSS/JS, tap-only, and carry a `SEAM:` comment where the
next extension goes.

| Template | Play vocabulary it continues | Controls | Seam |
|---|---|---|---|
| Turtle Studio | turtle puzzles (Forward/Turn/Repeat) | command palette, nested repeat (one level), canvas grid, Run, Peek at the code, grid-size knob | a new command |
| Step Sequencer | sequence puzzles | add/↑/↓/✕ steps, Run with the active step highlighted, Loop | a new step shape |
| Rule Playground | rule worlds / builder | rooms + movable cat/mouse/cheese, `WHEN … AND/OR … THEN …`, one-tick Run with a plain-language result | a new action or atom |
| Page Builder | HTML-box puzzles | header/main/footer zones, tap-to-add heading/words/button/card/list, Peek at the tags, theme knob | a new element type |

Each is reachable from the gallery, from its lesson's Make card, and from a passed
mission of the matching kind ("Build your own page" and friends), always with the
lesson/challenge as provenance.

## 9. Accessibility

Target **WCAG 2.2 AA**.

- **Contrast:** body text ≥ 4.5:1, large text (≥24 px or 18.66 px bold) ≥ 3:1, UI
  borders/icons ≥ 3:1. Verify every token pair in §4.1 in both themes.
- **Focus:** visible 2 px ring + 2 px offset on every interactive element
  (`.focus-ring`), never removed; focus order follows reading order; focus trapped in
  dialogs and returned to the trigger; skip-to-content link as the first tab stop.
- **Keyboard:** every action reachable without a pointer, including pane switching,
  the splitter (arrow keys), dialogs (Esc), and the console drawer.
- **Motion:** honour `prefers-reduced-motion`; no essential information in animation.
- **Dyslexia-friendly option:** a Parent toggle applies `letter-spacing: .02em`,
  `word-spacing: .08em`, line-height 1.8, and a sans stack without `ui-rounded`
  (rounded faces can reduce letter distinctness for some readers). Persisted in
  `localStorage` (`kidlab.reading`).
- **Non-reader support:** icon + label everywhere; read-aloud buttons; Explorer
  flows usable with 3 words of reading.
- **Screen readers:** one `h1` per page; landmarks (`header/nav/main/footer`);
  `aria-live="polite"` for save state and toasts; `aria-current="page"` on nav;
  `aria-busy` on loading regions; descriptive `alt`/`aria-label` on every icon-only
  control; form errors linked with `aria-describedby`.
- **Touch:** 48 px Explorer, 44 px floor; 8 px spacing; no hover-only content.
- **Zoom:** layout holds at 200 % zoom and 320 px width with no horizontal scroll.

---

## 10. Implementation plan

Phases are cumulative; each ends with a shippable state. All work is inside
`apps/web/src` except where noted.

### Phase 1 — Tokens (1 PR)

- `apps/web/src/index.css`: replace HSL token values with §4.1; add `--primary-strong`,
  `*-soft`, accent vars, `--radius`, motion duration vars, reduced-motion media block,
  dyslexia classes, focus ring.
- `apps/web/tailwind.config.js`: add accent colours, `fontSize` entries for body/code,
  `boxShadow` e1/e2/e3, `keyframes` for sheet slide.
- Verify light/dark contrast before merging.

### Phase 2 — Primitives (1 PR)

- `components/ui/button.tsx`: sizes 40/48/56/64, `icon` 48, loading state.
- `components/ui/badge.tsx`: accent variants, 24/28 px heights.
- `components/Progress.tsx`: `warning-fill` at 100 %, ring variant.
- `components/States.tsx`: Byte illustrations, skeletons, Details disclosure.
- `components/ui/dialog.tsx`: 48 px close, `e3`, kid sizing.
- `components/ui/tabs.tsx`, `slider.tsx`, `switch.tsx`: 48 px targets, larger thumbs.
- New: `components/ReadAloud.tsx`, `components/Byte.tsx`, `components/Sheet.tsx`.

### Phase 3 — Shell & navigation (1 PR)

- `components/AppShell.tsx`: 4 destinations (Trophies last), My-stuff sheet, bottom
  bar ≤768, breadcrumb component, account menu.
- `pages/Launch.tsx`, `pages/Home.tsx`: §8.1–8.2.

### Phase 4 — Content pages (1–2 PRs)

- `pages/Learn.tsx`, `pages/LessonDetail.tsx`, `pages/Challenges.tsx`,
  `pages/ChallengeDetail.tsx`: §8.3–8.6, checklist missions, sticky actions.
- `components/Markdown.tsx` / `.prose-kidlab`: body 18–20 px, code 15 px.

### Phase 5 — Studio (1–2 PRs, highest risk)

- `pages/Studio.tsx`, `pages/StudioEditor.tsx`: §8.7–8.10, tier-default mode,
  header simplification, overflow menu.
- `components/CodeEditor.tsx`: light token theme, 16 px, 48 px tabs.
- `components/ConsolePanel.tsx`: drawer, 15 px, clear button.
- `components/TemplateBuilder.tsx`: 64 px swatches/avatars, ± buttons on sliders.
- `components/AgentWorkflow.tsx`: 4-step stepper, 48 px row checkboxes, 15 px diff.

### Phase 6 — Parent & polish (1 PR)

- `pages/Parent.tsx`, `pages/parent/*`: §8.11, accessibility toggles, copy fixes
- `pages/Scoreboard.tsx`: §8.12, window pills, tie ranks, badge shelf
  (20 → real default).
- Final pass: contrast, focus order, 200 % zoom, reduced motion, both themes, empty
  states, error copy.

### File-level impact summary

| Area | Files |
| --- | --- |
| Tokens | `src/index.css`, `tailwind.config.js` |
| Primitives | `components/ui/{button,badge,dialog,tabs,slider,switch,input,select,card,toast}.tsx`, `components/{Progress,States}.tsx` |
| New components | `components/{Byte,ReadAloud,Sheet,Breadcrumb}.tsx` |
| Shell | `components/AppShell.tsx`, `contexts/ProfileProvider.tsx` (expose tier default), `contexts/ThemeProvider.tsx` (motion pref) |
| Pages | `pages/{Launch,Home,Learn,LessonDetail,Challenges,ChallengeDetail,Studio,StudioEditor,Parent}.tsx`, `pages/parent/*` |
| Editor | `components/{CodeEditor,ConsolePanel,EditorWorkspace,TemplateBuilder,AgentWorkflow,MentorDrawer}.tsx` |

### Risks

- **Bundle size:** larger components and new SVGs; keep `ChallengeDetail`/`StudioEditor`
  lazy-loaded (`App.tsx` already does).
- **A11y regressions:** bigger targets reduce density; test at 360 px before merge.
- **Sandbox drift:** any change to `SandboxPreview` risks INV-3 — do not touch it in
  the visual refresh except for sizing.
- **Token fan-out:** ~all components read colour from Tailwind classes; changing token
  values is safe, *renaming* them is not. Add tokens, do not remove.
- **Two sources of truth for tier:** `ProfileProvider.big` and `StudioEditor.mode` can
  disagree; make `mode` initialise from tier.

### Acceptance criteria

1. A 9-year-old (Explorer profile) can create a project from a template, run it, change
   one thing, and see the change — unaided, on a 768 px tablet.
2. Every interactive target is ≥ 48 px in Explorer; ≥ 44 px in Builder.
3. All body text is ≥ 18 px (Builder) / 20 px (Explorer); code ≥ 15 px.
4. Contrast passes AA for text in **both** themes; no state relies on colour alone.
5. No request to any host other than the app origin and the configured LLM (INV-7);
   no external font, image, or script.
6. `prefers-reduced-motion` and the in-app Reduce motion switch both stop all
   non-essential motion.
7. Keyboard-only: reach and operate every screen, including the studio splitter and
   dialogs.
8. `npm --prefix apps/web run typecheck && npm --prefix apps/web run build` pass, and
   the live smoke (`AGENTS.md` §Verify) still serves the SPA and API on a free port.

---

## 11. Guardrails

Non-negotiable. A design that violates one is rejected regardless of aesthetics.

- **No ads, no upsells, no "premium".** A child cannot distinguish promotion from
  content (P4).
- **No loss-aversion, no guilt.** Never "don't lose your streak", never a countdown
  that punishes leaving, never red for "you used your help". An informational
  active-day count ("4 days in a row") is allowed because points never decrease.
- **No infinite scroll.** Pagination or a fixed list; a child needs a stopping point.
- **No autoplay sound or video.** Media starts only on an explicit tap; sound defaults
  to muted.
- **No external trackers, pixels, fonts, or CDNs.** (INV-7.)
- **No dark patterns:** no pre-checked consent, no confusing double-negative buttons, no
  disguised close, no "are you sure" loops that trap.
- **No forced email or personal data.** Kids join by invite with a username and
  password; email is optional and only used for invites and self-service reset.
  Profiles remain local names and emoji.
- **No public comparison.** The trophy board is family-only (the profiles in this
  one install), exposes names/avatars/points only, and a parent can turn it off in
  Settings; with it off a kid still sees their own score and badges. It is never
  public and never shown to the parent account.
- **No infinite notifications.** Toasts are transient and capped at 4.
- **No shrinking the sandbox for convenience.** Safety beats polish (INV-3, INV-5).

---

## Appendix — before → after, per page

| Page | Before (today) | After | Why |
| --- | --- | --- | --- |
| `/` | Login form + setup wizard; 56 px inputs; forgot-password path | Same three states, read-aloud by the heading, honest generic reset message | P4, P10 |
| `/home` | 3 equal cards, 14 px copy, red-at-limit bar, static tip | Resume-first, 3 big tiles, neutral budget ring, no tip block | P6, P9 |
| `/learn` | 3-col grid, 14 px summaries, "Bonuses", Select filter | 2-col, 20–24 px titles, "All levels", 48 px filter pills, progress dot | P3, P5, P7 |
| `/learn/:slug` | 15 px prose, 13 px code, two identical primaries | 18–20 px prose, one primary, read-aloud, sticky mobile CTA | P2, P7 |
| `/challenges` | Server-side "Done" label, 14 px | Bigger cards, explicit filter pills, same server progress | P4, P5 |
| `/challenges/:slug` | 320 px aside, 44 px Check, prose mission | Checklist mission, sticky 56–64 px Check, fix hints per check | P2, P3 |
| `/studio` | Raw template ids, 36 px delete beside Open | Human labels, delete in overflow menu, Continue section | P4, P6 |
| `/studio/:id` | Dense 36 px header, 13.5 px editor, 12.5 px console | Tier-default mode, 48 px header controls, 16–18 px editor, console drawer | P2, P7, P12 |
| `/parent` | No PIN gate, 36 px tabs, placeholder 20 vs default 50 | 56 px tabs, real default, settings dialogs, view-as entry, a11y toggles | P4, P5 |
| `/scoreboard` | Family board, champion banner, timeline, badge shelf; dense rows | Window pills, tie ranks, highlighted own row, read-aloud, explicit next badge | P3, P5, P9 |
