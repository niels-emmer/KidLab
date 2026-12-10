import { eq } from 'drizzle-orm';
import { getDb, schema, type DB } from '../db';
import { env } from '../env';
import { hashPin } from '../lib/pin';
import {
  CHALLENGE_SEEDS,
  DEFAULT_DAILY_AI_LIMIT,
  LESSON_SEEDS,
} from '../data/curriculum';
import { LOGIC_CHALLENGES, LOGIC_LESSONS } from '../data/logic-curriculum';

const SEED_SENTINEL = 'seeded_v1';
/** Stage 1 arrived after the original six modules; this upgrades an existing DB. */
const STAGE1_SENTINEL = 'seeded_stage1_v1';

function hasSentinel(db: DB, key: string): boolean {
  return db.select().from(schema.settings).where(eq(schema.settings.key, key)).all().length > 0;
}

function markSeeded(db: DB, key: string, at: number): void {
  db.insert(schema.settings).values({ key, value: { at } }).onConflictDoNothing().run();
}

function insertLessons(db: DB, now: number, only?: typeof LESSON_SEEDS): void {
  for (const lesson of only ?? LESSON_SEEDS) {
    db.insert(schema.lessons)
      .values({
        id: lesson.id,
        slug: lesson.slug,
        title: lesson.title,
        summary: lesson.summary,
        tier: lesson.tier,
        ord: lesson.ord,
        contentMd: lesson.contentMd,
        diagram: lesson.diagram,
        videoUrl: lesson.videoUrl,
        videoPath: lesson.videoPath,
        starter: lesson.starter,
        kind: lesson.kind ?? 'code',
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
}

function insertChallenges(db: DB, now: number, only?: typeof CHALLENGE_SEEDS): void {
  for (const challenge of only ?? CHALLENGE_SEEDS) {
    db.insert(schema.challenges)
      .values({
        id: challenge.id,
        slug: challenge.slug,
        title: challenge.title,
        summary: challenge.summary,
        tier: challenge.tier,
        ord: challenge.ord,
        instructionsMd: challenge.instructionsMd,
        starterFiles: challenge.starterFiles,
        hints: challenge.hints,
        checks: challenge.checks,
        kind: challenge.kind ?? 'code',
        puzzle: challenge.puzzle ?? null,
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
}

/**
 * Stage 1 inserted eight modules before the original six, so their ords moved.
 * Re-apply the authored order so an existing install does not keep HTML/CSS at
 * module 1 forever.
 */
function applyOrdering(db: DB): void {
  for (const lesson of LESSON_SEEDS) {
    db.update(schema.lessons).set({ ord: lesson.ord }).where(eq(schema.lessons.slug, lesson.slug)).run();
  }
  for (const challenge of CHALLENGE_SEEDS) {
    db.update(schema.challenges)
      .set({ ord: challenge.ord })
      .where(eq(schema.challenges.slug, challenge.slug))
      .run();
  }
}

/**
 * Idempotent seed. The original six modules are installed once; Stage 1 is
 * added later to databases that were created before it existed.
 */
export function seedIfNeeded(db: DB = getDb()): void {
  const now = Date.now();
  const firstBoot = !hasSentinel(db, SEED_SENTINEL);

  if (firstBoot) {
    db.insert(schema.profiles)
      .values([
        {
          id: 'prof_alex',
          name: 'Alex',
          avatar: '🚀',
          tier: 'builder',
          dailyAiLimit: DEFAULT_DAILY_AI_LIMIT,
          createdAt: now,
        },
        {
          id: 'prof_sam',
          name: 'Sam',
          avatar: '🐣',
          tier: 'explorer',
          dailyAiLimit: DEFAULT_DAILY_AI_LIMIT,
          createdAt: now,
        },
      ])
      .onConflictDoNothing()
      .run();

    insertLessons(db, now);
    insertChallenges(db, now);
    applyOrdering(db);

    const pin = hashPin(env.parentPin);
    db.insert(schema.settings)
      .values({ key: 'parent_pin', value: pin })
      .onConflictDoNothing()
      .run();

    db.insert(schema.settings)
      .values({ key: 'daily_ai_limit_default', value: { value: DEFAULT_DAILY_AI_LIMIT } })
      .onConflictDoNothing()
      .run();

    markSeeded(db, SEED_SENTINEL, now);
    markSeeded(db, STAGE1_SENTINEL, now);
    return;
  }

  // Existing install: add the Stage 1 puzzle modules once and reorder.
  if (!hasSentinel(db, STAGE1_SENTINEL)) {
    insertLessons(db, now, LOGIC_LESSONS);
    insertChallenges(db, now, LOGIC_CHALLENGES);
    applyOrdering(db);
    markSeeded(db, STAGE1_SENTINEL, now);
  }
}
