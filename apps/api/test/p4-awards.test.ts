import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { getDb, initDb, schema } from '../src/db';
import { seedIfNeeded } from '../src/db/seed';
import {
  CHAMPION_BONUS,
  POINTS,
  awardAgentTest,
  awardEvent,
  awardProgress,
  awardProject,
  awardVersion,
  backfillActivity,
  buildScoreboard,
  roadAwardsCutoverAt,
  sweepChampions,
  utcDateKey,
} from '../src/lib/gamification';
import { recordProgress } from '../src/lib/progress';
import { buildRoad, ensureLessonMastery } from '../src/lib/road';
import { deriveRoadStatus } from '../src/lib/roadStatus';
import { buildFamilyStats } from '../src/lib/stats';
import { LESSON_ROAD, ROAD_LESSON_ORDER } from '../src/data/road';
import { buildApp } from '../src/index';

/** P4 awards, caps, status, grandfathering and summary-marker tests. */

let app: FastifyInstance;
let samCookie: string;
let parentCookie: string;
let alexCookie: string;

function sessionCookie(setCookie: string | string[] | undefined): string {
  const raw = Array.isArray(setCookie) ? setCookie.join(';') : (setCookie ?? '');
  const match = raw.match(/kidlab_session=([^;]+)/);
  assert.ok(match, 'login should set a session cookie');
  return decodeURIComponent(match[1]);
}

function createProfile(name = 'P4 Kid'): string {
  const id = `prof_p4_${randomUUID()}`;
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

function profileRow(id: string) {
  return getDb().select().from(schema.profiles).where(eq(schema.profiles.id, id)).all()[0];
}

function events(profileId: string) {
  return getDb()
    .select()
    .from(schema.activityEvents)
    .where(eq(schema.activityEvents.profileId, profileId))
    .all();
}

function points(profileId: string): number {
  return events(profileId).reduce((sum, event) => sum + event.points, 0);
}

function masterLesson(profileId: string, slug: string, at?: number): void {
  recordProgress(profileId, 'lesson', slug, at);
  for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
    recordProgress(profileId, 'challenge', gate, at);
  }
  ensureLessonMastery(profileId, slug);
}

function insertProgress(profileId: string, kind: 'lesson' | 'challenge', slug: string, at: number): void {
  getDb()
    .insert(schema.progress)
    .values({
      id: `prg_${profileId}_${kind}_${slug}`,
      profileId,
      kind,
      slug,
      createdAt: at,
    })
    .run();
}

async function login(username: string): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username, password: 'demo1234' },
  });
  assert.equal(res.statusCode, 200, res.body);
  return sessionCookie(res.headers['set-cookie']);
}

before(async () => {
  initDb();
  seedIfNeeded(getDb());
  backfillActivity();
  sweepChampions();
  app = await buildApp();
  await app.ready();
  samCookie = await login('sam');
  parentCookie = await login('parent');
  alexCookie = await login('alex');
});

test('each new award value lands once', () => {
  const profileId = createProfile();
  masterLesson(profileId, 'rules-around-you');
  const rows = events(profileId);
  const mastered = rows.filter((event) => event.kind === 'lesson_mastered');
  assert.equal(mastered.length, 1);
  assert.equal(mastered[0].points, 60);
  assert.equal(mastered[0].slug, 'rules-around-you');
  const challenges = rows.filter((event) => event.kind === 'challenge');
  assert.equal(challenges.length, LESSON_ROAD['rules-around-you'].requiredChallengeSlugs.length);
  assert.ok(challenges.every((event) => event.points === 30));
  assert.equal(rows.filter((event) => event.kind === 'lesson').length, 0, 'a read no longer pays 20');
  assert.equal(rows.filter((event) => event.kind === 'chapter').length, 0);
});

test('understand-then-exercise and exercise-then-understand pay the same', () => {
  const a = createProfile();
  const b = createProfile();
  recordProgress(a, 'lesson', 'rules-around-you');
  for (const gate of LESSON_ROAD['rules-around-you'].requiredChallengeSlugs) recordProgress(a, 'challenge', gate);
  ensureLessonMastery(a, 'rules-around-you');

  for (const gate of LESSON_ROAD['rules-around-you'].requiredChallengeSlugs) recordProgress(b, 'challenge', gate);
  recordProgress(b, 'lesson', 'rules-around-you');
  ensureLessonMastery(b, 'rules-around-you');

  const signature = (profileId: string) =>
    events(profileId)
      .filter((event) => event.kind !== 'streak')
      .map((event) => `${event.kind}:${event.slug}:${event.points}`)
      .sort();
  assert.deepEqual(signature(a), signature(b));
});

