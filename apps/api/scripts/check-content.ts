// Gate for lesson → challenge continuity and lesson prose. Run with tsx (already
// an API devDependency):
//   npm --prefix apps/api run check:content
//
// It asserts:
//   1. lesson slugs are unique;
//   2. every lesson has at least one linked mission (the current curriculum maps all 19);
//   3. every `challengeSlugs` entry is a real CHALLENGE_SEEDS slug;
//   4. no lesson lists the same mission twice, and no mission is claimed by two lessons;
//   5. every lesson body names at least one of its linked missions (the exact
//      `challenges.title`, resolved from the seed — never a hand-maintained copy);
//   6. every lesson body names its primary Make (the gallery template title from
//      apps/api/src/routes/config.ts, or the lesson starter's own title for a
//      `starter` Make);
//   7. no lesson body names a mission it does not link to (exact title match).
//   8. every lesson has a complete "A closer look" concept block: an intro of at
//      least 40 characters, 2-3 headers, 3-4 rows, every row as wide as the
//      headers, short cells, and no duplicate or placeholder rows.
//
// The seed runs the link validator and throws at boot, so a bad mapping cannot
// ship even if CI is skipped. Exit code 1 on any failure.

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHALLENGE_SEEDS, LESSON_CHALLENGE_LINKS, LESSON_SEEDS } from "../src/data/curriculum";
import { LESSON_CONCEPTS, type LessonConcept } from "../src/data/lesson-concepts";
import { LESSON_MAKE, MAKE_FROM_STARTER } from "../src/data/flow";
import { validateLessonChallengeLinks } from "../src/lib/contentLinks";
import { lessonConceptProblems } from "../src/lib/lessonConcepts";

interface ProseLesson {
  slug: string;
  contentMd: string;
  challengeSlugs?: string[];
  starter?: { title?: string };
}

type MakeMap = Record<string, { makeTemplateId?: string } | undefined>;

/**
 * The authored gallery titles, read from the API's own template catalogue. It is
 * the same list the config route serves; `check:templates` proves the web mirror
 * matches it, so a Make name in prose cannot drift from what the child sees.
 */
