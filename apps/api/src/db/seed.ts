import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getDb, schema, type DB } from '../db';
import { env } from '../env';
import { hashPin } from '../lib/pin';
import { getParentPinRecord, isSetupComplete, markSetupComplete } from '../lib/store';
import {
  CHALLENGE_SEEDS,
  DEFAULT_DAILY_AI_LIMIT,
  LESSON_SEEDS,
} from '../data/curriculum';

const SEED_SENTINEL = 'seeded_v1';
/** v2 = Stage 1 logic curriculum (ord 1-8) + rule-world / choice challenges. */
const SEED_V2_SENTINEL = 'seeded_v2';

/**
 * Content revisions.
 *
 * Structural seeding is guarded by sentinels, but authored *text* changes — a
 * rewritten lesson body, a replaced challenge — would never reach an existing
 * database, because inserting a row that already exists is a no-op. So content
 * edits are applied by slug and gated by a single counter.
 *
 * Bump CONTENT_REVISION whenever a lesson or challenge body changes, and add the
 * slug to one of the lists below. Nothing else is needed.
 */
const CONTENT_REVISION = 3;
const CONTENT_REVISION_KEY = 'content_revision';

/** Lessons whose authored fields are overwritten on upgrade. */
const REFRESHED_LESSON_SLUGS = ['how-apps-work', 'game-loop-physics', 'logic-state-debugging'];
/** Challenges whose authored fields are overwritten on upgrade. */
const REFRESHED_CHALLENGE_SLUGS = [
  'add-a-rain-button',
  'count-your-bounces',
  'bug-hunt-1-fair-judge',
  'bug-hunt-2-greedy-branch',
  'bug-hunt-3-missing-element',
];
/** Seed challenges superseded by a rewrite. Removed so they stop appearing. */
const RETIRED_CHALLENGE_SLUGS = ['make-it-yours-soundboard', 'bug-hunt-2-shy-list'];

function hasSentinel(db: DB, key: string): boolean {
  return db.select().from(schema.settings).where(eq(schema.settings.key, key)).all().length > 0;
}

function markSeeded(db: DB, key: string, at: number): void {
  db.insert(schema.settings).values({ key, value: { at } }).onConflictDoNothing().run();
}

/** The content revision already applied to this database (0 when never run). */
function contentRevision(db: DB): number {
  const rows = db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, CONTENT_REVISION_KEY))
    .all();
  if (rows.length === 0) return 0;
  const value = rows[0].value as { revision?: unknown } | null;
  const revision = Number(value?.revision);
  return Number.isFinite(revision) ? revision : 0;
}

function setContentRevision(db: DB, revision: number): void {
  db.insert(schema.settings)
    .values({ key: CONTENT_REVISION_KEY, value: { revision } })
    .onConflictDoUpdate({
      target: schema.settings.key,
      set: { value: { revision } },
    })
    .run();
}

/**
 * Choose the PIN hashed on first boot.
 *
 * - `PARENT_PIN` set → use it verbatim.
 * - unset + production → random 6-digit PIN, returned as `generated` so the
 *   caller can print it exactly once. Only its hash is stored.
 * - unset + non-production → `1234` for dev convenience (setup still applies on
 *   a fresh non-demo database).
 */
function resolveParentPin(): { pin: string; generated: boolean } {
  if (env.parentPin) return { pin: env.parentPin, generated: false };
  if (env.isProd) {
    const pin = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    return { pin, generated: true };
  }
  return { pin: '1234', generated: false };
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
    // Demo learners are gated by SEED_DEMO_PROFILES; a real family install
    // starts empty and runs the first-run setup wizard instead.
    if (env.seedDemoProfiles) {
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
    }

    insertLessons(db, now);
    insertChallenges(db, now);

    // --- Settings: parent PIN + editable defaults ---------------------
    const { pin, generated } = resolveParentPin();
    db.insert(schema.settings)
      .values({ key: 'parent_pin', value: hashPin(pin) })
      .onConflictDoNothing()
      .run();

    db.insert(schema.settings)
      .values({ key: 'daily_ai_limit_default', value: { value: DEFAULT_DAILY_AI_LIMIT } })
      .onConflictDoNothing()
      .run();

    markSeeded(db, SEED_SENTINEL, now);
    // A fresh install already has everything v2 adds.
    markSeeded(db, SEED_V2_SENTINEL, now);

    // Demo mode needs no wizard; a real install waits for POST /api/setup.
    if (env.seedDemoProfiles) markSetupComplete(db);

    // The one intentional plaintext PIN log line in the whole app. It cannot be
    // recovered later, so it is printed here and never again.
    if (generated) {
      console.log(
        `\nFIRST-BOOT PARENT PIN: ${pin} — change it in Grown-ups → Settings\n`,
      );
    }
  } else if (!hasSentinel(db, SEED_V2_SENTINEL)) {
    // --- v2 top-up: add Stage 1 and re-slot Stage 2 -------------------
    insertLessons(db, now);
    insertChallenges(db, now);
    applyOrdering(db);
    markSeeded(db, SEED_V2_SENTINEL, now);
  }

  if (contentRevision(db) < CONTENT_REVISION) {
    applyContentRevisions(db, now);
    setContentRevision(db, CONTENT_REVISION);
  }

  // --- Existing-install migration -------------------------------------
  // Databases created before first-run onboarding already have profiles and a
  // parent PIN but no setup sentinel. Mark them complete so upgrading never
  // shows the wizard to a family that is already using KidLab. A genuinely
  // fresh non-demo database has no profiles and stays `needsSetup: true`.
  if (!isSetupComplete(db)) {
    const hasProfiles = db.select().from(schema.profiles).all().length > 0;
    if (hasProfiles && getParentPinRecord(db) !== null) markSetupComplete(db);
  }
}
