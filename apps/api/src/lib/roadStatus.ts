import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { LESSON_ROAD, ROAD_CHAPTERS, STATUS_LADDER, type RoadStatus } from '../data/road';

/**
 * The single status derivation. Status is earned by **completed chapters**, never
 * by points, so the scoreboard, the parent kid list, Home and the road all agree
 * even when a learner has few or many points. It reads `progress` directly and
 * the authored chapter map, so it has no dependency on gamification or the
 * road award helpers.
 */
export interface DerivedRoadStatus {
  status: RoadStatus;
  chaptersDone: number;
}

export function deriveRoadStatus(profileId: string): DerivedRoadStatus {
  const rows = getDb().select().from(schema.progress).where(eq(schema.progress.profileId, profileId)).all();
  const lessons = new Set<string>();
  const challenges = new Set<string>();
  for (const row of rows) {
    if (row.kind === 'lesson') lessons.add(row.slug);
    else challenges.add(row.slug);
  }

  const completedChapters = ROAD_CHAPTERS.filter((chapter) => {
    const chapterLessons = Object.entries(LESSON_ROAD).filter(([, road]) => road.chapterSlug === chapter.slug);
    return (
      chapterLessons.length > 0 &&
      chapterLessons.every(
        ([slug, road]) =>
          lessons.has(slug) && road.requiredChallengeSlugs.every((gate) => challenges.has(gate)),
      )
    );
  }).sort((a, b) => a.ord - b.ord);

  const last = completedChapters[completedChapters.length - 1];
  const status = last
    ? STATUS_LADDER.find((candidate) => candidate.id === last.statusId) ?? STATUS_LADDER[0]
    : STATUS_LADDER[0];
  return { status, chaptersDone: completedChapters.length };
}

/** One chapter complete: every lesson understood and every required gate passed. */
export function chapterCompleted(profileId: string, chapterSlug: string): boolean {
  const rows = getDb().select().from(schema.progress).where(eq(schema.progress.profileId, profileId)).all();
  const lessons = new Set<string>();
  const challenges = new Set<string>();
  for (const row of rows) {
    if (row.kind === 'lesson') lessons.add(row.slug);
    else challenges.add(row.slug);
  }
  const chapterLessons = Object.entries(LESSON_ROAD).filter(([, road]) => road.chapterSlug === chapterSlug);
  return (
    chapterLessons.length > 0 &&
    chapterLessons.every(
      ([slug, road]) =>
        lessons.has(slug) && road.requiredChallengeSlugs.every((gate) => challenges.has(gate)),
    )
  );
}

export function allChaptersCompleted(profileId: string): boolean {
  return ROAD_CHAPTERS.every((chapter) => chapterCompleted(profileId, chapter.slug));
}
