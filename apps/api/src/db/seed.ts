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
/** v3 = rewritten Stage 2 lesson bodies (the logic -> markup bridge). */
const SEED_V3_SENTINEL = 'seeded_v3';

/**
 * Content revisions. Inserting a seed row is a no-op once it exists, so a lesson
 * that has been rewritten needs an explicit overwrite or existing installs keep
 * the old text forever.
 */
const REFRESHED_LESSON_SLUGS = ['how-apps-work'];
const REFRESHED_CHALLENGE_SLUGS = ['add-a-rain-button'];
/** Seed challenges superseded by a rewrite. Removed so they stop appearing. */
const RETIRED_CHALLENGE_SLUGS = ['make-it-yours-soundboard'];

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
 * Overwrite the authored fields of rewritten lessons/challenges and remove any
 * retired challenges. Only rows that already exist are touched, so this never
 * resurrects something the parent deleted on purpose — except a rewritten
 * lesson, which is expected to come back.
 */
function applyContentRevisions(db: DB, now: number): void {
  // A revision may also *introduce* rows (a challenge that did not exist in v2),
  // so insert first, then overwrite, then retire.
  insertLessons(db, now);
  insertChallenges(db, now);

  for (const slug of REFRESHED_LESSON_SLUGS) {
    const seed = LESSON_SEEDS.find((l) => l.slug === slug);
    if (!seed) continue;
    db.update(schema.lessons)
      .set({
        title: seed.title,
        summary: seed.summary,
        contentMd: seed.contentMd,
        diagram: seed.diagram,
        videoUrl: seed.videoUrl,
        videoPath: seed.videoPath,
        starter: seed.starter,
        kind: seed.kind ?? 'code',
      })
      .where(eq(schema.lessons.slug, slug))
      .run();
  }

  for (const slug of REFRESHED_CHALLENGE_SLUGS) {
    const seed = CHALLENGE_SEEDS.find((c) => c.slug === slug);
    if (!seed) continue;
    db.update(schema.challenges)
      .set({
        title: seed.title,
        summary: seed.summary,
        instructionsMd: seed.instructionsMd,
        starterFiles: seed.starterFiles,
        hints: seed.hints,
        checks: seed.checks,
        kind: seed.kind ?? 'code',
        puzzle: seed.puzzle ?? null,
      })
      .where(eq(schema.challenges.slug, slug))
      .run();
  }

  for (const slug of RETIRED_CHALLENGE_SLUGS) {
    db.delete(schema.challenges).where(eq(schema.challenges.slug, slug)).run();
  }

}

/**
 * Idempotent boot seed, in three generations:
 *   v1 — profiles, the original six modules, PIN, defaults.
 *   v2 — the Stage 1 logic curriculum and its puzzles.
 *   v3 — rewritten Stage 2 lesson bodies.
 *
 * Safe to run on every boot. Fresh installs get every generation in one pass;
 * existing installs get only the generations they are missing.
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
  } else if (!hasSentinel(db, SEED_V2_SENTINEL)) {
    // --- v2 top-up: add Stage 1 and re-slot Stage 2 -------------------
    insertLessons(db, now);
    insertChallenges(db, now);
    applyOrdering(db);
    markSeeded(db, SEED_V2_SENTINEL, now);
  }

  if (!hasSentinel(db, SEED_V3_SENTINEL)) {
    applyContentRevisions(db, now);
    markSeeded(db, SEED_V3_SENTINEL, now);
  }
}
