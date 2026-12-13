/**
 * Road to Coding — the authored chapter map (KidLab 2.0, P0).
 *
 * The 19 existing lessons are grouped into six named chapters; no lesson is
 * reordered and no slug is invented. This file is the single source of the
 * grouping, the per-lesson gating exercises, and the status ladder. The seed
 * copies these fields onto each `lessons` row so `/api/road`, `/api/lessons` and
 * the parent CRUD all read one shape, and `scripts/check-road.ts` fails CI if the
 * map drifts from the approved proposal.
 *
 * Chapter order, lesson order and the six status ids come from
 * `docs/PLAN-ROAD.md` / the approved proposal section 4. Changing them is a
 * content change: bump `CONTENT_REVISION` and update the doc in the same commit.
 */

export type RoadAccent = 'sky' | 'mint' | 'grape' | 'sunshine' | 'coral' | 'bubblegum';

export interface RoadChapter {
  slug: string;
  title: string;
  /** The kid-facing one-liner ("Give a robot clear orders — one step at a time."). */
  themeLine: string;
  /** 1-based position in the road. */
  ord: number;
  /** The status this chapter awards when every lesson in it is mastered. */
  statusId: string;
  accent: RoadAccent;
  /** Registry key the web looks for; P2 supplies the file, P1 falls back to a poster. */
  art: string;
}

export interface LessonRoad {
  chapterSlug: string;
  /** 1-based position inside the chapter. */
  position: number;
  /** Challenges that must be passed before the lesson counts as mastered. */
  requiredChallengeSlugs: string[];
  /** Registry key for the lesson hero; P2 supplies the file, P1 falls back to a poster. */
  heroArt: string;
}

/** The status ladder. Status is derived from completed chapters, never from points. */
export interface RoadStatus {
  id: string;
  name: string;
  meaning: string;
}

export const STATUS_LADDER: RoadStatus[] = [
  { id: 'noob', name: 'Noob', meaning: 'You just arrived. Everyone starts here.' },
  {
    id: 'tinkerer',
    name: 'Tinkerer',
    meaning: 'I can give a machine clear orders and repeat them.',
  },
  {
    id: 'box-builder',
    name: 'Box Builder',
    meaning: 'I can put steps in order and build a page out of boxes.',
  },
  {
    id: 'rule-keeper',
    name: 'Rule Keeper',
    meaning: 'I can write if / otherwise / and / or / not rules that work every time.',
  },
  {
    id: 'loop-tamer',
    name: 'Loop Tamer',
    meaning: 'I can make things happen on a click, repeat them, and remember a score.',
  },
  {
    id: 'bug-hunter',
    name: 'Bug Hunter',
    meaning: 'I can build a working page or game and find three kinds of bug.',
  },
  {
    id: 'coding-wizard',
    name: 'Coding Wizard',
    meaning: 'I can teach a model, write a prompt, and plan a real build with an AI helper.',
  },
];

export const ROAD_CHAPTERS: RoadChapter[] = [
  {
    slug: 'wake-up-robot',
    title: 'Wake Up, Robot',
    themeLine: 'Give a robot clear orders — one step at a time.',
    ord: 1,
    statusId: 'tinkerer',
    accent: 'sky',
    art: 'chapters/wake-up-robot',
  },
  {
    slug: 'lines-and-boxes',
    title: 'Lines & Boxes',
    themeLine: 'Put steps in a line. Put boxes on a page.',
    ord: 2,
    statusId: 'box-builder',
    accent: 'mint',
    art: 'chapters/lines-and-boxes',
  },
  {
    slug: 'think-in-rules',
    title: 'Think in Rules',
    themeLine: 'If this, then that — or else.',
    ord: 3,
    statusId: 'rule-keeper',
    accent: 'grape',
    art: 'chapters/think-in-rules',
  },
  {
    slug: 'make-it-move',
    title: 'Make It Move',
    themeLine: 'Clicks, loops and memory.',
    ord: 4,
    statusId: 'loop-tamer',
    accent: 'sunshine',
    art: 'chapters/make-it-move',
  },
  {
    slug: 'build-real-things',
    title: 'Build Real Things',
    themeLine: 'Real pages, real games, real bugs.',
    ord: 5,
    statusId: 'bug-hunter',
    accent: 'coral',
    art: 'chapters/build-real-things',
  },
  {
    slug: 'teach-the-machine',
    title: 'Teach the Machine',
    themeLine: 'Teach it, prompt it, build with it.',
    ord: 6,
    statusId: 'coding-wizard',
    accent: 'bubblegum',
    art: 'chapters/teach-the-machine',
  },
];

/**
 * The approved chapter map (proposal section 4): lesson → chapter, position and
 * the gating exercises that must pass before the lesson counts as mastered.
 * Keep `ROAD_LESSON_ORDER` below in the same order; `check:road` proves it.
 */
