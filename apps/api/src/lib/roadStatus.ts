import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { LESSON_ROAD, ROAD_CHAPTERS, STATUS_LADDER, type RoadStatus } from '../data/road';

/**
 * The single status derivation. Status is earned by **completed chapters**, never
 * by points, so the scoreboard, the parent kid list, Home and the road all agree
 * even when a learner has few or many points. It reads `progress` directly and
 * the authored chapter map, restricted to lessons that still exist.
 *
 * Chapter membership must have exactly one rule. A parent can delete a lesson
 * (`DELETE /api/lessons/:id`), and the road, status and certificates must agree
 * whether the remaining lessons complete the chapter. `chapterLessonSlugs()` is
 * that rule: authored order, but only slugs present in the `lessons` table. A
 * chapter with no remaining lessons is never complete (and cannot divide by zero).
 */
export interface DerivedRoadStatus {
  status: RoadStatus;
  chaptersDone: number;
}

/** Slugs currently present in the lessons table. */
export function existingLessonSlugs(): Set<string> {
  return new Set(
    getDb()
      .select({ slug: schema.lessons.slug })
      .from(schema.lessons)
      .all()
      .map((row) => row.slug),
  );
}

/**
 * The authored chapter where `chapterSlug` matches, filtered to lessons that
 * still exist, in the authored position order. Empty means the chapter has no
 * remaining road work and therefore cannot be complete.
 */
export function chapterLessonSlugs(
  chapterSlug: string,
  existing: ReadonlySet<string> = existingLessonSlugs(),
): string[] {
  return Object.entries(LESSON_ROAD)
    .filter(([slug, road]) => road.chapterSlug === chapterSlug && existing.has(slug))
    .sort(([, a], [, b]) => a.position - b.position)
    .map(([slug]) => slug);
}

export function deriveRoadStatus(profileId: string): DerivedRoadStatus {
  const rows = getDb().select().from(schema.progress).where(eq(schema.progress.profileId, profileId)).all();
  const lessons = new Set<string>();
  const challenges = new Set<string>();
  for (const row of rows) {
    if (row.kind === 'lesson') lessons.add(row.slug);
    else challenges.add(row.slug);
  }

  const present = existingLessonSlugs();
  const completedChapters = ROAD_CHAPTERS.filter((chapter) => {
    const chapterLessons = chapterLessonSlugs(chapter.slug, present);
    return (
      chapterLessons.length > 0 &&
      chapterLessons.every(
        (slug) =>
          lessons.has(slug) &&
          LESSON_ROAD[slug].requiredChallengeSlugs.every((gate) => challenges.has(gate)),
      )
    );
  }).sort((a, b) => a.ord - b.ord);

  const last = completedChapters[completedChapters.length - 1];
  const status = last
    ? STATUS_LADDER.find((candidate) => candidate.id === last.statusId) ?? STATUS_LADDER[0]
    : STATUS_LADDER[0];
  return { status, chaptersDone: completedChapters.length };
}

/** One chapter complete: every remaining lesson understood and every gate passed. */
export function chapterCompleted(profileId: string, chapterSlug: string): boolean {
  const rows = getDb().select().from(schema.progress).where(eq(schema.progress.profileId, profileId)).all();
  const lessons = new Set<string>();
  const challenges = new Set<string>();
  for (const row of rows) {
    if (row.kind === 'lesson') lessons.add(row.slug);
    else challenges.add(row.slug);
  }
  const chapterLessons = chapterLessonSlugs(chapterSlug);
  return (
    chapterLessons.length > 0 &&
    chapterLessons.every(
      (slug) =>
        lessons.has(slug) &&
        LESSON_ROAD[slug].requiredChallengeSlugs.every((gate) => challenges.has(gate)),
    )
  );
}

export function allChaptersCompleted(profileId: string): boolean {
  return ROAD_CHAPTERS.every((chapter) => chapterCompleted(profileId, chapter.slug));
}

/**
 * When the chapter was actually completed: the latest lesson/gate evidence among
 * its remaining lessons. Returns null when the chapter is not complete. Used to
 * tell a grandfathered chapter (pre-P4 cutover) from one earned in 2.0.
 */
export function chapterCompletedAt(profileId: string, chapterSlug: string): number | null {
  if (!chapterCompleted(profileId, chapterSlug)) return null;
  const slugs = new Set(chapterLessonSlugs(chapterSlug));
  const gates = new Set<string>();
  for (const slug of slugs) {
    for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) gates.add(gate);
  }
  const rows = getDb().select().from(schema.progress).where(eq(schema.progress.profileId, profileId)).all();
  let latest = 0;
  for (const row of rows) {
    if (row.kind === 'lesson' && slugs.has(row.slug)) latest = Math.max(latest, row.createdAt);
    if (row.kind === 'challenge' && gates.has(row.slug)) latest = Math.max(latest, row.createdAt);
  }
  return latest > 0 ? latest : null;
}
