import type { ChallengeKind } from "@/lib/api";
// Relative + explicit extension so the dependency-free `check:flow` script can
// load this module under Node's type stripping (it has no path aliases).
import { TEMPLATES, templateLabel } from "./templates.ts";

/**
 * The locked Learn ↔ Play ↔ Make contract (see docs/PLAN-LEARNING-FLOW.md).
 *
 * This is the copy the UI reads and the one to edit. The API seeds
 * `lessons.make_template_id` from its own mirror (`apps/api/src/data/flow.ts` +
 * `lesson-make.json`) because the web bundle is built in a separate Docker stage;
 * `scripts/check-flow.ts` compares the two and fails CI when they drift, so an
 * edit here is an edit there too.
 *
 * `makeTemplateId` is either a gallery template id or `MAKE_FROM_STARTER`
 * (the lesson's own starter files are the Make — code lessons).
 *
 * `challengeSlugs` is a review copy of `LESSON_CHALLENGE_LINKS` in
 * `apps/api/src/data/curriculum.ts`, which stays the seeded source of truth for
 * which missions a lesson owns. The UI always uses the lesson payload for that;
 * this field exists so the whole flow contract reads as one table.
 */
export interface LessonFlow {
  challengeSlugs: string[];
  makeTemplateId: string;
  alternativeTemplateIds?: string[];
}

/** Sentinel: the Make is a project made from the lesson's own starter files. */
export const MAKE_FROM_STARTER = "starter";

export const LESSON_FLOW: Record<string, LessonFlow> = {
  "rules-around-you": {
    challengeSlugs: ["rule-cat-and-mouse", "rule-sun-or-lamp", "rule-not-raining"],
    makeTemplateId: "rule-playground",
    alternativeTemplateIds: ["quiz-show"],
  },
  "turtle-first-steps": {
    challengeSlugs: ["turtle-reach-star", "turtle-around-wall", "turtle-two-apples"],
    makeTemplateId: "turtle-studio",
  },
  "turtle-repeat": {
    challengeSlugs: ["turtle-draw-square", "turtle-draw-staircase"],
    makeTemplateId: "turtle-studio",
  },
  "order-matters": {
    challengeSlugs: ["order-morning-routine", "order-make-a-sandwich", "order-dance-moves"],
    makeTemplateId: "step-sequencer",
    alternativeTemplateIds: ["interactive-story"],
  },
  "html-is-boxes": {
    challengeSlugs: ["boxes-basic", "boxes-card", "boxes-list", "boxes-style"],
    makeTemplateId: "page-builder",
    alternativeTemplateIds: ["sticker-scene", "blank-web-app"],
  },
  "truth-and-rules": {
    challengeSlugs: ["rules-of-the-world"],
    makeTemplateId: "quiz-show",
  },
  "when-then": {
    challengeSlugs: ["cat-and-the-door"],
    makeTemplateId: "weather-window",
    alternativeTemplateIds: ["tap-pet"],
  },
  otherwise: {
    challengeSlugs: ["otherwise"],
    makeTemplateId: "weather-window",
    alternativeTemplateIds: ["quiz-show"],
  },
  "and-or-not": {
    challengeSlugs: ["both-at-once", "badge-day"],
    makeTemplateId: "rule-playground",
  },
  "step-by-step": {
    challengeSlugs: ["order-the-steps"],
    makeTemplateId: "step-sequencer",
    alternativeTemplateIds: ["interactive-story"],
  },
  "when-it-happens": {
    challengeSlugs: ["when-it-happens"],
    makeTemplateId: "silly-sound-machine",
    alternativeTemplateIds: ["tap-pet"],
  },
  "again-and-again": {
    challengeSlugs: ["again-and-again"],
    makeTemplateId: "beat-machine",
    alternativeTemplateIds: ["fireworks-lab"],
  },
  "remembering-things": {
    challengeSlugs: ["remembering-things"],
    makeTemplateId: "pop-the-bubbles",
    alternativeTemplateIds: ["dress-up-doll"],
  },
  "how-apps-work": {
    challengeSlugs: ["add-a-rain-button"],
    makeTemplateId: MAKE_FROM_STARTER,
    alternativeTemplateIds: ["weather-window", "blank-web-app"],
  },
  "game-loop-physics": {
    challengeSlugs: ["count-your-bounces"],
    makeTemplateId: MAKE_FROM_STARTER,
    alternativeTemplateIds: ["canvas-arcade"],
  },
  "logic-state-debugging": {
    challengeSlugs: [
      "bug-hunt-1-fair-judge",
      "bug-hunt-2-greedy-branch",
      "bug-hunt-3-missing-element",
    ],
    makeTemplateId: MAKE_FROM_STARTER,
    alternativeTemplateIds: ["bug-hunt-fixer"],
  },
  "how-ai-learns": {
    challengeSlugs: ["teach-it-doubt"],
    makeTemplateId: MAKE_FROM_STARTER,
    alternativeTemplateIds: ["prompt-lab"],
  },
  "prompt-engineering": {
    challengeSlugs: ["rewrite-the-prompt"],
    makeTemplateId: MAKE_FROM_STARTER,
    alternativeTemplateIds: ["prompt-lab"],
  },
  "first-agentic-build": {
    challengeSlugs: ["power-ups-and-scoreboard"],
    makeTemplateId: MAKE_FROM_STARTER,
    alternativeTemplateIds: ["platformer-kit", "pixel-art"],
  },
};