test('replay and re-read pay 0', () => {
  const profileId = createProfile();
  masterLesson(profileId, 'rules-around-you');
  const beforeEvents = events(profileId);
  const beforePoints = points(profileId);
  recordProgress(profileId, 'lesson', 'rules-around-you');
  for (const gate of LESSON_ROAD['rules-around-you'].requiredChallengeSlugs) {
    recordProgress(profileId, 'challenge', gate);
  }
  ensureLessonMastery(profileId, 'rules-around-you');
  assert.equal(events(profileId).length, beforeEvents.length);
  assert.equal(points(profileId), beforePoints);
});

test('chapter and road awards fire exactly once', () => {
  const profileId = createProfile();
  for (const slug of ROAD_LESSON_ORDER) masterLesson(profileId, slug);
  const rows = events(profileId);
  const chapters = rows.filter((event) => event.kind === 'chapter');
  assert.equal(chapters.length, 6);
  assert.ok(chapters.every((event) => event.points === 100));
  const mastered = rows.filter((event) => event.kind === 'lesson_mastered');
  assert.equal(mastered.length, 19);
  assert.ok(mastered.every((event) => event.points === 60));
  const road = rows.filter((event) => event.kind === 'road');
  assert.equal(road.length, 1);
  assert.equal(road[0].points, 250);
  assert.equal(road[0].slug, 'v2');

  const before = rows.length;
  ensureLessonMastery(profileId, 'rules-around-you');
  assert.equal(events(profileId).length, before);
});

test('project creation pays once per UTC day across many projects', async () => {
  const profileId = createProfile();
  for (let i = 0; i < 4; i += 1) {
    const res = await app.inject({
      method: 'POST',
      url: '/api/projects',
      cookies: { kidlab_session: parentCookie },
      payload: {
        profileId,
        title: `Blank ${i}`,
        template: 'starter',
        files: { html: '', css: '', js: '' },
      },
    });
    assert.equal(res.statusCode, 200, res.body);
  }
  const projectEvents = events(profileId).filter((event) => event.kind === 'project');
  assert.equal(projectEvents.length, 1);
  assert.equal(projectEvents[0].points, 10);
});

test('agent-test pays once per profile per day across projects', () => {
  const profileId = createProfile();
  const at = Date.now();
  awardAgentTest(profileId, 'project-a', 'A', at);
  awardAgentTest(profileId, 'project-b', 'B', at);
  awardAgentTest(profileId, 'project-c', 'C', at);
  const tests = events(profileId).filter((event) => event.kind === 'agent_test');
  assert.equal(tests.length, 1);
  assert.equal(tests[0].slug, utcDateKey(at));
  assert.equal(tests[0].points, 15);
});

test('version, streak and champion values are unchanged', () => {
  assert.equal(POINTS.version, 5);
  assert.equal(POINTS.streak, 5);
  assert.equal(CHAMPION_BONUS, 50);

  const profileId = createProfile();
  const at = Date.now();
  awardVersion(profileId, 'p1', 'P1', at);
  awardVersion(profileId, 'p2', 'P2', at);
  awardVersion(profileId, 'p3', 'P3', at);
  assert.equal(events(profileId).filter((event) => event.kind === 'version').length, 2);
  assert.equal(events(profileId).filter((event) => event.kind === 'streak')[0]?.points, 5);

  // A closed week still produces one champion and the 50-point career bonus.
  const old = Date.parse('2000-01-03T12:00:00.000Z'); // a Monday, long closed
  awardEvent({ profileId, kind: 'lesson', slug: 'champion-probe', at: old });
  sweepChampions();
  const win = getDb()
    .select()
    .from(schema.weeklyChampions)
    .where(eq(schema.weeklyChampions.weekStart, '2000-01-03'))
    .all()[0];
  assert.ok(win);
  assert.equal(win.profileId, profileId);
  const board = buildScoreboard(profileRow(profileId), 'all');
  assert.equal(board.me.points, points(profileId) + 50);
});

