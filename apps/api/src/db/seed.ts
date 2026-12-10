import { eq } from 'drizzle-orm';
import { getDb, schema, type DB } from '../db';
import { env } from '../env';
import { hashPin } from '../lib/pin';
import {
  CHALLENGE_SEEDS,
  DEFAULT_DAILY_AI_LIMIT,
  LESSON_SEEDS,
} from '../data/curriculum';

const SEED_SENTINEL = 'seeded_v1';
/** v2 = Stage 1 logic curriculum (ord 1-8) + rule-world / choice challenges. */
const SEED_V2_SENTINEL = 'seeded_v2';

function hasSentinel(db: DB, key: string): boolean {
  return db.select().from(schema.settings).where(eq(schema.settings.key, key)).all().length > 0;
}

function markSeeded(db: DB, key: string, at: number): void {
  db.insert(schema.settings).values({ key, value: { at } }).onConflictDoNothing().run();
}

function insertLessons(db: DB, now: number): void {
  for (const l of LESSON_SEEDS) {
    db.insert(schema.lessons)
      .values({
        id: l.id,
        slug: l.slug,
        title: l.title,
        summary: l.summary,
        tier: l.tier,
        ord: l.ord,
        contentMd: l.contentMd,
        diagram: l.diagram,
        videoUrl: l.videoUrl,
        videoPath: l.videoPath,
        starter: l.starter,
        kind: l.kind ?? 'code',
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
}

function insertChallenges(db: DB, now: number): void {
  for (const c of CHALLENGE_SEEDS) {
    db.insert(schema.challenges)
      .values({
        id: c.id,
        slug: c.slug,
        title: c.title,
        summary: c.summary,
        tier: c.tier,
        ord: c.ord,
        instructionsMd: c.instructionsMd,
        starterFiles: c.starterFiles,
        hints: c.hints,
        checks: c.checks,
        kind: c.kind ?? 'code',
        puzzle: c.puzzle ?? null,
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
}

/**
 * Re-apply the authored ordering. Stage 1 inserted eight modules *before* the
 * original six, so their ords moved; an existing install would otherwise show
 * HTML/CSS at module 1 forever. Runs once, guarded by the v2 sentinel.
 */
function applyOrdering(db: DB): void {
  for (const l of LESSON_SEEDS) {
    db.update(schema.lessons).set({ ord: l.ord }).where(eq(schema.lessons.slug, l.slug)).run();
  }
  for (const c of CHALLENGE_SEEDS) {
    db.update(schema.challenges).set({ ord: c.ord }).where(eq(schema.challenges.slug, c.slug)).run();
  }
}

/**
 * Idempotent boot seed, in two generations:
 *   v1 — profiles, the original six modules, PIN, defaults.
 *   v2 — the Stage 1 logic curriculum and its puzzles.
 *
 * Safe to run on every boot. Fresh installs get both generations in one pass;
 * existing installs get only the v2 top-up.
 */
export function seedIfNeeded(db: DB = getDb()): void {
  const now = Date.now();

  if (!hasSentinel(db, SEED_SENTINEL)) {
    // --- Profiles -----------------------------------------------------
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

    // --- Settings: parent PIN + editable defaults ---------------------
    const pin = hashPin(env.parentPin);
    db.insert(schema.settings).values({ key: 'parent_pin', value: pin }).onConflictDoNothing().run();

    db.insert(schema.settings)
      .values({ key: 'daily_ai_limit_default', value: { value: DEFAULT_DAILY_AI_LIMIT } })
      .onConflictDoNothing()
      .run();

    markSeeded(db, SEED_SENTINEL, now);
    // A fresh install already has everything v2 adds.
    markSeeded(db, SEED_V2_SENTINEL, now);
    return;
  }

  if (hasSentinel(db, SEED_V2_SENTINEL)) return;

  // --- v2 top-up: add Stage 1 and re-slot Stage 2 ---------------------
  insertLessons(db, now);
  insertChallenges(db, now);
  applyOrdering(db);
  markSeeded(db, SEED_V2_SENTINEL, now);
}
