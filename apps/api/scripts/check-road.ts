// Gate for the Road to Coding map (KidLab 2.0, P0). Run with tsx:
//   npm --prefix apps/api run check:road
//
// It asserts:
//   1. every seeded lesson appears exactly once in LESSON_ROAD;
//   2. every chapter is non-empty with contiguous positions 1..n;
//   3. every `requiredChallengeSlugs` entry exists in CHALLENGE_SEEDS;
//   4. every gate is a real correctness-required kind (a `choice` gate only when
//      it is named in INTENTIONAL_CHOICE_GATES);
//   5. every lesson has a `heroArt` key and every chapter a status id + art key;
//   6. chapter order and lesson order match the approved proposal map.
//
// The seed runs the same structural validator and throws at boot, so a broken
// map cannot ship even if CI is skipped. Exit code 1 on any failure.

import { CHALLENGE_SEEDS, LESSON_SEEDS } from '../src/data/curriculum';
import {
  INTENTIONAL_CHOICE_GATES,
  LESSON_ROAD,
  ROAD_CHAPTERS,
  ROAD_LESSON_ORDER,
} from '../src/data/road';
import { validateRoadMap } from '../src/lib/roadMap';

/**
 * The approved map, copied by hand from proposal section 4. Kept literal on
 * purpose: comparing the seed to itself would be a self-fulfilling gate.
 */
const APPROVED_CHAPTERS: Array<{ slug: string; title: string; statusId: string }> = [
  { slug: 'wake-up-robot', title: 'Wake Up, Robot', statusId: 'tinkerer' },
  { slug: 'lines-and-boxes', title: 'Lines & Boxes', statusId: 'box-builder' },
  { slug: 'think-in-rules', title: 'Think in Rules', statusId: 'rule-keeper' },
  { slug: 'make-it-move', title: 'Make It Move', statusId: 'loop-tamer' },
  { slug: 'build-real-things', title: 'Build Real Things', statusId: 'bug-hunter' },
  { slug: 'teach-the-machine', title: 'Teach the Machine', statusId: 'coding-wizard' },
];

const APPROVED_LESSONS: string[] = [
  'rules-around-you',
  'turtle-first-steps',
  'turtle-repeat',
  'order-matters',
  'html-is-boxes',
  'truth-and-rules',
  'when-then',
  'otherwise',
  'and-or-not',
  'step-by-step',
  'when-it-happens',
  'again-and-again',
  'remembering-things',
  'how-apps-work',
  'game-loop-physics',
  'logic-state-debugging',
  'how-ai-learns',
  'prompt-engineering',
  'first-agentic-build',
];

