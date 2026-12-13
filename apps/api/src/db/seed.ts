import { eq } from 'drizzle-orm';
import { getDb, schema, type DB } from '../db';
import { hashPassword } from '../lib/password';
import { seedDemoProfiles } from '../lib/runtime';
import { hasParentAccount } from '../lib/accounts';
import { markSetupComplete } from '../lib/store';
import {
  CHALLENGE_SEEDS,
  DEFAULT_DAILY_AI_LIMIT,
  LESSON_SEEDS,
} from '../data/curriculum';
import { CHALLENGE_KINDS, LESSON_MAKE, MAKE_FROM_STARTER } from '../data/flow';
import { LESSON_ROAD } from '../data/road';
import { validateLessonChallengeLinks } from '../lib/contentLinks';
import { lessonConceptProblems } from '../lib/lessonConcepts';
import { validateRoadMap } from '../lib/roadMap';

const SEED_SENTINEL = 'seeded_v1';
/** v2 = Stage 1 logic curriculum (ord 1-8) + rule-world / choice challenges. */
const SEED_V2_SENTINEL = 'seeded_v2';
/** One-shot project provenance backfill (content_revision 7). */
const PROVENANCE_SENTINEL = 'provenance_backfill_v1';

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
const CONTENT_REVISION = 11;
const CONTENT_REVISION_KEY = 'content_revision';