function readTemplateTitles(): Record<string, string> {
  const path = fileURLToPath(new URL("../src/routes/config.ts", import.meta.url));
  const source = fs.readFileSync(path, "utf8");
  const start = source.indexOf("const TEMPLATES = [");
  const end = start === -1 ? -1 : source.indexOf("];", start);
  if (start === -1 || end === -1) {
    throw new Error("could not locate the TEMPLATES array in src/routes/config.ts");
  }
  const block = source.slice(start, end);
  const entry = /\{\s*id:\s*'([^']+)',\s*title:\s*'([^']+)'/g;
  const titles: Record<string, string> = {};
  let match: RegExpExecArray | null;
  while ((match = entry.exec(block)) !== null) titles[match[1]] = match[2];
  return titles;
}

/** The primary Make's display title for a lesson, or '' when it cannot resolve. */
function makeTitleFor(lesson: ProseLesson, make: MakeMap, templateTitles: Record<string, string>): string {
  const entry = make[lesson.slug];
  if (!entry || !entry.makeTemplateId) return "";
  if (entry.makeTemplateId === MAKE_FROM_STARTER) return lesson.starter?.title ?? "";
  return templateTitles[entry.makeTemplateId] ?? "";
}

/**
 * Every prose rule, factored out so the self-test can prove it rejects each bad
 * shape. `challengeTitles` is slug → exact title, `make` is slug → make entry.
 */
function lessonProseProblems(
  lesson: ProseLesson,
  challengeTitles: Map<string, string>,
  make: MakeMap,
  templateTitles: Record<string, string>,
): string[] {
  const problems: string[] = [];
  const content = lesson.contentMd ?? "";
  const linked = lesson.challengeSlugs ?? [];

  const linkedTitles = linked
    .map((slug) => challengeTitles.get(slug))
    .filter((title): title is string => Boolean(title));
  if (linkedTitles.length === 0) {
    problems.push(`lesson '${lesson.slug}' links no real mission title`);
  } else if (!linkedTitles.some((title) => content.includes(title))) {
    problems.push(
      `lesson '${lesson.slug}' names none of its missions (${linkedTitles.join(" / ")})`,
    );
  }

  const makeTitle = makeTitleFor(lesson, make, templateTitles);
  if (!makeTitle) {
    problems.push(`lesson '${lesson.slug}' has no resolvable Make title`);
  } else if (!content.includes(makeTitle)) {
    problems.push(`lesson '${lesson.slug}' does not name its Make '${makeTitle}'`);
  }

  for (const challenge of challengeTitles) {
    const [slug, title] = challenge;
    if (linked.includes(slug)) continue;
    if (content.includes(title)) {
      problems.push(`lesson '${lesson.slug}' names unlinked mission '${title}'`);
    }
  }

  return problems;
}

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

  // --- Prose: every lesson names its mission and its Make -------------------
  console.log("");
  console.log("Lesson prose names its mission and Make");
  console.log("------------------------");
  let templateTitles: Record<string, string> = {};
  try {
    templateTitles = readTemplateTitles();
  } catch (error) {
    failures.push(`could not read the template titles: ${String(error)}`);
  }
  const challengeTitles = new Map(CHALLENGE_SEEDS.map((challenge) => [challenge.slug, challenge.title]));

  let namedBoth = 0;
  for (const lesson of ordered) {
    const proseProblems = lessonProseProblems(lesson, challengeTitles, LESSON_MAKE, templateTitles);
    if (proseProblems.length === 0) {
      namedBoth += 1;
      const makeTitle = makeTitleFor(lesson, LESSON_MAKE, templateTitles);
      const namedMissions = (lesson.challengeSlugs ?? [])
        .map((slug) => challengeTitles.get(slug))
        .filter((title): title is string => Boolean(title) && lesson.contentMd.includes(title));
      console.log(`OK   ${lesson.slug} -> mission [${namedMissions.join(" / ")}] | make [${makeTitle}]`);
    } else {
      failures.push(...proseProblems);
      console.log(`FAIL ${lesson.slug}`);
      for (const problem of proseProblems) console.log(`     - ${problem}`);
    }
  }
  console.log("------------------------");
  console.log(`${namedBoth}/${LESSON_SEEDS.length} lessons name a linked mission and their Make`);

  // --- Concepts: every lesson has a complete "A closer look" block ----------
  console.log("");
  console.log("A closer look (concept paragraph + examples table)");
  console.log("------------------------");
  let conceptOk = 0;
  for (const lesson of ordered) {
    const problems = lessonConceptProblems(lesson.slug, lesson.concept);
    if (problems.length === 0) {
      conceptOk += 1;
      const concept = lesson.concept!;
      console.log(
        `OK   ${lesson.slug} -> ${concept.rows.length} rows × ${concept.headers.length} columns`,
      );
    } else {
      failures.push(...problems);
      console.log(`FAIL ${lesson.slug}`);
      for (const problem of problems) console.log(`     - ${problem}`);
    }
  }
  console.log("------------------------");
  console.log(`${conceptOk}/${LESSON_SEEDS.length} lessons have a complete concept block`);

  const conceptKeys = new Set(Object.keys(LESSON_CONCEPTS));
  for (const slug of seenLessons) {
    if (!conceptKeys.has(slug)) failures.push(`lesson '${slug}' is missing from LESSON_CONCEPTS`);
  }
  for (const slug of conceptKeys) {
    if (!seenLessons.has(slug)) failures.push(`LESSON_CONCEPTS key '${slug}' is not a lesson`);
  }

  // Prove the prose checker rejects each bad shape, so the gate cannot pass by
  // accident. Synthetic lessons use a make entry that resolves to a real title.
  const probeChallenges = new Map([
    ["probe-mission", "Probe Mission"],
    ["other-mission", "Other Mission"],
  ]);
  const probeMake: MakeMap = { probe: { makeTemplateId: "rule-playground" } };
  const probeTitles = { "rule-playground": "Rule Playground" };
  const missingMission = lessonProseProblems(
    { slug: "probe", contentMd: "Build it in **Rule Playground**.", challengeSlugs: ["probe-mission"] },
    probeChallenges,
    probeMake,
    probeTitles,
  );
  if (!missingMission.some((problem) => problem.includes("names none of its missions"))) {
    failures.push("prose self-test: a lesson naming no mission was accepted");
  } else {
    console.log("OK   lesson naming no mission rejected");
  }
  const missingMake = lessonProseProblems(
    { slug: "probe", contentMd: "Try **Probe Mission**.", challengeSlugs: ["probe-mission"] },
    probeChallenges,
    probeMake,
    probeTitles,
  );
  if (!missingMake.some((problem) => problem.includes("does not name its Make"))) {
    failures.push("prose self-test: a lesson naming no Make was accepted");
  } else {
    console.log("OK   lesson naming no Make rejected");
  }
  const unlinked = lessonProseProblems(
    {
      slug: "probe",
      contentMd: "Try **Probe Mission** and **Other Mission**, then **Rule Playground**.",
      challengeSlugs: ["probe-mission"],
    },
    probeChallenges,
    probeMake,
    probeTitles,
  );
  if (!unlinked.some((problem) => problem.includes("names unlinked mission"))) {
    failures.push("prose self-test: a lesson naming an unlinked mission was accepted");
  } else {
    console.log("OK   lesson naming an unlinked mission rejected");
  }

  // Prove the concept gate rejects each bad shape.
  const goodConcept: LessonConcept = {
    intro: "A short paragraph that is definitely long enough to pass the gate.",
    headers: ["WHEN", "THEN"],
    rows: [
      ["a", "b"],
      ["c", "d"],
      ["e", "f"],
    ],
  };
  if (lessonConceptProblems("probe", goodConcept).length > 0) {
    failures.push("concept self-test: a valid block was rejected");
  }
  const fewRows = lessonConceptProblems("probe", { ...goodConcept, rows: [["a", "b"], ["c", "d"]] });
  if (!fewRows.some((problem) => problem.includes("need 3-4"))) {
    failures.push("concept self-test: a 2-row block was accepted");
  }
  const shortIntro = lessonConceptProblems("probe", { ...goodConcept, intro: "Too short" });
  if (!shortIntro.some((problem) => problem.includes("at least 40"))) {
    failures.push("concept self-test: a short intro was accepted");
  }
  const raggedRow = lessonConceptProblems("probe", {
    ...goodConcept,
    rows: [["a", "b"], ["c"], ["e", "f"]],
  });
  if (!raggedRow.some((problem) => problem.includes("cells"))) {
    failures.push("concept self-test: a ragged row was accepted");
  }
  const duplicateRow = lessonConceptProblems("probe", {
    ...goodConcept,
    rows: [["a", "b"], ["a", "b"], ["e", "f"]],
  });
  if (!duplicateRow.some((problem) => problem.includes("duplicates"))) {
    failures.push("concept self-test: a duplicate row was accepted");
  }
  const placeholderRow = lessonConceptProblems("probe", {
    ...goodConcept,
    rows: [["a", "b"], ["TODO", "f"], ["e", "f"]],
  });
  if (!placeholderRow.some((problem) => problem.includes("placeholder"))) {
    failures.push("concept self-test: a placeholder row was accepted");
  }
  const missingConcept = lessonConceptProblems("probe", undefined);
  if (!missingConcept.some((problem) => problem.includes("no concept block"))) {
    failures.push("concept self-test: a missing block was accepted");
  }
  console.log("OK   concept self-tests reject short, ragged, duplicate and placeholder blocks");

  // Prove the validator actually rejects the two link shapes we care about.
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
  console.log(
    `All ${LESSON_SEEDS.length} lessons link to real missions, name them in prose, and ship a concept block.`,
  );
}

main();
