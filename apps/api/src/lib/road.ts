import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import {
  LESSON_ROAD,
  ROAD_CHAPTERS,
  ROAD_LESSON_ORDER,
  STATUS_LADDER,
  type RoadStatus,
} from '../data/road';

/**
 * Derived Road to Coding state (KidLab 2.0, P1).
 *
 * Nothing here is stored: lesson/chapter state, the resume point and the status
 * ladder are computed from `progress` rows on every call. `progress(kind='lesson')`
 * means "the child pressed *I understand*"; `progress(kind='challenge')` means a
 * gating exercise passed. Because both are real evidence, a 1.6 profile is
 * grandfathered automatically — no retro-pay, no reset.
 *
 * `ensureLessonMastery()` is the single predicate behind both entry points
 * (`POST /api/progress` and a passed challenge). It is idempotent by construction:
 * it reads evidence and never inserts an award. P4 will hang the
 * `lesson_mastered` / `chapter` / `road` awards off this same helper.
 */

export type RoadLessonState = 'locked' | 'available' | 'in-progress' | 'mastered';
export type RoadChapterState = 'complete' | 'current' | 'locked';

export interface LessonMastery {
  slug: string;
  understood: boolean;
  gatesPassed: boolean;
  mastered: boolean;
}

export interface RoadLessonView {
  slug: string;
  title: string;
  position: number;
  state: RoadLessonState;
  understood: boolean;
  gateCount: number;
  gatesPassed: number;
  requiredChallengeSlugs: string[];
  /** For a locked lesson: the lesson whose mastery opens it. */
  unlockedBy: { slug: string; title: string } | null;
}

export interface RoadChapterView {
  slug: string;
  title: string;
  themeLine: string;
  order: number;
  statusId: string;
  accent: string;
  art: string;
  state: RoadChapterState;
  progress: { done: number; total: number; percent: number };
  lessons: RoadLessonView[];
}

export interface RoadView {
  status: RoadStatus;
  nextStatus: (RoadStatus & { lessonsAway: number }) | null;
  progress: {
    lessonsDone: number;
    lessonsTotal: number;
    exercisesDone: number;
    exercisesTotal: number;
    percent: number;
  };
  resume: { chapterSlug: string; lessonSlug: string; step: number; stepTotal: number } | null;
  chapters: RoadChapterView[];
}

/** The lesson columns the road needs, read once per build. */
interface LessonRow {
  slug: string;
  title: string;
  ord: number;
  chapterSlug: string | null;
  chapterPosition: number | null;
  requiredChallengeSlugs: string[];
  heroArt: string | null;
}

function lessonRows(): Map<string, LessonRow> {
  const rows = getDb().select().from(schema.lessons).all();
  const map = new Map<string, LessonRow>();
  for (const row of rows) {
    const fallback = LESSON_ROAD[row.slug];
    map.set(row.slug, {
      slug: row.slug,
      title: row.title,
      ord: row.ord,
      // An older database that has not run content_revision 9 yet still gets a
      // working road from the authored map; the seed overwrites the columns.
      chapterSlug: row.chapterSlug ?? fallback?.chapterSlug ?? null,
      chapterPosition: row.chapterPosition ?? fallback?.position ?? null,
      requiredChallengeSlugs:
        (row.requiredChallengeSlugs as string[] | null)?.length
          ? (row.requiredChallengeSlugs as string[])
          : fallback?.requiredChallengeSlugs ?? [],
      heroArt: row.heroArt ?? fallback?.heroArt ?? null,
    });
  }
  return map;
}

interface ProgressSets {
  lessons: Set<string>;
  challenges: Set<string>;
}

function progressSets(profileId: string): ProgressSets {
  const rows = getDb().select().from(schema.progress).where(eq(schema.progress.profileId, profileId)).all();
  const lessons = new Set<string>();
  const challenges = new Set<string>();
  for (const row of rows) {
    if (row.kind === 'lesson') lessons.add(row.slug);
    else challenges.add(row.slug);
  }
  return { lessons, challenges };
}

/** The canonical road order, restricted to lessons that exist in this database. */
function orderedSupportedSlugs(rows: Map<string, LessonRow>): string[] {
  return ROAD_LESSON_ORDER.filter((slug) => rows.has(slug));
}