export const LESSON_ROAD: Record<string, LessonRoad> = {
  // Chapter 1 · Wake Up, Robot
  'rules-around-you': {
    chapterSlug: 'wake-up-robot',
    position: 1,
    requiredChallengeSlugs: ['rule-cat-and-mouse', 'rule-sun-or-lamp'],
    heroArt: 'lessons/rules-around-you',
  },
  'turtle-first-steps': {
    chapterSlug: 'wake-up-robot',
    position: 2,
    requiredChallengeSlugs: ['turtle-reach-star', 'turtle-around-wall'],
    heroArt: 'lessons/turtle-first-steps',
  },
  'turtle-repeat': {
    chapterSlug: 'wake-up-robot',
    position: 3,
    requiredChallengeSlugs: ['turtle-draw-square'],
    heroArt: 'lessons/turtle-repeat',
  },
  // Chapter 2 · Lines & Boxes
  'order-matters': {
    chapterSlug: 'lines-and-boxes',
    position: 1,
    requiredChallengeSlugs: ['order-morning-routine', 'order-dance-moves'],
    heroArt: 'lessons/order-matters',
  },
  'html-is-boxes': {
    chapterSlug: 'lines-and-boxes',
    position: 2,
    requiredChallengeSlugs: ['boxes-basic', 'boxes-card'],
    heroArt: 'lessons/html-is-boxes',
  },
  // Chapter 3 · Think in Rules
  'truth-and-rules': {
    chapterSlug: 'think-in-rules',
    position: 1,
    requiredChallengeSlugs: ['rules-of-the-world'],
    heroArt: 'lessons/truth-and-rules',
  },
  'when-then': {
    chapterSlug: 'think-in-rules',
    position: 2,
    requiredChallengeSlugs: ['cat-and-the-door'],
    heroArt: 'lessons/when-then',
  },
  otherwise: {
    chapterSlug: 'think-in-rules',
    position: 3,
    requiredChallengeSlugs: ['otherwise'],
    heroArt: 'lessons/otherwise',
  },
  'and-or-not': {
    chapterSlug: 'think-in-rules',
    position: 4,
    requiredChallengeSlugs: ['both-at-once', 'badge-day'],
    heroArt: 'lessons/and-or-not',
  },
  // Chapter 4 · Make It Move
  'step-by-step': {
    chapterSlug: 'make-it-move',
    position: 1,
    requiredChallengeSlugs: ['order-the-steps'],
    heroArt: 'lessons/step-by-step',
  },
  'when-it-happens': {
    chapterSlug: 'make-it-move',
    position: 2,
    requiredChallengeSlugs: ['when-it-happens'],
    heroArt: 'lessons/when-it-happens',
  },
  'again-and-again': {
    chapterSlug: 'make-it-move',
    position: 3,
    requiredChallengeSlugs: ['again-and-again'],
    heroArt: 'lessons/again-and-again',
  },
  'remembering-things': {
    chapterSlug: 'make-it-move',
    position: 4,
    requiredChallengeSlugs: ['remembering-things'],
    heroArt: 'lessons/remembering-things',
  },
  // Chapter 5 · Build Real Things
  'how-apps-work': {
    chapterSlug: 'build-real-things',
    position: 1,
    requiredChallengeSlugs: ['add-a-rain-button'],
    heroArt: 'lessons/how-apps-work',
  },
  'game-loop-physics': {
    chapterSlug: 'build-real-things',
    position: 2,
    requiredChallengeSlugs: ['count-your-bounces'],
    heroArt: 'lessons/game-loop-physics',
  },
  'logic-state-debugging': {
    chapterSlug: 'build-real-things',
    position: 3,
    requiredChallengeSlugs: [
      'bug-hunt-1-fair-judge',
      'bug-hunt-2-greedy-branch',
      'bug-hunt-3-missing-element',
    ],
    heroArt: 'lessons/logic-state-debugging',
  },
  // Chapter 6 · Teach the Machine
  'how-ai-learns': {
    chapterSlug: 'teach-the-machine',
    position: 1,
    requiredChallengeSlugs: ['teach-it-doubt'],
    heroArt: 'lessons/how-ai-learns',
  },
  'prompt-engineering': {
    chapterSlug: 'teach-the-machine',
    position: 2,
    requiredChallengeSlugs: ['rewrite-the-prompt'],
    heroArt: 'lessons/prompt-engineering',
  },
  'first-agentic-build': {
    chapterSlug: 'teach-the-machine',
    position: 3,
    requiredChallengeSlugs: ['power-ups-and-scoreboard'],
    heroArt: 'lessons/first-agentic-build',
  },
};

/**
 * The full road order (19 slugs). Derived from `ROAD_CHAPTERS` + `LESSON_ROAD`
 * at module load; the check script re-derives it independently and asserts the
 * result matches the approved map.
 */
export const ROAD_LESSON_ORDER: string[] = [...ROAD_CHAPTERS]
  .sort((a, b) => a.ord - b.ord)
  .flatMap((chapter) =>
    Object.entries(LESSON_ROAD)
      .filter(([, road]) => road.chapterSlug === chapter.slug)
      .sort(([, a], [, b]) => a.position - b.position)
      .map(([slug]) => slug),
  );

/**
 * Multiple-choice is the weakest gate (one tap, no reasoning), so a `choice`
 * challenge may only be a gate when this list names it on purpose. The approved
 * map uses two; adding a third needs a rationale in `docs/PLAN-ROAD.md`.
 */
export const INTENTIONAL_CHOICE_GATES = new Set(['rules-of-the-world', 'order-the-steps']);
