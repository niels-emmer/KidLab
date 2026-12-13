import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import {
  LESSON_ROAD,
  ROAD_CHAPTERS,
  ROAD_LESSON_ORDER,
  STATUS_LADDER,
  type RoadStatus,
} from '../data/road';
import {
  awardChapter,
  awardLessonMastered,
  awardRoad,
  roadAwardsCutoverAt,
} from './gamification';
import { ensureChapterCertificate, ensureFinalCertificate } from './certificates';
import { chapterLessonSlugs, deriveRoadStatus } from './roadStatus';

/**
 * Derived Road to Coding state (KidLab 2.0, P1).
 *
 * Nothing here is stored: lesson/chapter state, the resume point and the status
 * ladder are computed from `progress` rows on every call. `progress(kind='lesson')`
 * means "the child passed the lesson gate"; `progress(kind='challenge')` means a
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
 * The single helper both entry points call. It never writes a progress row, but
 * it does materialise the path awards on a real transition: `lesson_mastered`
 * (60), then `chapter` (100) and `road` (250) when the map says they are done.
 *
 * **No retro-pay.** A lesson whose latest evidence (the understand row or its
 * last gate pass) predates the P4 cutover marker is grandfathered and returns
 * before any award is attempted. A lesson completed after the cutover pays
 * normally. The unique `(profile, kind, slug)` index makes every retry a no-op.
 */
export function ensureLessonMastery(profileId: string, slug: string): LessonMastery {
  const mastery = evaluateLessonMastery(profileId, slug);
  if (!mastery.mastered) return mastery;

  const rows = lessonRows();
  const row = rows.get(slug);
  if (!row) return mastery;
  // Only authored road lessons earn path points. A lesson a parent added with
  // POST /api/lessons has no chapter and is intentionally outside the road.
  const roadLesson = LESSON_ROAD[slug];
  if (!roadLesson) return mastery;

  const evidenceAt = lessonEvidenceAt(profileId, slug, row);
  if (evidenceAt === null || evidenceAt < roadAwardsCutoverAt()) return mastery;

  const sets = progressSets(profileId);
  const chapter = ROAD_CHAPTERS.find((candidate) => candidate.slug === roadLesson.chapterSlug) ?? null;
  const at = Date.now();
  awardLessonMastered(profileId, { slug, title: row.title }, at);

  if (chapter && chapterComplete(profileId, chapter.slug, rows, sets)) {
    awardChapter(profileId, { slug: chapter.slug, title: chapter.title }, at);
    // P5: issue the chapter keepsake on the same real transition. It is
    // idempotent on (profile, chapter), so a re-read never duplicates it.
    ensureChapterCertificate(profileId, chapter.slug, at);
    if (ROAD_CHAPTERS.every((candidate) => chapterComplete(profileId, candidate.slug, rows, sets))) {
      awardRoad(profileId, at);
      ensureFinalCertificate(profileId, at);
    }
  }
  return mastery;
}

/** The latest evidence timestamp for a mastered lesson (understand or last gate). */
function lessonEvidenceAt(profileId: string, slug: string, row: LessonRow): number | null {
  const progress = getDb()
    .select()
    .from(schema.progress)
    .where(eq(schema.progress.profileId, profileId))
    .all();
  const understood = progress.find((entry) => entry.kind === 'lesson' && entry.slug === slug);
  if (!understood) return null;
  let latest = understood.createdAt;
  for (const gate of row.requiredChallengeSlugs) {
    const passed = progress.find((entry) => entry.kind === 'challenge' && entry.slug === gate);
    if (!passed) return null;
    latest = Math.max(latest, passed.createdAt);
  }
  return latest;
}

function chapterComplete(profileId: string, chapterSlug: string, rows: Map<string, LessonRow>, sets: ProgressSets): boolean {
  // The shared chapter-membership rule: authored order filtered to lessons that
  // still exist. This is the same rule `deriveRoadStatus` and certificates use,
  // so deleting a lesson cannot make the road and status disagree.
  const slugs = chapterLessonSlugs(chapterSlug);
  return slugs.length > 0 && slugs.every((slug) => evaluateLessonMastery(profileId, slug, rows, sets).mastered);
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
  // unlocked so the lesson gate still works (it simply does not appear on /road).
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
    ? chapterLessonSlugs(resumeChapterSlug).length
    : 0;

  const chapterViews: RoadChapterView[] = chapters.map((chapter) => {
    const chapterSlugs = chapterLessonSlugs(chapter.slug);
    const lessonViewsForChapter = chapterSlugs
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

  const status = deriveRoadStatus(profileId).status;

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