/**
 * Evaluate one lesson from the two kinds of evidence. Pure and idempotent: safe
 * to call from the understand route, the challenge-check route, and every read.
 */
export function evaluateLessonMastery(
  profileId: string,
  slug: string,
  rows?: Map<string, LessonRow>,
  sets?: ProgressSets,
): LessonMastery {
  const row = (rows ?? lessonRows()).get(slug);
  const evidence = sets ?? progressSets(profileId);
  if (!row) return { slug, understood: false, gatesPassed: false, mastered: false };
  const understood = evidence.lessons.has(slug);
  const gatesPassed = row.requiredChallengeSlugs.every((gate) => evidence.challenges.has(gate));
  return { slug, understood, gatesPassed, mastered: understood && gatesPassed };
}

/**
 * The single helper both entry points call. It never writes: mastery is derived,
 * so understanding and a gate can arrive in either order and the result is the
 * same. Returns the evaluated state so a route can report `mastered` if it wants.
 */
export function ensureLessonMastery(profileId: string, slug: string): LessonMastery {
  return evaluateLessonMastery(profileId, slug);
}

/** Slugs of the seeded lessons that list `challengeSlug` as a required gate. */
export function lessonsGatingChallenge(challengeSlug: string): string[] {
  const rows = lessonRows();
  return [...rows.values()]
    .filter((row) => row.requiredChallengeSlugs.includes(challengeSlug))
    .map((row) => row.slug);
}

/** True when every lesson before `slug` is mastered (the strict road order). */
export function isLessonUnlocked(profileId: string, slug: string): boolean {
  const rows = lessonRows();
  const sets = progressSets(profileId);
  const order = orderedSupportedSlugs(rows);
  const index = order.indexOf(slug);
  // A lesson the parent created through POST /api/lessons has no chapter and is
  // absent from the authored road. The road must not strand it: treat it as
  // unlocked so "I understand" still works (it simply does not appear on /road).
  if (index < 0) return true;
  for (let i = 0; i < index; i += 1) {
    const prior = order[i];
    if (!evaluateLessonMastery(profileId, prior, rows, sets).mastered) return false;
  }
  return true;
}

/** The lesson whose mastery unlocks `slug`, or null for the first lesson. */
export function unlockingLesson(slug: string): { slug: string; title: string } | null {
  const rows = lessonRows();
  const order = orderedSupportedSlugs(rows);
  const index = order.indexOf(slug);
  if (index <= 0) return null;
  const previous = rows.get(order[index - 1]);
  return previous ? { slug: previous.slug, title: previous.title } : null;
}

const STATUS_BY_ID = new Map(STATUS_LADDER.map((status) => [status.id, status]));

function statusFor(statusId: string): RoadStatus {
  return STATUS_BY_ID.get(statusId) ?? STATUS_LADDER[0];
}

/**
 * Build the whole `/api/road` payload for one profile.
 *
 * States are computed in road order with prefix mastery: a lesson is `mastered`
 * when both proofs exist, `locked` when any earlier lesson is not mastered,
 * `in-progress` when unlocked with some evidence, and `available` otherwise.
 * The precedence lets a grandfathered profile keep an out-of-order `mastered`
 * lesson while still showing the earlier gap; it never demotes evidence.
 */