function main(): void {
  const failures: string[] = [];
  const lessonSlugs = LESSON_SEEDS.map((lesson) => lesson.slug);
  const challengeKinds = new Map(
    CHALLENGE_SEEDS.map((challenge) => [challenge.slug, challenge.kind ?? 'code']),
  );

  console.log('Road to Coding map');
  console.log('------------------------');

  const structural = validateRoadMap({ lessonSlugs, challengeKinds });
  for (const problem of structural) {
    console.log(`FAIL ${problem}`);
    failures.push(problem);
  }
  if (structural.length === 0) {
    console.log(`OK   ${ROAD_CHAPTERS.length} chapters, ${ROAD_LESSON_ORDER.length} lessons, gates all resolve`);
  }

  // --- Approved chapter order ---------------------------------------------
  const chaptersByOrd = [...ROAD_CHAPTERS].sort((a, b) => a.ord - b.ord);
  if (chaptersByOrd.length !== APPROVED_CHAPTERS.length) {
    failures.push(
      `expected ${APPROVED_CHAPTERS.length} chapters, found ${chaptersByOrd.length}`,
    );
  }
  APPROVED_CHAPTERS.forEach((expected, index) => {
    const actual = chaptersByOrd[index];
    if (!actual) {
      failures.push(`missing chapter at position ${index + 1}: ${expected.slug}`);
      return;
    }
    if (actual.slug !== expected.slug || actual.title !== expected.title) {
      failures.push(
        `chapter ${index + 1} is '${actual.slug}' (${actual.title}), expected '${expected.slug}' (${expected.title})`,
      );
    }
    if (actual.statusId !== expected.statusId) {
      failures.push(
        `chapter '${actual.slug}' awards '${actual.statusId}', expected '${expected.statusId}'`,
      );
    }
  });

  // --- Approved lesson order ----------------------------------------------
  if (ROAD_LESSON_ORDER.length !== APPROVED_LESSONS.length) {
    failures.push(
      `expected ${APPROVED_LESSONS.length} lessons in road order, found ${ROAD_LESSON_ORDER.length}`,
    );
  }
  APPROVED_LESSONS.forEach((expected, index) => {
    if (ROAD_LESSON_ORDER[index] !== expected) {
      failures.push(
        `road lesson ${index + 1} is '${ROAD_LESSON_ORDER[index]}', expected '${expected}'`,
      );
    }
  });

  // --- Human-readable per-chapter summary --------------------------------
  for (const chapter of chaptersByOrd) {
    const lessons = ROAD_LESSON_ORDER.filter(
      (slug) => LESSON_ROAD[slug]?.chapterSlug === chapter.slug,
    );
    console.log(`     ${chapter.ord}. ${chapter.title} — ${lessons.length} lesson(s)`);
    for (const slug of lessons) {
      const gates = LESSON_ROAD[slug]?.requiredChallengeSlugs ?? [];
      const kinds = gates.map((gate) => `${gate}:${challengeKinds.get(gate) ?? '?'}`).join(', ');
      console.log(`       - ${slug} [${kinds || 'no gates'}]`);
    }
  }

  // --- Validator self-tests (prove the gate can fail) --------------------
  const missingChapter = validateRoadMap({
    lessonSlugs: ['probe-lesson'],
    challengeKinds: new Map(),
    chapters: [ROAD_CHAPTERS[0]],
    lessonRoad: { 'probe-lesson': { chapterSlug: 'not-a-chapter', position: 1, requiredChallengeSlugs: [], heroArt: 'x' } },
    lessonOrder: ['probe-lesson'],
  });
  if (!missingChapter.some((problem) => problem.includes('unknown chapter'))) {
    failures.push('self-test: an unknown chapter was accepted');
  } else {
    console.log('OK   unknown chapter rejected');
  }

  const unknownGate = validateRoadMap({
    lessonSlugs: ['probe-lesson'],
    challengeKinds: new Map(),
    chapters: [{ ...ROAD_CHAPTERS[0] }],
    lessonRoad: {
      'probe-lesson': { chapterSlug: ROAD_CHAPTERS[0].slug, position: 1, requiredChallengeSlugs: ['not-real'], heroArt: 'x' },
    },
    lessonOrder: ['probe-lesson'],
  });
  if (!unknownGate.some((problem) => problem.includes('unknown challenge'))) {
    failures.push('self-test: an unknown gate was accepted');
  } else {
    console.log('OK   unknown gate rejected');
  }

  const weakGate = validateRoadMap({
    lessonSlugs: ['probe-lesson'],
    challengeKinds: new Map([['probe-choice', 'choice']]),
    chapters: [ROAD_CHAPTERS[0]],
    lessonRoad: {
      'probe-lesson': {
        chapterSlug: ROAD_CHAPTERS[0].slug,
        position: 1,
        requiredChallengeSlugs: ['probe-choice'],
        heroArt: 'x',
      },
    },
    lessonOrder: ['probe-lesson'],
  });
  if (!weakGate.some((problem) => problem.includes('choice puzzle'))) {
    failures.push('self-test: an unintentional choice gate was accepted');
  } else {
    console.log('OK   unintentional choice gate rejected');
  }

  console.log('------------------------');
  if (failures.length > 0) {
    console.log(`${failures.length} problem(s) in the Road map.`);
    process.exit(1);
  }
  console.log(
    `Road map is sound: ${ROAD_CHAPTERS.length} chapters, ${ROAD_LESSON_ORDER.length} lessons, ${INTENTIONAL_CHOICE_GATES.size} intentional choice gate(s).`,
  );
}

main();
