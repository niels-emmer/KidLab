// Gate for the Learn ↔ Play ↔ Make contract (docs/PLAN-LEARNING-FLOW.md).
// Runs dependency-free with Node's built-in type stripping
// (`node --experimental-strip-types`), so it needs no test framework and no new
// devDependency. Wired into CI after `check:templates` and runnable as
//   npm --prefix apps/web run check:flow
//
// What it asserts:
//   1. exactly 19 lessons, exactly 34 challenges, all slugs unique kebab-case;
//   2. every lesson has at least one mission and exactly one primary Make;
//   3. every mission slug the table names is a classified challenge;
//   4. every Make route is `starter`, a live gallery id, or a declared Phase-4
//      sandbox (`PENDING_GALLERY_TEMPLATES`); no lesson lists one twice;
//   5. every challenge resolves to a Make route, or is listed in
//      `PLAY_ONLY_CHALLENGES` with a reason;
//   6. every live gallery template is referenced by at least one lesson;
//   7. the seed mirror in apps/api/src/data/lesson-make.json matches this table;
//   8. the pending list is exactly the set of referenced ids that have not shipped
//      (so adding a sandbox to the gallery forces the list to be pruned);
//   9. the API mirrors agree with this table — lesson makes
//      (apps/api/src/data/lesson-make.json) and challenge kinds
//      (apps/api/src/data/challenge-kinds.json), the latter also asserted against
//      CHALLENGE_SEEDS at boot.
//
// Note: the canonical lesson → mission mapping stays in
// apps/api/src/data/curriculum.ts (LESSON_CHALLENGE_LINKS) and is gated by
// `check:content`. This table's mission lists are the review copy, so a mission
// edit belongs in curriculum.ts first.
//
// Exit code 1 on any failure.

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  CHALLENGE_KINDS,
  CHALLENGE_MAKE,
  CHALLENGE_MAKE_OVERRIDES,
  EXPECTED_CHALLENGE_COUNT,
  EXPECTED_LESSON_COUNT,
  LESSON_FLOW,
  MAKE_FROM_STARTER,
  PENDING_GALLERY_TEMPLATES,
  PLAY_ONLY_CHALLENGES,
  challengeMakeRoute,
  isLiveTemplate,
  type LessonFlow,
} from "../src/lib/flow.ts";
import { TEMPLATES } from "../src/lib/templates.ts";
import { LESSON_QUESTION_CHIPS } from "../src/lib/lessonQuestions.ts";

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

interface MirrorEntry {
  makeTemplateId: string;
  alternativeTemplateIds: string[];
}

function routeStatus(route: string): "live" | "pending" | "unknown" {
  if (route === MAKE_FROM_STARTER || isLiveTemplate(route)) return "live";
  if ((PENDING_GALLERY_TEMPLATES as readonly string[]).includes(route)) return "pending";
  return "unknown";
}

/** Validate one lesson row. Exported shape so the self-test can probe it. */
function lessonProblems(slug: string, entry: LessonFlow): string[] {
  const problems: string[] = [];
  if (!KEBAB.test(slug)) problems.push(`lesson slug '${slug}' is not kebab-case`);
  if (!entry.challengeSlugs || entry.challengeSlugs.length === 0) {
    problems.push(`lesson '${slug}' has no mission`);
  }
  for (const mission of entry.challengeSlugs ?? []) {
    if (!(mission in CHALLENGE_KINDS)) {
      problems.push(`lesson '${slug}' names unclassified mission '${mission}'`);
    }
  }
  const primary = entry.makeTemplateId;
  if (typeof primary !== "string" || primary.length === 0) {
    problems.push(`lesson '${slug}' has no primary Make`);
  } else {
    const status = routeStatus(primary);
    if (status === "unknown") {
      problems.push(`lesson '${slug}' primary Make '${primary}' is not a template`);
    }
  }
  const alternatives = entry.alternativeTemplateIds ?? [];
  if (new Set(alternatives).size !== alternatives.length) {
    problems.push(`lesson '${slug}' lists an alternative twice`);
  }
  for (const alternative of alternatives) {
    if (routeStatus(alternative) === "unknown") {
      problems.push(`lesson '${slug}' alternative '${alternative}' is not a template`);
    }
    if (alternative === primary) {
      problems.push(`lesson '${slug}' repeats its primary as an alternative`);
    }
  }
  return problems;
}