/** Lessons whose authored fields are overwritten on upgrade. */
const REFRESHED_LESSON_SLUGS = [
  'rules-around-you',
  'turtle-first-steps',
  'turtle-repeat',
  'order-matters',
  'html-is-boxes',
  'truth-and-rules',
  'when-then',
  'otherwise',
  'and-or-not',
  'step-by-step',
  'when-it-happens',
  'again-and-again',
  'remembering-things',
  'how-apps-work',
  'game-loop-physics',
  'logic-state-debugging',
  'how-ai-learns',
  'prompt-engineering',
  'first-agentic-build',
];
/** Challenges whose authored fields are overwritten on upgrade. */
const REFRESHED_CHALLENGE_SLUGS = [
  'add-a-rain-button',
  'count-your-bounces',
  'bug-hunt-1-fair-judge',
  'bug-hunt-2-greedy-branch',
  'bug-hunt-3-missing-element',
  'boxes-basic',
  'boxes-card',
  'boxes-list',
  'boxes-style',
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
 * Demo mode creates real, linked accounts with known throwaway credentials so a
 * zero-friction demo can log in. It is for dev/demos only; production defaults
 * to `SEED_DEMO_PROFILES=false` and a real install runs the setup wizard.
 *
 * Demo logins: `parent` / `demo1234`, `alex` / `demo1234`, `sam` / `demo1234`.
 */
function seedDemoAccounts(db: DB, now: number): void {
  const demo: Array<{ acct: string; username: string; role: 'parent' | 'kid'; profileId?: string }> = [
    { acct: 'acct_demo_parent', username: 'parent', role: 'parent' },
    { acct: 'acct_demo_alex', username: 'alex', role: 'kid', profileId: 'prof_alex' },
    { acct: 'acct_demo_sam', username: 'sam', role: 'kid', profileId: 'prof_sam' },
  ];
  for (const entry of demo) {
    const record = hashPassword('demo1234');
    db.insert(schema.accounts)
      .values({
        id: entry.acct,
        username: entry.username,
        email: null,
        passwordHash: record.hash,
        passwordSalt: record.salt,
        role: entry.role,
        createdAt: now,
        updatedAt: now,
        passwordChangedAt: now,
      })
      .onConflictDoNothing()
      .run();
    if (entry.profileId) {
      db.update(schema.profiles)
        .set({ accountId: entry.acct })
        .where(eq(schema.profiles.id, entry.profileId))
        .run();
    }
  }
}

function insertLessons(db: DB, now: number): void {
  for (const l of LESSON_SEEDS) {
    const make = LESSON_MAKE[l.slug];
    const road = LESSON_ROAD[l.slug];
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
        challengeSlugs: l.challengeSlugs ?? [],
        makeTemplateId: make?.makeTemplateId ?? null,
        alternativeTemplateIds: make?.alternativeTemplateIds ?? [],
        chapterSlug: road?.chapterSlug ?? null,
        chapterPosition: road?.position ?? null,
        requiredChallengeSlugs: road?.requiredChallengeSlugs ?? [],
        heroArt: road?.heroArt ?? null,
        concept: l.concept ?? null,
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

  // Re-apply every ord. Stage 0 was inserted in front of Stage 1/2, so an
  // existing install must shift the old modules up or the lists collide.
  applyOrdering(db);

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

  // Lesson → challenge links are additive data, so every seed row is refreshed
  // (not just the rewritten ones). This is how an existing database gains the
  // column's values on upgrade without touching profiles or progress.
  for (const seed of LESSON_SEEDS) {
    db.update(schema.lessons)
      .set({ challengeSlugs: seed.challengeSlugs ?? [] })
      .where(eq(schema.lessons.slug, seed.slug))
      .run();
  }

  // The Make half of each lesson is additive in the same way (content_revision 7).
  for (const seed of LESSON_SEEDS) {
    const make = LESSON_MAKE[seed.slug];
    db.update(schema.lessons)
      .set({
        makeTemplateId: make?.makeTemplateId ?? null,
        alternativeTemplateIds: make?.alternativeTemplateIds ?? [],
      })
      .where(eq(schema.lessons.slug, seed.slug))
      .run();
  }

  // The Road grouping (content_revision 9): chapter, position, gating exercises
  // and the hero art key. Applied to every lesson so an existing 1.6 database
  // gains the map in place without touching progress, projects or points.
  for (const seed of LESSON_SEEDS) {
    const road = LESSON_ROAD[seed.slug];
    db.update(schema.lessons)
      .set({
        chapterSlug: road?.chapterSlug ?? null,
        chapterPosition: road?.position ?? null,
        requiredChallengeSlugs: road?.requiredChallengeSlugs ?? [],
        heroArt: road?.heroArt ?? null,
      })
      .where(eq(schema.lessons.slug, seed.slug))
      .run();
  }

  // The "A closer look" concept block (content_revision 11): a paragraph and an
  // examples table for every lesson. Additive; no progress row is touched.
  for (const seed of LESSON_SEEDS) {
    db.update(schema.lessons)
      .set({ concept: seed.concept ?? null })
      .where(eq(schema.lessons.slug, seed.slug))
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
 * The Make half of the flow contract is hand-authored too: every lesson must have
 * exactly one primary Make, and the `starter` sentinel is only valid for a code
 * lesson (decision: starter for code, template for unplugged). A typo must stop
 * the boot rather than ship a lesson with no way to make something.
 */
function validateLessonMake(): string[] {
  const problems: string[] = [];
  for (const lesson of LESSON_SEEDS) {
    const make = LESSON_MAKE[lesson.slug];
    if (!make || !make.makeTemplateId) {
      problems.push(`lesson '${lesson.slug}' has no primary Make`);
      continue;
    }
    if (make.makeTemplateId === MAKE_FROM_STARTER && (lesson.kind ?? 'code') !== 'code') {
      problems.push(`lesson '${lesson.slug}' is ${lesson.kind} but its Make is its starter`);
    }
    if ((make.alternativeTemplateIds ?? []).includes(make.makeTemplateId)) {
      problems.push(`lesson '${lesson.slug}' repeats its primary Make as an alternative`);
    }
  }
  return problems;
}

const KEBAB_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * One-shot, idempotent project provenance backfill (content_revision 7).
 *
 * Every project created before provenance existed came from the gallery, so the
 * `source_kind` column default ('template') is already right. `source_slug` records
 * the template id; a `lesson:<slug>` project is a lesson starter and keeps its
 * lesson back-link instead. A row that already carries a slug is never touched, so
 * re-running is a no-op and a newer project can never be rewritten.
 */
function backfillProjectProvenance(db: DB): void {
  if (hasSentinel(db, PROVENANCE_SENTINEL)) return;
  const rows = db.select().from(schema.projects).all();
  for (const project of rows) {
    if (project.sourceSlug) continue;
    const lessonSlug = project.template.startsWith('lesson:') ? project.template.slice(7) : '';
    // Only claim lesson provenance for a lesson that still exists; a stale
    // `lesson:<slug>` template must not become a back-link to a deleted module.
    const lessonExists =
      lessonSlug !== '' &&
      KEBAB_ID.test(lessonSlug) &&
      db.select({ slug: schema.lessons.slug }).from(schema.lessons).where(eq(schema.lessons.slug, lessonSlug)).all().length > 0;
    if (lessonExists) {
      db.update(schema.projects)
        .set({ sourceKind: 'lesson', sourceSlug: lessonSlug })
        .where(eq(schema.projects.id, project.id))
        .run();
      continue;
    }
    if (KEBAB_ID.test(project.template)) {
      db.update(schema.projects)
        .set({ sourceKind: 'template', sourceSlug: project.template })
        .where(eq(schema.projects.id, project.id))
        .run();
    }
    // Anything else keeps kind 'template' and a null slug: provenance unknown.
  }
  markSeeded(db, PROVENANCE_SENTINEL, Date.now());
}

/**
 * The challenge-kind mirror behind Play → Make. `CHALLENGE_SEEDS` is authoritative;
 * `CHALLENGE_KINDS` is the hand-copied table the web gate compares against, so a
 * mismatch must stop the boot instead of shipping a challenge that routes to the
 * wrong Make (or none).
 */
function validateChallengeKinds(): string[] {
  const problems: string[] = [];
  const seeded = new Set<string>();
  for (const challenge of CHALLENGE_SEEDS) {
    seeded.add(challenge.slug);
    const mirrored = CHALLENGE_KINDS[challenge.slug];
    if (!mirrored) {
      problems.push(`challenge '${challenge.slug}' is missing from challenge-kinds.json`);
    } else if (mirrored !== (challenge.kind ?? 'code')) {
      problems.push(
        `challenge '${challenge.slug}' is '${challenge.kind ?? 'code'}' but the mirror says '${mirrored}'`,
      );
    }
  }
  for (const slug of Object.keys(CHALLENGE_KINDS)) {
    if (!seeded.has(slug)) problems.push(`challenge-kinds.json lists unknown challenge '${slug}'`);
  }
  return problems;
}

/**
 * Boot seed, in generations:
 *   v1 — profiles, the original six modules, PIN, defaults.
 *   v2 — the Stage 1 logic curriculum and its puzzles.
 *   v3 — rewritten Stage 2 lesson bodies.
 *   content_revision 4 — Stage 0 "Before Code" (4 lessons, 12 puzzles) and the
 *   ord shift that puts it in front of the logic track.
 *   content_revision 5 — the "HTML is boxes" bridge (1 lesson, 4 htmllab
 *   puzzles) between Stage 0 and the markup modules, with the matching ord shift.
 *   content_revision 6 — lesson → challenge links (`lessons.challenge_slugs`),
 *   so an unplugged lesson's "Go to Play" opens its own mission.
 *   content_revision 7 — the Make half (`lessons.make_template_id` +
 *   `alternative_template_ids`), plus the one-shot project provenance backfill.
 *   content_revision 8 — the learning-flow prose pass: every lesson body names
 *   its linked mission(s) and its primary Make by their real titles.
 *   content_revision 9 — the Road to Coding grouping (`chapter_slug`,
 *   `chapter_position`, `required_challenge_slugs`, `hero_art`), seeded from
 *   `data/road.ts`. Additive; no progress, project or point row is touched.
 *   content_revision 10 — the art keys move to the P2a convention
 *   `lesson/<slug>` and `chapter/<slug>` (was `lessons/` and `chapters/`).
 *   content_revision 11 — the "A closer look" concept block (`lessons.concept`)
 *   on every lesson: a short paragraph and a WHEN/THEN-style examples table.
 *
 * Safe to run on every boot. Fresh installs get every generation in one pass;
 * existing installs get only the generations they are missing.
 */
export function seedIfNeeded(db: DB = getDb()): void {
  const now = Date.now();

  // The mapping is hand-authored; a typo must stop the boot rather than ship a
  // dead link. CI runs the same check (`npm --prefix apps/api run check:content`).
  const linkProblems = validateLessonChallengeLinks(
    LESSON_SEEDS,
    CHALLENGE_SEEDS.map((challenge) => challenge.slug),
  );
  if (linkProblems.length > 0) {
    throw new Error(`Lesson/challenge links are invalid:\n  ${linkProblems.join('\n  ')}`);
  }

  // Same for the Make half: no lesson may ship without a way to make something.
  const makeProblems = validateLessonMake();
  if (makeProblems.length > 0) {
    throw new Error(`Lesson Make routes are invalid:\n  ${makeProblems.join('\n  ')}`);
  }

  // And for the road map: every lesson placed once, every gate real.
  const roadProblems = validateRoadMap({
    lessonSlugs: LESSON_SEEDS.map((lesson) => lesson.slug),
    challengeKinds: new Map(CHALLENGE_SEEDS.map((challenge) => [challenge.slug, challenge.kind ?? 'code'])),
  });
  if (roadProblems.length > 0) {
    throw new Error(`Road map is invalid:\n  ${roadProblems.join('\n  ')}`);
  }

  // The 2.1 "A closer look" block: a malformed concept must stop the boot, the
  // same way a dead mission link or a missing Make does.
  const conceptProblems = LESSON_SEEDS.flatMap((lesson) =>
    lessonConceptProblems(lesson.slug, lesson.concept),
  );
  if (conceptProblems.length > 0) {
    throw new Error(`Lesson concept blocks are invalid:\n  ${conceptProblems.join('\n  ')}`);
  }

  const kindProblems = validateChallengeKinds();
  if (kindProblems.length > 0) {
    throw new Error(`Challenge kind mirror is invalid:\n  ${kindProblems.join('\n  ')}`);
  }

  if (!hasSentinel(db, SEED_SENTINEL)) {
    // --- Profiles -----------------------------------------------------
    // Demo learners are gated by SEED_DEMO_PROFILES; a real family install
    // starts empty and runs the first-run setup wizard instead.
    if (seedDemoProfiles()) {
      db.insert(schema.profiles)
        .values([
          {
            id: 'prof_alex',
            accountId: null,
            name: 'Alex',
            avatar: '🚀',
            tier: 'builder',
            dailyAiLimit: DEFAULT_DAILY_AI_LIMIT,
            createdAt: now,
          },
          {
            id: 'prof_sam',
            accountId: null,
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

    db.insert(schema.settings)
      .values({ key: 'daily_ai_limit_default', value: { value: DEFAULT_DAILY_AI_LIMIT } })
      .onConflictDoNothing()
      .run();

    markSeeded(db, SEED_SENTINEL, now);
    // A fresh install already has everything v2 adds.
    markSeeded(db, SEED_V2_SENTINEL, now);

    // Demo mode creates linked accounts so someone can log in immediately; a
    // real install has no parent account yet and runs the setup wizard.
    if (seedDemoProfiles()) {
      seedDemoAccounts(db, now);
      markSetupComplete(db);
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

  backfillProjectProvenance(db);

  // Demo top-up for an already-seeded database (e.g. a dev DB that predates
  // accounts). Only when demo mode is explicitly on and no parent exists yet.
  if (seedDemoProfiles() && !hasParentAccount()) {
    const demoProfile = db.select().from(schema.profiles).where(eq(schema.profiles.id, 'prof_alex')).all();
    if (demoProfile.length > 0 && !demoProfile[0].accountId) {
      seedDemoAccounts(db, now);
      markSetupComplete(db);
    }
  }
}
