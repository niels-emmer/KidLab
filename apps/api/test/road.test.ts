import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { getDb, initDb, schema } from '../src/db';
import { seedIfNeeded } from '../src/db/seed';
import { backfillActivity, sweepChampions } from '../src/lib/gamification';
import { recordProgress } from '../src/lib/progress';
import {
  buildRoad,
  ensureLessonMastery,
  evaluateLessonMastery,
  isLessonUnlocked,
} from '../src/lib/road';
import { buildApp } from '../src/index';
import { LESSON_ROAD, ROAD_LESSON_ORDER } from '../src/data/road';

/**
 * Road to Coding P1 tests. They run against a throwaway DATA_DIR (see
 * test/setup.ts) and the real seed, so the assertions exercise the shipped map
 * and the real routes rather than a hand-built fixture.
 */

function challengeIdsFor(lessonSlug: string): string[] {
  return LESSON_ROAD[lessonSlug].requiredChallengeSlugs;
}

/** Directly write the two kinds of evidence a 1.6 install would already have. */
function grandfather(
  profileId: string,
  lessons: string[],
  options: { includeGates?: boolean } = {},
): void {
  for (const slug of lessons) {
    recordProgress(profileId, 'lesson', slug);
    if (options.includeGates !== false) {
      for (const gate of challengeIdsFor(slug)) recordProgress(profileId, 'challenge', gate);
    }
  }
}

function createProfile(name = 'Test Kid'): string {
  const id = `prof_test_${randomUUID()}`;
  getDb()
    .insert(schema.profiles)
    .values({
      id,
      accountId: null,
      name,
      avatar: '🐣',
      tier: 'explorer',
      dailyAiLimit: 50,
      createdAt: Date.now(),
    })
    .run();
  return id;
}

function sessionCookie(setCookie: string | string[] | undefined): string {
  const raw = Array.isArray(setCookie) ? setCookie.join(';') : (setCookie ?? '');
  const match = raw.match(/kidlab_session=([^;]+)/);
  assert.ok(match, 'login should set a session cookie');
  return decodeURIComponent(match[1]);
}

let app: FastifyInstance;
let samCookie: string;

before(async () => {
  initDb();
  seedIfNeeded(getDb());
  backfillActivity();
  sweepChampions();
  app = await buildApp();
  await app.ready();

  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'sam', password: 'demo1234' },
  });
  assert.equal(login.statusCode, 200, login.body);
  samCookie = sessionCookie(login.headers['set-cookie']);
});

// --- Fresh profile: the shape of the map ------------------------------------

test('fresh profile: 6 chapters, 19 lessons, one available frontier', () => {
  const profileId = createProfile();
  const road = buildRoad(profileId);

  assert.equal(road.chapters.length, 6);
  assert.equal(road.progress.lessonsTotal, 19);
  assert.equal(road.progress.lessonsDone, 0);
  assert.equal(road.progress.exercisesTotal, 26);
  assert.equal(road.status.id, 'noob');
  assert.equal(road.nextStatus?.id, 'tinkerer');
  assert.equal(road.resume?.lessonSlug, 'rules-around-you');

  const lessons = road.chapters.flatMap((chapter) => chapter.lessons);
  assert.equal(lessons.length, 19);
  const open = lessons.filter((lesson) => lesson.state === 'available' || lesson.state === 'in-progress');
  assert.equal(open.length, 1, 'exactly one lesson is open for a fresh profile');
  assert.equal(open[0].slug, 'rules-around-you');
  assert.equal(lessons.filter((lesson) => lesson.state === 'locked').length, 18);
});