function readApiMirror(): Record<string, MirrorEntry> {
  const path = fileURLToPath(
    new URL("../../../apps/api/src/data/lesson-make.json", import.meta.url),
  );
  return JSON.parse(fs.readFileSync(path, "utf8")) as Record<string, MirrorEntry>;
}

function readApiChallengeKinds(): Record<string, string> {
  const path = fileURLToPath(
    new URL("../../../apps/api/src/data/challenge-kinds.json", import.meta.url),
  );
  return JSON.parse(fs.readFileSync(path, "utf8")) as Record<string, string>;
}

function main(): void {
  const failures: string[] = [];

  console.log("Learn → Play → Make flow");
  console.log("------------------------");

  // 1 + 2. Lesson table.
  const lessonSlugs = Object.keys(LESSON_FLOW);
  const ordered = [...lessonSlugs];
  let pendingLessons = 0;
  for (const slug of ordered) {
    const problems = lessonProblems(slug, LESSON_FLOW[slug]);
    if (problems.length > 0) {
      failures.push(...problems);
      console.log(`FAIL ${slug}`);
      for (const problem of problems) console.log(`     - ${problem}`);
      continue;
    }
    const primary = LESSON_FLOW[slug].makeTemplateId;
    const status = routeStatus(primary);
    if (status === "pending") pendingLessons += 1;
    const secondary = (LESSON_FLOW[slug].alternativeTemplateIds ?? []).join(", ");
    console.log(
      `OK   ${slug} -> make ${primary}${status === "pending" ? " (pending)" : ""}` +
        (secondary ? ` | another way: ${secondary}` : ""),
    );
  }
  console.log("------------------------");
  console.log(
    `${lessonSlugs.length}/${EXPECTED_LESSON_COUNT} lessons, ${pendingLessons} awaiting a Phase-4 sandbox`,
  );
  if (lessonSlugs.length !== EXPECTED_LESSON_COUNT) {
    failures.push(`${lessonSlugs.length} lessons in LESSON_FLOW, expected ${EXPECTED_LESSON_COUNT}`);
  }
  if (new Set(lessonSlugs).size !== lessonSlugs.length) {
    failures.push("duplicate lesson slug in LESSON_FLOW");
  }

  // 3 + 4 + 5. Challenge table.
  const challengeSlugs = Object.keys(CHALLENGE_KINDS);
  console.log("");
  console.log("Play → Make");
  console.log("------------------------");
  let playOnly = 0;
  for (const slug of challengeSlugs) {
    const kind = CHALLENGE_KINDS[slug];
    if (!(kind in CHALLENGE_MAKE) && !(slug in CHALLENGE_MAKE_OVERRIDES)) {
      failures.push(`challenge '${slug}' has kind '${kind}' with no Make default`);
      console.log(`FAIL ${slug} — unknown kind '${kind}'`);
      continue;
    }
    const route = challengeMakeRoute(slug, kind);
    if (route === null) {
      const reason = PLAY_ONLY_CHALLENGES[slug];
      if (!reason) {
        failures.push(`challenge '${slug}' resolves to no Make and has no play-only reason`);
        console.log(`FAIL ${slug} — no Make route and no play-only reason`);
      } else {
        playOnly += 1;
        console.log(`OK   ${slug} (${kind}) -> play only: ${reason}`);
      }
      continue;
    }
    const status = routeStatus(route);
    if (status === "unknown") {
      failures.push(`challenge '${slug}' routes to unknown template '${route}'`);
      console.log(`FAIL ${slug} (${kind}) -> unknown template '${route}'`);
      continue;
    }
    console.log(`OK   ${slug} (${kind}) -> ${route}${status === "pending" ? " (pending)" : ""}`);
  }
  console.log("------------------------");
  console.log(
    `${challengeSlugs.length}/${EXPECTED_CHALLENGE_COUNT} challenges, ${playOnly} explicitly play-only`,
  );
  if (challengeSlugs.length !== EXPECTED_CHALLENGE_COUNT) {
    failures.push(
      `${challengeSlugs.length} challenges in CHALLENGE_KINDS, expected ${EXPECTED_CHALLENGE_COUNT}`,
    );
  }
  for (const slug of Object.keys(PLAY_ONLY_CHALLENGES)) {
    if (!(slug in CHALLENGE_KINDS)) failures.push(`play-only entry '${slug}' is not a challenge`);
  }
  for (const slug of Object.keys(CHALLENGE_MAKE_OVERRIDES)) {
    if (!(slug in CHALLENGE_KINDS)) failures.push(`override '${slug}' is not a challenge`);
  }

  // 6. Every live gallery template is reachable from a lesson.
  const referenced = new Set<string>();
  for (const entry of Object.values(LESSON_FLOW)) {
    if (entry.makeTemplateId !== MAKE_FROM_STARTER) referenced.add(entry.makeTemplateId);
    for (const alternative of entry.alternativeTemplateIds ?? []) referenced.add(alternative);
  }
  const orphanTemplates = TEMPLATES.map((template) => template.id).filter(
    (id) => !referenced.has(id),
  );
  const missingPending = (PENDING_GALLERY_TEMPLATES as readonly string[]).filter(
    (id) => !referenced.has(id),
  );
  if (orphanTemplates.length === 0) {
    console.log(`OK   all ${TEMPLATES.length} gallery templates are referenced by a lesson`);
  } else {
    failures.push(`templates no lesson references: ${orphanTemplates.join(", ")}`);
    console.log(`FAIL unreferenced templates: ${orphanTemplates.join(", ")}`);
  }
  if (missingPending.length > 0) {
    failures.push(`pending templates no lesson references: ${missingPending.join(", ")}`);
  }

  // 8. Pending list is exactly the referenced set that has not shipped.
  const actuallyPending = [...referenced]
    .filter((id) => id !== MAKE_FROM_STARTER && !isLiveTemplate(id))
    .sort();
  const declaredPending = [...PENDING_GALLERY_TEMPLATES].sort();
  if (actuallyPending.join(",") !== declaredPending.join(",")) {
    failures.push(
      `PENDING_GALLERY_TEMPLATES is ${declaredPending.join(", ")} but the referenced ` +
        `unshipped ids are ${actuallyPending.join(", ") || "(none)"}`,
    );
  } else {
    console.log(
      `OK   pending sandboxes: ${declaredPending.join(", ") || "(none — every referenced template is live)"}`,
    );
  }

  // 7. The API seed mirror must agree with this table.
  let mirror: Record<string, MirrorEntry> = {};
  try {
    mirror = readApiMirror();
  } catch (error) {
    failures.push(`could not read the API mirror: ${String(error)}`);
  }
  const mirrorKeys = Object.keys(mirror);
  const mirrorDrift: string[] = [];
  for (const slug of lessonSlugs) {
    const entry = mirror[slug];
    if (!entry) {
      mirrorDrift.push(`${slug} missing from lesson-make.json`);
      continue;
    }
    if (entry.makeTemplateId !== LESSON_FLOW[slug].makeTemplateId) {
      mirrorDrift.push(
        `${slug} makeTemplateId '${entry.makeTemplateId}' != '${LESSON_FLOW[slug].makeTemplateId}'`,
      );
    }
    const a = (entry.alternativeTemplateIds ?? []).join(",");
    const b = (LESSON_FLOW[slug].alternativeTemplateIds ?? []).join(",");
    if (a !== b) mirrorDrift.push(`${slug} alternatives '${a}' != '${b}'`);
  }
  for (const slug of mirrorKeys) {
    if (!(slug in LESSON_FLOW)) mirrorDrift.push(`${slug} in lesson-make.json but not in flow.ts`);
  }
  if (mirrorDrift.length === 0) {
    console.log(`OK   API seed mirror matches (${mirrorKeys.length} lessons)`);
  } else {
    failures.push(...mirrorDrift);
    console.log("FAIL API seed mirror drift");
    for (const problem of mirrorDrift) console.log(`     - ${problem}`);
  }

  // 9. The API seed mirror of challenge kinds must agree with this table. The seed
  // asserts the same file against CHALLENGE_SEEDS at boot, so a drift here, there
  // or in the curriculum fails somewhere that matters.
  let kindMirror: Record<string, string> = {};
  try {
    kindMirror = readApiChallengeKinds();
  } catch (error) {
    failures.push(`could not read the challenge-kind mirror: ${String(error)}`);
  }
  const kindDrift: string[] = [];
  for (const slug of Object.keys(CHALLENGE_KINDS)) {
    if (!(slug in kindMirror)) kindDrift.push(`${slug} missing from challenge-kinds.json`);
    else if (kindMirror[slug] !== CHALLENGE_KINDS[slug]) {
      kindDrift.push(`${slug} is '${CHALLENGE_KINDS[slug]}' here, '${kindMirror[slug]}' in the mirror`);
    }
  }
  for (const slug of Object.keys(kindMirror)) {
    if (!(slug in CHALLENGE_KINDS)) kindDrift.push(`${slug} in challenge-kinds.json but not here`);
  }
  if (kindDrift.length === 0) {
    console.log(`OK   API challenge-kind mirror matches (${Object.keys(kindMirror).length})`);
  } else {
    failures.push(...kindDrift);
    console.log("FAIL API challenge-kind mirror drift");
    for (const problem of kindDrift) console.log(`     - ${problem}`);
  }

  // P3: every real lesson has three curated ask chips, and no invented lessons.
  const lessonKeys = new Set(Object.keys(LESSON_FLOW));
  const chipKeys = new Set(Object.keys(LESSON_QUESTION_CHIPS));
  const chipProblems: string[] = [];
  for (const slug of lessonKeys) {
    const chips = LESSON_QUESTION_CHIPS[slug];
    if (!chips) chipProblems.push(`lesson '${slug}' has no ask chips`);
    else if (chips.length !== 3) chipProblems.push(`lesson '${slug}' has ${chips.length} ask chips (want 3)`);
    else if (chips.some((chip) => !chip.trim())) chipProblems.push(`lesson '${slug}' has an empty ask chip`);
  }
  for (const slug of chipKeys) {
    if (!lessonKeys.has(slug)) chipProblems.push(`ask chips for unknown lesson '${slug}'`);
  }
  if (chipProblems.length === 0) {
    console.log(`OK   ask chips cover all ${lessonKeys.size} lessons`);
  } else {
    failures.push(...chipProblems);
    console.log("FAIL ask chips");
    for (const problem of chipProblems) console.log(`     - ${problem}`);
  }

  // Prove the checker rejects a bad row, so the gate cannot pass by accident.
  // Each probe uses its own id so a message cannot satisfy two assertions at once.
  const probe = lessonProblems("probe", {
    challengeSlugs: ["not-a-real-challenge"],
    makeTemplateId: "not-a-real-primary",
    alternativeTemplateIds: ["not-a-real-alternative"],
  });
  const probeCoversRoutes =
    probe.includes("lesson 'probe' names unclassified mission 'not-a-real-challenge'") &&
    probe.includes("lesson 'probe' primary Make 'not-a-real-primary' is not a template") &&
    probe.includes("lesson 'probe' alternative 'not-a-real-alternative' is not a template");
  if (probeCoversRoutes) {
    console.log("OK   self-test: bad lesson rows are rejected");
  } else {
    failures.push(`self-test: validator accepted an invalid row (${probe.join("; ")})`);
  }

  console.log("------------------------");
  if (failures.length > 0) {
    console.log(`${failures.length} problem(s) in the learning flow.`);
    process.exit(1);
  }
  console.log(
    `Flow contract holds: ${lessonSlugs.length} lessons → missions → makes, ` +
      `${challengeSlugs.length} challenges classified.`,
  );
}

main();
