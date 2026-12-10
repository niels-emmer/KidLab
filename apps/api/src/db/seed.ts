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

/**
 * Idempotent first-boot seed. Safe to run on every boot: it exits immediately if
 * the sentinel is already present, and every insert uses ON CONFLICT DO NOTHING
 * as a second layer of protection.
 */
export function seedIfNeeded(db: DB = getDb()): void {
  const sentinel = db.select().from(schema.settings).where(eq(schema.settings.key, SEED_SENTINEL)).all();
  if (sentinel.length > 0) return;

  const now = Date.now();

  // --- Profiles -------------------------------------------------------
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

  // --- Lessons --------------------------------------------------------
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
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }

  // --- Challenges -----------------------------------------------------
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
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }

  // --- Settings: parent PIN + editable defaults ------------------------
  const pin = hashPin(env.parentPin);
  db.insert(schema.settings)
    .values({ key: 'parent_pin', value: pin })
    .onConflictDoNothing()
    .run();

  db.insert(schema.settings)
    .values({ key: 'daily_ai_limit_default', value: { value: DEFAULT_DAILY_AI_LIMIT } })
    .onConflictDoNothing()
    .run();

  // --- Sentinel -------------------------------------------------------
  db.insert(schema.settings)
    .values({ key: SEED_SENTINEL, value: { at: now } })
    .onConflictDoNothing()
    .run();
}