test('status is derived from chapters even when points are low', () => {
  const profileId = createProfile();
  for (const slug of ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']) {
    insertProgress(profileId, 'lesson', slug, Date.now());
    for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
      insertProgress(profileId, 'challenge', gate, Date.now());
    }
  }
  assert.equal(points(profileId), 0);
  assert.equal(deriveRoadStatus(profileId).status.id, 'tinkerer');
  assert.equal(buildRoad(profileId).status.id, 'tinkerer');
  const board = buildScoreboard(profileRow(profileId), 'all');
  assert.equal(board.me.points, 0);
  assert.equal(board.me.status.id, 'tinkerer');
});

test('a grandfathered lesson/chapter gets 0 new events; a post-cutover lesson pays', () => {
  const cutover = roadAwardsCutoverAt();
  const old = cutover - 86_400_000;

  const grandfathered = createProfile();
  insertProgress(grandfathered, 'lesson', 'rules-around-you', old);
  for (const gate of LESSON_ROAD['rules-around-you'].requiredChallengeSlugs) {
    insertProgress(grandfathered, 'challenge', gate, old);
  }
  assert.equal(ensureLessonMastery(grandfathered, 'rules-around-you').mastered, true);
  assert.equal(events(grandfathered).filter((event) => event.kind === 'lesson_mastered').length, 0);
  assert.equal(events(grandfathered).filter((event) => event.kind === 'chapter').length, 0);

  // The whole of chapter 1 was complete before the cutover: no chapter award.
  const oldChapter = createProfile();
  for (const slug of ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']) {
    insertProgress(oldChapter, 'lesson', slug, old);
    for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
      insertProgress(oldChapter, 'challenge', gate, old);
    }
  }
  ensureLessonMastery(oldChapter, 'rules-around-you');
  assert.equal(events(oldChapter).filter((event) => event.kind === 'lesson_mastered').length, 0);
  assert.equal(events(oldChapter).filter((event) => event.kind === 'chapter').length, 0);

  // A lesson completed after the cutover pays normally.
  const paid = createProfile();
  masterLesson(paid, 'rules-around-you');
  assert.equal(events(paid).filter((event) => event.kind === 'lesson_mastered').length, 1);
});

test('a challenge pass outside the road pays 30 once; repeats pay 0', () => {
  const profileId = createProfile();
  const at = Date.now();
  awardProgress(profileId, 'challenge', 'boxes-list', at);
  awardProgress(profileId, 'challenge', 'boxes-list', at);
  const rows = events(profileId).filter((event) => event.kind === 'challenge');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].points, 30);
});

