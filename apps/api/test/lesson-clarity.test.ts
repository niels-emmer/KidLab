import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { getDb, initDb, schema } from '../src/db';
import { seedIfNeeded } from '../src/db/seed';
import { recordProgress } from '../src/lib/progress';
import { buildRoad } from '../src/lib/road';
import { buildApp } from '../src/index';
import type { LessonConcept } from '../src/data/lesson-concepts';

/**
 * KidLab 2.1 lesson-clarity tests.
 *
 * The parent asked for a concept paragraph + examples table on every lesson, and
 * for the gate to stay visible when a lesson is understood but not mastered (a
 * 1.6 lesson opened long ago is grandfathered as understood). These tests run
 * against the real seed and the real routes, like the road tests.
 */

let app: FastifyInstance;

before(async () => {
  initDb();
  seedIfNeeded(getDb());
  app = await buildApp();
  await app.ready();
});

function assertConcept(slug: string, concept: LessonConcept | null | undefined): void {
  assert.ok(concept, `${slug} has no concept block`);
  assert.ok(concept.intro.trim().length >= 40, `${slug} concept intro is too short`);
  assert.ok(concept.headers.length >= 2 && concept.headers.length <= 3, `${slug} headers`);
  assert.ok(concept.rows.length >= 3 && concept.rows.length <= 4, `${slug} rows`);
  for (const row of concept.rows) {
    assert.equal(row.length, concept.headers.length, `${slug} row width`);
  }
}

test('every lesson serves a complete "A closer look" block', async () => {
  const res = await app.inject({ method: 'GET', url: '/api/lessons' });
  assert.equal(res.statusCode, 200, res.body);
  const lessons = JSON.parse(res.body) as Array<{ slug: string; concept: LessonConcept | null }>;
  assert.equal(lessons.length, 19);

  for (const lesson of lessons) assertConcept(lesson.slug, lesson.concept);

  // The parent named this one: a literal WHEN/THEN table with 3-4 rows.
  const rules = lessons.find((lesson) => lesson.slug === 'rules-around-you');
  assert.ok(rules?.concept, 'rules-around-you needs a concept block');
  assert.deepEqual(rules.concept.headers, ['WHEN', 'THEN']);
  assert.equal(rules.concept.rows.length, 4);
});

test('a content_revision 10 database gains the concept block on the next seed', () => {
  const db = getDb();
  // Simulate a 2.0.0 database that predates the concept column values.
  db.update(schema.lessons).set({ concept: null }).run();
  db.insert(schema.settings)
    .values({ key: 'content_revision', value: { revision: 10 } })
    .onConflictDoUpdate({
      target: schema.settings.key,
      set: { value: { revision: 10 } },
    })
    .run();

  seedIfNeeded(db);

  const rows = db.select().from(schema.lessons).all();
  assert.equal(rows.length, 19);
  for (const row of rows) {
    assert.ok(row.concept, `${row.slug} concept was not backfilled`);
  }
  const revision = db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, 'content_revision'))
    .all()[0];
  assert.equal((revision.value as { revision: number }).revision, 11);
});

test('an understood but not mastered lesson is in-progress, never mastered', () => {
  const profileId = `prof_clarity_${randomUUID()}`;
  getDb()
    .insert(schema.profiles)
    .values({
      id: profileId,
      accountId: null,
      name: 'Clarity Kid',
      avatar: '🐣',
      tier: 'explorer',
      dailyAiLimit: 50,
      createdAt: Date.now(),
    })
    .run();

  // A 1.6-style read: understood, but no exercise has been passed.
  recordProgress(profileId, 'lesson', 'rules-around-you');

  const lesson = buildRoad(profileId)
    .chapters.flatMap((chapter) => chapter.lessons)
    .find((item) => item.slug === 'rules-around-you');
  assert.ok(lesson, 'rules-around-you is on the road');
  assert.equal(lesson.understood, true);
  assert.equal(lesson.state, 'in-progress');
  assert.notEqual(lesson.state, 'mastered');
});