test('chapter progress and status are derived from mastered chapters', () => {
  const profileId = createProfile();
  grandfather(profileId, ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']);
  const road = buildRoad(profileId);

  const chapterOne = road.chapters[0];
  assert.equal(chapterOne.state, 'complete');
  assert.deepEqual(chapterOne.progress, { done: 3, total: 3, percent: 100 });
  assert.equal(road.status.id, 'tinkerer');
  assert.equal(road.nextStatus?.id, 'box-builder');
  assert.equal(road.resume?.lessonSlug, 'order-matters');
});

// --- Unlock rules -----------------------------------------------------------

test('a locked lesson is 409 on understand; the current lesson is 200', async () => {
  getDb().delete(schema.progress).where(eq(schema.progress.profileId, 'prof_sam')).run();

  const locked = await app.inject({
    method: 'POST',
    url: '/api/progress',
    cookies: { kidlab_session: samCookie },
    payload: { kind: 'lesson', slug: 'turtle-first-steps' },
  });
  assert.equal(locked.statusCode, 409);
  assert.equal(JSON.parse(locked.body).error.code, 'lesson_locked');

  const current = await app.inject({
    method: 'POST',
    url: '/api/progress',
    cookies: { kidlab_session: samCookie },
    payload: { kind: 'lesson', slug: 'rules-around-you' },
  });
  assert.equal(current.statusCode, 200, current.body);
  assert.equal(JSON.parse(current.body).mastered, false);
});

test('understanding alone does not unlock the next lesson; all gates do', async () => {
  const profileId = createProfile();
  // Understand lesson 1 but pass no gates.
  recordProgress(profileId, 'lesson', 'rules-around-you');
  let road = buildRoad(profileId);
  let lessons = road.chapters.flatMap((chapter) => chapter.lessons);
  assert.equal(lessons[0].state, 'in-progress');
  assert.equal(lessons[1].state, 'locked');

  // Pass both gates — the same evidence a challenge check writes.
  for (const gate of challengeIdsFor('rules-around-you')) recordProgress(profileId, 'challenge', gate);
  ensureLessonMastery(profileId, 'rules-around-you');

  road = buildRoad(profileId);
  lessons = road.chapters.flatMap((chapter) => chapter.lessons);
  assert.equal(lessons[0].state, 'mastered');
  assert.equal(lessons[1].state, 'available');
  assert.equal(isLessonUnlocked(profileId, 'turtle-first-steps'), true);
});

test('a passed challenge unlocks the next lesson through the real check route', async () => {
  const profileId = 'prof_sam';
  getDb().delete(schema.progress).where(eq(schema.progress.profileId, profileId)).run();
  // Put sam at chapter 3: master lessons 1-5 so lesson 6 is open.
  grandfather(profileId, ROAD_LESSON_ORDER.slice(0, 5));

  const beforeRoad = buildRoad(profileId);
  const lessonSix = beforeRoad.chapters.flatMap((c) => c.lessons).find((l) => l.slug === 'truth-and-rules');
  assert.equal(lessonSix?.state, 'available');

  // Read the authored choice puzzle only to pick its correct option; the API
  // still grades server-side and never ships the answer to the client.
  const challenge = getDb()
    .select()
    .from(schema.challenges)
    .where(eq(schema.challenges.slug, 'rules-of-the-world'))
    .all()[0];
  const puzzle = challenge.puzzle as { options: Array<{ id: string; correct?: boolean }> };
  const correct = puzzle.options.find((option) => option.correct)?.id;
  assert.ok(correct, 'rules-of-the-world needs exactly one correct option');

  const check = await app.inject({
    method: 'POST',
    url: '/api/challenges/rules-of-the-world/check',
    cookies: { kidlab_session: samCookie },
    payload: { choiceId: correct },
  });
  assert.equal(check.statusCode, 200, check.body);
  assert.equal(JSON.parse(check.body).passed, true);

  // The gate is satisfied but the lesson is not understood yet.
  let lessons = buildRoad(profileId).chapters.flatMap((c) => c.lessons);
  assert.equal(lessons.find((l) => l.slug === 'truth-and-rules')?.state, 'in-progress');
  assert.equal(lessons.find((l) => l.slug === 'when-then')?.state, 'locked');

  const understand = await app.inject({
    method: 'POST',
    url: '/api/progress',
    cookies: { kidlab_session: samCookie },
    payload: { kind: 'lesson', slug: 'truth-and-rules' },
  });
  assert.equal(understand.statusCode, 200, understand.body);
  assert.equal(JSON.parse(understand.body).mastered, true);

  lessons = buildRoad(profileId).chapters.flatMap((c) => c.lessons);
  assert.equal(lessons.find((l) => l.slug === 'truth-and-rules')?.state, 'mastered');
  assert.equal(lessons.find((l) => l.slug === 'when-then')?.state, 'available');
});

test('deep link: a locked lesson still returns its lesson payload (read-only)', async () => {
  const res = await app.inject({ method: 'GET', url: '/api/lessons/turtle-first-steps' });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.slug, 'turtle-first-steps');
  assert.equal(body.chapterSlug, 'wake-up-robot');
  assert.ok(Array.isArray(body.requiredChallengeSlugs));
});

// --- Parent-authored lessons are outside the road, never stranded by it -----

