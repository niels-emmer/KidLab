/**
 * Integrity checks for the authored Road to Coding map (`data/road.ts`).
 *
 * The map is hand-maintained data, so a typo must stop the boot rather than ship
 * a lesson with no chapter, a duplicate position, or a gate that does not exist.
 * The same validator runs at seed time (throws) and in CI
 * (`scripts/check-road.ts`), exactly like `lib/contentLinks.ts` does for the
 * lesson → challenge links.
 */

import {
  INTENTIONAL_CHOICE_GATES,
  LESSON_ROAD,
  ROAD_CHAPTERS,
  ROAD_LESSON_ORDER,
  STATUS_LADDER,
  type LessonRoad,
  type RoadChapter,
} from '../data/road';

/** Kinds that can carry a real gate (correctness-required, not a single tap). */
const ALLOWED_GATE_KINDS = new Set(['code', 'ruleworld', 'turtle', 'builder', 'sequence', 'htmllab']);

export interface RoadValidationInput {
  /** Every seeded lesson slug. */
  lessonSlugs: readonly string[];
  /** Challenge slug → seeded kind. */
  challengeKinds: ReadonlyMap<string, string>;
  chapters?: ReadonlyArray<RoadChapter>;
  lessonRoad?: Readonly<Record<string, LessonRoad>>;
  lessonOrder?: readonly string[];
}

/**
 * Return one human-readable problem per broken rule. An empty array means the
 * map is sound. Structural only; the independent approved-order comparison lives
 * in `scripts/check-road.ts`.
 */
export function validateRoadMap(input: RoadValidationInput): string[] {
  const chapters = input.chapters ?? ROAD_CHAPTERS;
  const lessonRoad = input.lessonRoad ?? LESSON_ROAD;
  const lessonOrder = input.lessonOrder ?? ROAD_LESSON_ORDER;
  const statusIds = new Set(STATUS_LADDER.map((status) => status.id));
  const lessonSlugs = new Set(input.lessonSlugs);
  const problems: string[] = [];

  // --- Chapters ------------------------------------------------------------
  const chapterBySlug = new Map<string, RoadChapter>();
  const chapterOrds = new Set<number>();
  for (const chapter of chapters) {
    if (chapterBySlug.has(chapter.slug)) {
      problems.push(`chapter '${chapter.slug}' appears twice`);
    }
    chapterBySlug.set(chapter.slug, chapter);
    if (!Number.isInteger(chapter.ord) || chapter.ord < 1) {
      problems.push(`chapter '${chapter.slug}' has an invalid ord '${chapter.ord}'`);
    } else if (chapterOrds.has(chapter.ord)) {
      problems.push(`chapter ord ${chapter.ord} is used twice`);
    }
    chapterOrds.add(chapter.ord);
    if (!statusIds.has(chapter.statusId)) {
      problems.push(`chapter '${chapter.slug}' has unknown status '${chapter.statusId}'`);
    }
    if (!chapter.art) problems.push(`chapter '${chapter.slug}' has no art key`);
  }
  for (let ord = 1; ord <= chapters.length; ord += 1) {
    if (!chapterOrds.has(ord)) problems.push(`chapter ord ${ord} is missing (ords must be contiguous)`);
  }

  // --- Lessons ------------------------------------------------------------
  const lessonsByChapter = new Map<string, Array<{ slug: string; road: LessonRoad }>>();
  for (const slug of Object.keys(lessonRoad)) {
    const road = lessonRoad[slug];
    if (!lessonSlugs.has(slug)) {
      problems.push(`road map lists unknown lesson '${slug}'`);
      continue;
    }
    if (!chapterBySlug.has(road.chapterSlug)) {
      problems.push(`lesson '${slug}' names unknown chapter '${road.chapterSlug}'`);
    }
    if (!Number.isInteger(road.position) || road.position < 1) {
      problems.push(`lesson '${slug}' has an invalid chapter position '${road.position}'`);
    }
    if (!road.heroArt) problems.push(`lesson '${slug}' has no hero art key`);
    const bucket = lessonsByChapter.get(road.chapterSlug) ?? [];
    bucket.push({ slug, road });
    lessonsByChapter.set(road.chapterSlug, bucket);

    // --- Gates -----------------------------------------------------------
    const seenGates = new Set<string>();
    for (const gate of road.requiredChallengeSlugs) {
      if (!input.challengeKinds.has(gate)) {
        problems.push(`lesson '${slug}' requires unknown challenge '${gate}'`);
        continue;
      }
      if (seenGates.has(gate)) problems.push(`lesson '${slug}' lists gate '${gate}' twice`);
      seenGates.add(gate);
      const kind = input.challengeKinds.get(gate) ?? 'code';
      if (kind === 'choice' && !INTENTIONAL_CHOICE_GATES.has(gate)) {
        problems.push(
          `lesson '${slug}' gate '${gate}' is a choice puzzle; add it to INTENTIONAL_CHOICE_GATES with a reason`,
        );
      } else if (!ALLOWED_GATE_KINDS.has(kind) && kind !== 'choice') {
        problems.push(`lesson '${slug}' gate '${gate}' has unsupported kind '${kind}'`);
      }
    }
  }

  // Every seeded lesson must be placed exactly once.
  for (const slug of lessonSlugs) {
    if (!lessonRoad[slug]) problems.push(`lesson '${slug}' is not placed in any chapter`);
  }

  // Each chapter must be non-empty with contiguous positions 1..n.
  for (const chapter of chapters) {
    const bucket = lessonsByChapter.get(chapter.slug) ?? [];
    if (bucket.length === 0) {
      problems.push(`chapter '${chapter.slug}' has no lessons`);
      continue;
    }
    const positions = bucket
      .map(({ slug, road }) => ({ slug, position: road.position }))
      .sort((a, b) => a.position - b.position);
    const seenPositions = new Set<number>();
    for (const { slug, position } of positions) {
      if (seenPositions.has(position)) {
        problems.push(`chapter '${chapter.slug}' has two lessons at position ${position}`);
      }
      seenPositions.add(position);
    }
    for (let position = 1; position <= bucket.length; position += 1) {
      if (!seenPositions.has(position)) {
        problems.push(`chapter '${chapter.slug}' is missing position ${position}`);
      }
    }
    // A position above the bucket size is also a gap in the other direction.
    const maxPosition = Math.max(...positions.map((entry) => entry.position));
    if (maxPosition > bucket.length) {
      problems.push(`chapter '${chapter.slug}' skips a position (max ${maxPosition} > ${bucket.length})`);
    }
  }

  // The derived order must include every lesson exactly once.
  const seenOrder = new Set<string>();
  for (const slug of lessonOrder) {
    if (seenOrder.has(slug)) problems.push(`road lesson order lists '${slug}' twice`);
    seenOrder.add(slug);
    if (!lessonSlugs.has(slug)) problems.push(`road lesson order lists unknown lesson '${slug}'`);
  }
  for (const slug of lessonSlugs) {
    if (!seenOrder.has(slug)) problems.push(`road lesson order omits '${slug}'`);
  }

  return problems;
}
