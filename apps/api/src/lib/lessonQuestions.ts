import { and, eq, gte, lt } from 'drizzle-orm';
import { getDb, schema, type DB } from '../db';
import { getSetting } from './store';

/**
 * Lesson Q&A ("Ask about this lesson") — P3.
 *
 * The counter is derived from `mentor_logs` rows with `kind='lesson'`, so there
 * is one persisted source of truth and no client-side cap. The per-lesson cap is
 * parent-tunable; the daily ceiling is a hard 12 per profile. Offline asks never
 * reach this code (they return `offline` and consume nothing).
 */

export const LESSON_QUESTIONS_SETTING = 'lesson_questions_per_lesson';
export const LESSON_QUESTIONS_PER_LESSON_DEFAULT = 3;
export const LESSON_QUESTIONS_PER_LESSON_MIN = 3;
export const LESSON_QUESTIONS_PER_LESSON_MAX = 10;
/** Hard per-profile daily ceiling so a chapter binge cannot multiply cost. */
export const LESSON_QUESTIONS_DAILY = 12;

export interface LessonAskState {
  used: number;
  limit: number;
  remaining: number;
  dailyUsed: number;
  dailyLimit: number;
  dailyRemaining: number;
}

/** The parent-tunable per-lesson lifetime cap, clamped to 3..10. */
export function getLessonQuestionsPerLesson(db: DB = getDb()): number {
  const record = getSetting<{ value?: unknown }>(db, LESSON_QUESTIONS_SETTING);
  const value = Number(record?.value);
  if (!Number.isFinite(value)) return LESSON_QUESTIONS_PER_LESSON_DEFAULT;
  return Math.min(
    LESSON_QUESTIONS_PER_LESSON_MAX,
    Math.max(LESSON_QUESTIONS_PER_LESSON_MIN, Math.round(value)),
  );
}

/** Local calendar-day bounds, matching the existing daily AI counter. */
export function localDayBounds(now = Date.now()): { start: number; end: number } {
  const date = new Date(now);
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
  return { start, end };
}

export function lessonQuestionCount(profileId: string, lessonSlug: string): number {
  return getDb()
    .select()
    .from(schema.mentorLogs)
    .where(
      and(
        eq(schema.mentorLogs.profileId, profileId),
        eq(schema.mentorLogs.kind, 'lesson'),
        eq(schema.mentorLogs.lessonSlug, lessonSlug),
      ),
    )
    .all().length;
}

export function dailyLessonQuestionCount(profileId: string, now = Date.now()): number {
  const { start, end } = localDayBounds(now);
  return getDb()
    .select()
    .from(schema.mentorLogs)
    .where(
      and(
        eq(schema.mentorLogs.profileId, profileId),
        eq(schema.mentorLogs.kind, 'lesson'),
        gte(schema.mentorLogs.createdAt, start),
        lt(schema.mentorLogs.createdAt, end),
      ),
    )
    .all().length;
}

export function askState(profileId: string, lessonSlug: string): LessonAskState {
  const limit = getLessonQuestionsPerLesson();
  const used = lessonQuestionCount(profileId, lessonSlug);
  const dailyUsed = dailyLessonQuestionCount(profileId);
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    dailyUsed,
    dailyLimit: LESSON_QUESTIONS_DAILY,
    dailyRemaining: Math.max(0, LESSON_QUESTIONS_DAILY - dailyUsed),
  };
}

export interface LessonTutorFields {
  title: string;
  slug: string;
  summary: string;
  diagram?: { title?: string } | null;
}

/**
 * The lesson-tutor suffix from proposal §8. Built **only** from public lesson
 * fields (title, slug, summary, key idea); never `contentMd`, the exercise
 * instructions, puzzle answers, sandbox state or profile data.
 */
export function lessonTutorSuffix(lesson: LessonTutorFields): string {
  const keyIdea = lesson.diagram?.title ?? lesson.summary;
  return [
    `You are helping with the lesson "${lesson.title}" (slug ${lesson.slug}).`,
    `This lesson teaches: ${lesson.summary}`,
    `Key idea: ${keyIdea}`,
    'The child has not done the exercise yet.',
    'Answer in at most 90 words: (1) one plain explanation, (2) one everyday analogy,',
    '(3) one question back. Never give the exercise answer. Never write more than 4 lines',
    'of code. If the question is not about this lesson, say it is a good question for a',
    'grown-up and name what this lesson is about.',
  ].join('\n');
}