test('a parent-authored lesson is unlocked and can be completed', async () => {
  const slug = 'my-own-lesson';
  getDb()
    .insert(schema.lessons)
    .values({
      id: `lsn_${randomUUID()}`,
      slug,
      title: 'My Own Lesson',
      summary: 'A lesson a parent made.',
      tier: 'both',
      ord: 999,
      contentMd: 'Read this.',
      diagram: null,
      videoUrl: null,
      videoPath: null,
      starter: { title: 'Starter', files: { html: '', css: '', js: '' } },
      kind: 'code',
      challengeSlugs: [],
      makeTemplateId: null,
      alternativeTemplateIds: [],
      chapterSlug: null,
      chapterPosition: null,
      requiredChallengeSlugs: [],
      heroArt: null,
      createdAt: Date.now(),
    })
    .onConflictDoNothing()
    .run();

  const res = await app.inject({
    method: 'POST',
    url: '/api/progress',
    cookies: { kidlab_session: samCookie },
    payload: { kind: 'lesson', slug },
  });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(JSON.parse(res.body).mastered, true, 'no gates means understood alone masters it');

  // It is not placed on the road, and completing it awards only the existing
  // lesson/streak events — there is no road award in P1.
  const road = buildRoad('prof_sam');
  assert.equal(
    road.chapters.flatMap((chapter) => chapter.lessons).some((lesson) => lesson.slug === slug),
    false,
  );
  const events = getDb()
    .select()
    .from(schema.activityEvents)
    .where(eq(schema.activityEvents.profileId, 'prof_sam'))
    .all()
    .filter((event) => event.slug === slug);
  assert.ok(events.every((event) => event.kind === 'lesson' || event.kind === 'streak'));
});

// --- Idempotent mastery -----------------------------------------------------

test('idempotent mastery: understand → exercise and exercise → understand agree', () => {
  const understandFirst = createProfile();
  recordProgress(understandFirst, 'lesson', 'html-is-boxes');
  assert.equal(ensureLessonMastery(understandFirst, 'html-is-boxes').mastered, false);
  for (const gate of challengeIdsFor('html-is-boxes')) recordProgress(understandFirst, 'challenge', gate);
  const a = ensureLessonMastery(understandFirst, 'html-is-boxes');
  const aAgain = ensureLessonMastery(understandFirst, 'html-is-boxes');
  assert.equal(a.mastered, true);
  assert.deepEqual(aAgain, a, 'calling the helper twice is identical');

  const exerciseFirst = createProfile();
  for (const gate of challengeIdsFor('html-is-boxes')) recordProgress(exerciseFirst, 'challenge', gate);
  assert.equal(ensureLessonMastery(exerciseFirst, 'html-is-boxes').mastered, false);
  recordProgress(exerciseFirst, 'lesson', 'html-is-boxes');
  const b = ensureLessonMastery(exerciseFirst, 'html-is-boxes');
  assert.equal(b.mastered, true);
  assert.deepEqual(b, a);

  // No duplicate progress rows were created by repeated evaluation.
  const rows = getDb()
    .select()
    .from(schema.progress)
    .where(eq(schema.progress.profileId, understandFirst))
    .all();
  assert.equal(rows.length, 1 + challengeIdsFor('html-is-boxes').length);
});

// --- Grandfathering a 1.6-shaped profile ------------------------------------

test('a 1.6 profile is grandfathered by evidence, not reset or retro-paid', () => {
  const profileId = createProfile();
  // 1.6 wrote progress(kind='lesson') on open, so these count as understood.
  // Pass gates for chapter 1 only, plus an opened-but-unpassed lesson 17.
  grandfather(profileId, ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']);
  recordProgress(profileId, 'lesson', 'how-ai-learns');

  const road = buildRoad(profileId);
  assert.equal(road.status.id, 'tinkerer');
  assert.equal(road.resume?.lessonSlug, 'order-matters');

  const lessons = road.chapters.flatMap((chapter) => chapter.lessons);
  const lessonSeventeen = lessons.find((lesson) => lesson.slug === 'how-ai-learns');
  assert.equal(lessonSeventeen?.understood, true);
  assert.equal(lessonSeventeen?.state, 'locked', 'an out-of-order opened lesson is locked, not mastered');

  // The known chapter is marked complete; nothing was granted beyond the passes.
  assert.equal(road.progress.lessonsDone, 3);
  assert.equal(road.progress.exercisesDone, 5);
});

// --- Resume ----------------------------------------------------------------

test('resume is the first incomplete lesson of the first incomplete chapter', () => {
  const profileId = createProfile();
  assert.equal(buildRoad(profileId).resume?.lessonSlug, 'rules-around-you');

  grandfather(profileId, ['rules-around-you']);
  assert.equal(buildRoad(profileId).resume?.lessonSlug, 'turtle-first-steps');

  grandfather(profileId, ROAD_LESSON_ORDER.slice(1));
  const complete = buildRoad(profileId);
  assert.equal(complete.progress.lessonsDone, 19);
  assert.equal(complete.status.id, 'coding-wizard');
  assert.equal(complete.nextStatus, null);
  assert.equal(complete.resume, null);
});

test('progress rows never duplicate and a replay changes nothing', () => {
  const profileId = createProfile();
  recordProgress(profileId, 'challenge', 'turtle-reach-star');
  recordProgress(profileId, 'challenge', 'turtle-reach-star');
  const rows = getDb()
    .select()
    .from(schema.progress)
    .where(eq(schema.progress.profileId, profileId))
    .all();
  assert.equal(rows.length, 1);
  assert.equal(evaluateLessonMastery(profileId, 'turtle-first-steps').gatesPassed, false);
});