export function buildRoad(profileId: string): RoadView {
  const rows = lessonRows();
  const sets = progressSets(profileId);
  const order = orderedSupportedSlugs(rows);

  const masteredBySlug = new Map<string, boolean>();
  for (const slug of order) {
    masteredBySlug.set(slug, evaluateLessonMastery(profileId, slug, rows, sets).mastered);
  }

  const chapters = [...ROAD_CHAPTERS].sort((a, b) => a.ord - b.ord);

  let prefixMastered = true;
  let lessonsDone = 0;
  const exercisesPassed = new Set<string>();
  const exercisesAll = new Set<string>();
  const lessonViews = new Map<string, RoadLessonView>();

  for (const slug of order) {
    const row = rows.get(slug) as LessonRow;
    const mastery = evaluateLessonMastery(profileId, slug, rows, sets);
    for (const gate of row.requiredChallengeSlugs) {
      exercisesAll.add(gate);
      if (sets.challenges.has(gate)) exercisesPassed.add(gate);
    }
    if (mastery.mastered) lessonsDone += 1;

    let state: RoadLessonState;
    if (mastery.mastered) {
      state = 'mastered';
    } else if (!prefixMastered) {
      state = 'locked';
    } else if (mastery.understood || row.requiredChallengeSlugs.some((gate) => sets.challenges.has(gate))) {
      state = 'in-progress';
    } else {
      state = 'available';
    }

    const previous = unlockingLesson(slug);
    lessonViews.set(slug, {
      slug,
      title: row.title,
      position: row.chapterPosition ?? 0,
      state,
      understood: mastery.understood,
      gateCount: row.requiredChallengeSlugs.length,
      gatesPassed: row.requiredChallengeSlugs.filter((gate) => sets.challenges.has(gate)).length,
      requiredChallengeSlugs: row.requiredChallengeSlugs,
      unlockedBy: state === 'locked' ? previous : null,
    });

    prefixMastered = prefixMastered && mastery.mastered;
  }

  // The first lesson that is not mastered is where the child resumes.
  const resumeSlug = order.find((slug) => !masteredBySlug.get(slug)) ?? null;
  const resumeLesson = resumeSlug ? lessonViews.get(resumeSlug) : null;
  const resumeChapterSlug = resumeLesson
    ? rows.get(resumeLesson.slug)?.chapterSlug ?? null
    : null;
  const resumeChapterLessonCount = resumeChapterSlug
    ? order.filter((slug) => rows.get(slug)?.chapterSlug === resumeChapterSlug).length
    : 0;

  const chapterViews: RoadChapterView[] = chapters.map((chapter) => {
    const chapterLessonSlugs = order.filter((slug) => rows.get(slug)?.chapterSlug === chapter.slug);
    const lessonViewsForChapter = chapterLessonSlugs
      .map((slug) => lessonViews.get(slug))
      .filter((view): view is RoadLessonView => Boolean(view));
    const done = lessonViewsForChapter.filter((view) => view.state === 'mastered').length;
    const total = lessonViewsForChapter.length;
    const isComplete = total > 0 && done === total;
    const isCurrent = Boolean(resumeChapterSlug) && resumeChapterSlug === chapter.slug;
    return {
      slug: chapter.slug,
      title: chapter.title,
      themeLine: chapter.themeLine,
      order: chapter.ord,
      statusId: chapter.statusId,
      accent: chapter.accent,
      art: chapter.art,
      state: isComplete ? 'complete' : isCurrent ? 'current' : 'locked',
      progress: {
        done,
        total,
        percent: total > 0 ? Math.round((done / total) * 100) : 0,
      },
      lessons: lessonViewsForChapter,
    };
  });

  const completedStatuses = chapterViews
    .filter((chapter) => chapter.state === 'complete')
    .sort((a, b) => a.order - b.order)
    .map((chapter) => chapter.statusId);
  const status = statusFor(completedStatuses[completedStatuses.length - 1] ?? STATUS_LADDER[0].id);

  const nextChapter = chapterViews.find((chapter) => chapter.state !== 'complete') ?? null;
  const nextStatus = nextChapter
    ? {
        ...statusFor(nextChapter.statusId),
        lessonsAway: Math.max(nextChapter.progress.total - nextChapter.progress.done, 0),
      }
    : null;

  const lessonsTotal = order.length;
  return {
    status,
    nextStatus,
    progress: {
      lessonsDone,
      lessonsTotal,
      exercisesDone: exercisesPassed.size,
      exercisesTotal: exercisesAll.size,
      percent: lessonsTotal > 0 ? Math.round((lessonsDone / lessonsTotal) * 100) : 0,
    },
    resume:
      resumeSlug && resumeChapterSlug
        ? {
            chapterSlug: resumeChapterSlug,
            lessonSlug: resumeSlug,
            step: resumeLesson?.position ?? 1,
            stepTotal: resumeChapterLessonCount,
          }
        : null,
    chapters: chapterViews,
  };
}