/**
 * Play → Make, resolved from the challenge kind (never stored per challenge).
 * `code` is live in Phase 3 (a new project from `starter_files`); the puzzle
 * routes point at the Phase-4 sandboxes and activate with them.
 */
export const CHALLENGE_MAKE: Record<ChallengeKind, string> = {
  code: MAKE_FROM_STARTER,
  turtle: "turtle-studio",
  builder: "rule-playground",
  ruleworld: "rule-playground",
  choice: "rule-playground",
  sequence: "step-sequencer",
  htmllab: "page-builder",
};

/** Per-challenge exceptions to the kind default (none today). */
export const CHALLENGE_MAKE_OVERRIDES: Record<string, string> = {};

/**
 * Challenges deliberately without a Make route, mapped to the reason. Empty: the
 * plan's target is 34/34, and the puzzle routes land with the sandboxes.
 * `check:flow` reports the count so this cannot grow silently.
 */
export const PLAY_ONLY_CHALLENGES: Record<string, string> = {};

/** Every seeded challenge, classified. Mirrors `challenges.kind` in the API seed. */
export const CHALLENGE_KINDS: Record<string, ChallengeKind> = {
  "rule-cat-and-mouse": "builder",
  "rule-sun-or-lamp": "builder",
  "rule-not-raining": "builder",
  "turtle-reach-star": "turtle",
  "turtle-around-wall": "turtle",
  "turtle-two-apples": "turtle",
  "turtle-draw-square": "turtle",
  "turtle-draw-staircase": "turtle",
  "order-morning-routine": "sequence",
  "order-make-a-sandwich": "sequence",
  "order-dance-moves": "sequence",
  "predict-the-rule": "choice",
  "boxes-basic": "htmllab",
  "boxes-card": "htmllab",
  "boxes-list": "htmllab",
  "boxes-style": "htmllab",
  "rules-of-the-world": "choice",
  "cat-and-the-door": "ruleworld",
  otherwise: "ruleworld",
  "both-at-once": "ruleworld",
  "badge-day": "ruleworld",
  "order-the-steps": "choice",
  "when-it-happens": "ruleworld",
  "again-and-again": "ruleworld",
  "remembering-things": "ruleworld",
  "predict-the-output": "choice",
  "add-a-rain-button": "code",
  "count-your-bounces": "code",
  "bug-hunt-1-fair-judge": "code",
  "bug-hunt-2-greedy-branch": "code",
  "bug-hunt-3-missing-element": "code",
  "teach-it-doubt": "code",
  "rewrite-the-prompt": "code",
  "power-ups-and-scoreboard": "code",
};

/**
 * Sandboxes a lesson may point at before they ship. Empty since Phase 4 landed all
 * four in the gallery; `check:flow` keeps the list honest — it must equal exactly
 * the referenced ids that are not live, so a future sandbox has to be declared
 * here (and pruned once it ships).
 */
export const PENDING_GALLERY_TEMPLATES: readonly string[] = [];

export const EXPECTED_LESSON_COUNT = 19;
export const EXPECTED_CHALLENGE_COUNT = 34;

const GALLERY_IDS = new Set(TEMPLATES.map((template) => template.id));
const PENDING_IDS = new Set<string>(PENDING_GALLERY_TEMPLATES);

/** True when the id is a shipped gallery template. */
export function isLiveTemplate(templateId: string): boolean {
  return GALLERY_IDS.has(templateId);
}

/** True when the id is a declared Phase-4 sandbox that has not shipped yet. */
export function isPendingTemplate(templateId: string): boolean {
  return !GALLERY_IDS.has(templateId) && PENDING_IDS.has(templateId);
}

/** True when a Make route can be opened today. */
export function isLiveMakeRoute(route: string): boolean {
  return route === MAKE_FROM_STARTER || isLiveTemplate(route);
}

/**
 * Kid-facing call to action for a mission's Make, by kind. One label per kind so
 * the same mission never gets two different invitations.
 */
export const CHALLENGE_MAKE_CTA: Record<ChallengeKind, string> = {
  code: "Keep building",
  turtle: "Make your own turtle",
  builder: "Build your own rules",
  ruleworld: "Build your own rules",
  choice: "Build your own rules",
  sequence: "Make your own sequence",
  htmllab: "Build your own page",
};

/** Short label for a Make route: a gallery template, or the learner's own project. */
export function makeRouteLabel(route: string): string {
  if (route === MAKE_FROM_STARTER) return "Your own project";
  return templateLabel(route);
}

/** The Make route for a challenge, or null when it is explicitly play-only. */
export function challengeMakeRoute(slug: string, kind: ChallengeKind): string | null {
  if (slug in PLAY_ONLY_CHALLENGES) return null;
  return CHALLENGE_MAKE_OVERRIDES[slug] ?? CHALLENGE_MAKE[kind] ?? null;
}
