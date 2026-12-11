// Gate for lesson → challenge continuity. Run with tsx (already an API devDependency):
//   npm --prefix apps/api run check:content
//
// It asserts:
//   1. lesson slugs are unique;
//   2. every lesson has at least one linked mission (the current curriculum maps all 19);
//   3. every `challengeSlugs` entry is a real CHALLENGE_SEEDS slug;
//   4. no lesson lists the same mission twice, and no mission is claimed by two lessons.
//
// The seed runs the same validator and throws at boot, so a bad mapping cannot
// ship even if CI is skipped. Exit code 1 on any failure.

import { CHALLENGE_SEEDS, LESSON_CHALLENGE_LINKS, LESSON_SEEDS } from "../src/data/curriculum";
import { validateLessonChallengeLinks } from "../src/lib/contentLinks";

function main(): void {
  const failures: string[] = [];
  const knownChallenges = CHALLENGE_SEEDS.map((challenge) => challenge.slug);

  console.log("Lesson → challenge links");
  console.log("------------------------");

  const seenLessons = new Set<string>();
  for (const lesson of LESSON_SEEDS) {
    if (seenLessons.has(lesson.slug)) failures.push(`duplicate lesson slug '${lesson.slug}'`);
    seenLessons.add(lesson.slug);
  }

  const ordered = [...LESSON_SEEDS].sort((a, b) => a.ord - b.ord);
  let emptyLessons = 0;
  for (const lesson of ordered) {
    const links = lesson.challengeSlugs ?? [];
    if (links.length === 0) {
      emptyLessons += 1;
      console.log(`FAIL ${lesson.slug} — no linked mission`);
      failures.push(`lesson '${lesson.slug}' has no linked mission`);
    } else {
      console.log(`OK   ${lesson.slug} -> ${links.join(", ")}`);
    }
  }

  const mapped = LESSON_SEEDS.filter((lesson) => (lesson.challengeSlugs ?? []).length > 0).length;
  console.log("------------------------");
  console.log(`${LESSON_SEEDS.length} lesson(s), ${mapped} with a mission, ${emptyLessons} without`);

  // The mapping table and the derived seeds must agree: catches a key typo that
  // silently drops a lesson (its challengeSlugs would fall back to []).
  const tableKeys = new Set(Object.keys(LESSON_CHALLENGE_LINKS));
  for (const slug of seenLessons) {
    if (!tableKeys.has(slug)) failures.push(`lesson '${slug}' is missing from LESSON_CHALLENGE_LINKS`);
  }
  for (const slug of tableKeys) {
    if (!seenLessons.has(slug)) failures.push(`LESSON_CHALLENGE_LINKS key '${slug}' is not a lesson`);
  }

  const problems = validateLessonChallengeLinks(LESSON_SEEDS, knownChallenges);
  if (problems.length > 0) {
    failures.push(...problems);
    for (const problem of problems) console.log(`FAIL ${problem}`);
  } else {
    console.log("OK   every linked challenge exists, with no duplicates");
  }

  // Prove the validator actually rejects the two shapes we care about, so the
  // gate cannot pass by accident.
  const duplicateProbe = validateLessonChallengeLinks(
    [{ slug: "probe", challengeSlugs: ["boxes-basic", "boxes-basic"] }],
    knownChallenges,
  );
  if (!duplicateProbe.some((problem) => problem.includes("twice"))) {
    failures.push("validator self-test: duplicate slug was accepted");
  } else {
    console.log("OK   duplicate slug rejected");
  }
  const unknownProbe = validateLessonChallengeLinks(
    [{ slug: "probe", challengeSlugs: ["not-a-real-challenge"] }],
    knownChallenges,
  );
  if (!unknownProbe.some((problem) => problem.includes("unknown challenge"))) {
    failures.push("validator self-test: unknown slug was accepted");
  } else {
    console.log("OK   unknown slug rejected");
  }

  console.log("------------------------");
  if (failures.length > 0) {
    console.log(`${failures.length} problem(s) in lesson → challenge links.`);
    process.exit(1);
  }
  console.log(`All ${LESSON_SEEDS.length} lessons link to real missions.`);
}

main();