test('a deleted lesson cannot split road, status and certificates', async () => {
  const profileId = createProfile('Deletion Kid');
  const lesson = getDb()
    .select()
    .from(schema.lessons)
    .where(eq(schema.lessons.slug, 'turtle-repeat'))
    .all()[0];
  assert.ok(lesson, 'seeded lesson exists');

  try {
    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/lessons/${lesson.id}`,
      cookies: { kidlab_session: parentCookie },
    });
    assert.equal(deleted.statusCode, 200, deleted.body);

    // The two remaining chapter-1 lessons now complete the chapter.
    masterLesson(profileId, 'rules-around-you');
    masterLesson(profileId, 'turtle-first-steps');

    const road = buildRoad(profileId);
    const chapter = road.chapters.find((candidate) => candidate.slug === 'wake-up-robot');
    assert.ok(chapter);
    assert.equal(chapter.state, 'complete');
    assert.deepEqual(chapter.progress, { done: 2, total: 2, percent: 100 });
    assert.equal(chapter.lessons.length, 2);
    assert.ok(!chapter.lessons.some((entry) => entry.slug === 'turtle-repeat'));

    // Status advances with the road, not with the authored six-lesson map.
    assert.equal(road.status.id, 'tinkerer');
    assert.equal(deriveRoadStatus(profileId).status.id, 'tinkerer');

    // The chapter award and its certificate agree with that completion.
    assert.equal(
      events(profileId).filter((event) => event.kind === 'chapter' && event.slug === 'wake-up-robot').length,
      1,
    );
    const certificate = getDb()
      .select()
      .from(schema.certificates)
      .where(eq(schema.certificates.profileId, profileId))
      .all()
      .find((row) => row.chapterSlug === 'wake-up-robot');
    assert.ok(certificate, 'a completed chapter earns a certificate');
    const payload = certificate.payload as { lessons: Array<{ slug: string }>; lessonCount: number };
    assert.deepEqual(
      payload.lessons.map((entry) => entry.slug),
      ['rules-around-you', 'turtle-first-steps'],
    );
    assert.equal(payload.lessonCount, 2);
  } finally {
    const stillThere = getDb()
      .select()
      .from(schema.lessons)
      .where(eq(schema.lessons.slug, 'turtle-repeat'))
      .all();
    if (stillThere.length === 0) getDb().insert(schema.lessons).values(lesson).run();
  }
});

test('the status summary is grandfathered-only, server-side and idempotent', async () => {
  const cutover = roadAwardsCutoverAt();
  const old = cutover - 86_400_000;

  // A noob profile never sees a summary.
  const noob = await app.inject({
    method: 'GET',
    url: '/api/road',
    cookies: { kidlab_session: alexCookie },
  });
  assert.equal(JSON.parse(noob.body).showStatusSummary, false);

  // A status earned *in* 2.0 is not "already" anything: no grandfather card.
  for (const slug of ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']) {
    masterLesson('prof_alex', slug);
  }
  const earned = await app.inject({
    method: 'GET',
    url: '/api/road',
    cookies: { kidlab_session: alexCookie },
  });
  const earnedBody = JSON.parse(earned.body);
  assert.equal(earnedBody.status.id, 'tinkerer');
  assert.equal(earnedBody.showStatusSummary, false);

  // A profile that was already a Tinkerer before the cutover gets the card once.
  for (const slug of ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']) {
    insertProgress('prof_sam', 'lesson', slug, old);
    for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
      insertProgress('prof_sam', 'challenge', gate, old);
    }
  }
  const first = await app.inject({
    method: 'GET',
    url: '/api/road',
    cookies: { kidlab_session: samCookie },
  });
  assert.equal(first.statusCode, 200);
  assert.equal(JSON.parse(first.body).showStatusSummary, true);

  const dismiss = await app.inject({
    method: 'POST',
    url: '/api/road/summary-seen',
    cookies: { kidlab_session: samCookie },
  });
  assert.equal(dismiss.statusCode, 200);

  // A second session on another "device" no longer sees it.
  const secondCookie = await login('sam');
  const second = await app.inject({
    method: 'GET',
    url: '/api/road',
    cookies: { kidlab_session: secondCookie },
  });
  assert.equal(JSON.parse(second.body).showStatusSummary, false);

  const again = await app.inject({
    method: 'POST',
    url: '/api/road/summary-seen',
    cookies: { kidlab_session: secondCookie },
  });
  assert.equal(again.statusCode, 200);
});

test('parent stats count mastered lessons and keep historical lesson events', () => {
  const profileId = createProfile('Stats Kid');
  const before = buildFamilyStats().usage.lessonsCompleted;
  masterLesson(profileId, 'rules-around-you');
  masterLesson(profileId, 'turtle-first-steps');
  // A pre-2.0 row still counts once for history.
  awardEvent({ profileId, kind: 'lesson', slug: 'legacy-lesson' });

  const stats = buildFamilyStats();
  const row = stats.profiles.find((profile) => profile.id === profileId);
  assert.ok(row);
  assert.equal(row.lessons, 3);
  assert.equal(stats.usage.lessonsCompleted, before + 3);
});

test('scoreboard players carry the derived status', () => {
  const profileId = createProfile();
  for (const slug of ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']) {
    insertProgress(profileId, 'lesson', slug, Date.now());
    for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
      insertProgress(profileId, 'challenge', gate, Date.now());
    }
  }
  const board = buildScoreboard(profileRow(profileId), 'all');
  const player = board.players.find((row) => row.profileId === profileId);
  assert.ok(player);
  assert.equal(player.status.id, 'tinkerer');
  assert.equal(board.me.status.id, 'tinkerer');
});
