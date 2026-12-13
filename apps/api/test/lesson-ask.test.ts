import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { closeDb, getDb, initDb, schema } from '../src/db';
import { seedIfNeeded } from '../src/db/seed';
import { backfillActivity, sweepChampions } from '../src/lib/gamification';
import { saveOverrides } from '../src/lib/runtime';
import { recordProgress } from '../src/lib/progress';
import { LESSON_ROAD } from '../src/data/road';
import { LESSON_QUESTIONS_SETTING } from '../src/lib/lessonQuestions';
import { removeSetting, setSetting } from '../src/lib/store';
import { buildApp } from '../src/index';

/**
 * P3 "Ask about this lesson" tests. A local fake OpenAI-compatible server lets
 * the real `callLlm` path run end to end, so caps, `ai_usage`, logging and the
 * exact prompt/system/user split are all exercised without a real model.
 */

let app: FastifyInstance;
let cookie: string;
let fake: http.Server;
let fakeCalls = 0;
let lastBody: {
  messages?: Array<{ role: string; content: string }>;
} | null = null;
const fakeReply =
  'A rule has a WHEN and a THEN. Think of a doorbell: when someone presses it, it rings. What do you think the WHEN is in this lesson?';

function sessionCookie(setCookie: string | string[] | undefined): string {
  const raw = Array.isArray(setCookie) ? setCookie.join(';') : (setCookie ?? '');
  const match = raw.match(/kidlab_session=([^;]+)/);
  assert.ok(match, 'login should set a session cookie');
  return decodeURIComponent(match[1]);
}

function resetAsk(profileId = 'prof_sam'): void {
  const db = getDb();
  db.delete(schema.mentorLogs).where(eq(schema.mentorLogs.profileId, profileId)).run();
  db.delete(schema.aiUsage).where(eq(schema.aiUsage.profileId, profileId)).run();
  removeSetting(db, LESSON_QUESTIONS_SETTING);
}

function usage(profileId = 'prof_sam'): number {
  return getDb()
    .select()
    .from(schema.aiUsage)
    .where(eq(schema.aiUsage.profileId, profileId))
    .all()
    .reduce((sum, row) => sum + row.count, 0);
}

function logRows(profileId = 'prof_sam') {
  return getDb()
    .select()
    .from(schema.mentorLogs)
    .where(eq(schema.mentorLogs.profileId, profileId))
    .all();
}

function ask(slug: string, question: string) {
  return app.inject({
    method: 'POST',
    url: `/api/lessons/${slug}/ask`,
    cookies: { kidlab_session: cookie },
    payload: { question },
  });
}

function masterRoadLessons(slugs: string[]): void {
  for (const slug of slugs) {
    recordProgress('prof_sam', 'lesson', slug);
    for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
      recordProgress('prof_sam', 'challenge', gate);
    }
  }
}

before(async () => {
  initDb();
  seedIfNeeded(getDb());
  backfillActivity();
  sweepChampions();

  fake = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      fakeCalls += 1;
      try {
        lastBody = JSON.parse(body) as typeof lastBody;
      } catch {
        lastBody = null;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: fakeReply } }] }));
    });
  });
  await new Promise<void>((resolve) => fake.listen(0, '127.0.0.1', resolve));
  const port = (fake.address() as { port: number }).port;
  saveOverrides({
    llm: { apiKey: 'test-key', model: 'test-model', baseUrl: `http://127.0.0.1:${port}/v1` },
  });

  app = await buildApp();
  await app.ready();
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'sam', password: 'demo1234' },
  });
  assert.equal(login.statusCode, 200, login.body);
  cookie = sessionCookie(login.headers['set-cookie']);
});

after(async () => {
  await app.close();
  await new Promise<void>((resolve) => fake.close(() => resolve()));
  closeDb();
});

test('locked lesson: 409 and no model call', async () => {
  resetAsk();
  fakeCalls = 0;
  const res = await ask('turtle-first-steps', 'What does forward do?');
  assert.equal(res.statusCode, 409, res.body);
  assert.equal(JSON.parse(res.body).error.code, 'lesson_locked');
  assert.equal(fakeCalls, 0, 'the model must not be called for a locked lesson');
  assert.equal(logRows().length, 0);
  assert.equal(usage(), 0);
});

test('the lesson payload carries the ask state', async () => {
  resetAsk();
  const before = await app.inject({
    method: 'GET',
    url: '/api/lessons/rules-around-you',
    cookies: { kidlab_session: cookie },
  });
  assert.equal(before.statusCode, 200);
  assert.equal(JSON.parse(before.body).ask.limit, 3);
  assert.equal(JSON.parse(before.body).ask.remaining, 3);
});

test('per-lesson cap: 4th ask is 429 and ai_usage is unchanged', async () => {
  resetAsk();
  fakeCalls = 0;
  for (let i = 0; i < 3; i += 1) {
    const res = await ask('rules-around-you', `Question ${i + 1}?`);
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(JSON.parse(res.body).remaining, 2 - i);
  }
  assert.equal(fakeCalls, 3);
  assert.equal(usage(), 3);
  assert.equal(logRows().length, 3);

  const fourth = await ask('rules-around-you', 'One more?');
  assert.equal(fourth.statusCode, 429, fourth.body);
  const body = JSON.parse(fourth.body);
  assert.equal(body.error.code, 'lesson_question_limit');
  assert.equal(body.remaining, 0);
  assert.equal(fakeCalls, 3, 'the 4th ask must not reach the model');
  assert.equal(usage(), 3, 'ai_usage must not increase on a capped ask');
  assert.equal(logRows().length, 3);
});

test('the per-lesson cap comes from the parent setting', async () => {
  resetAsk();
  setSetting(getDb(), LESSON_QUESTIONS_SETTING, { value: 5 });
  fakeCalls = 0;
  for (let i = 0; i < 5; i += 1) {
    const res = await ask('rules-around-you', `Setting question ${i + 1}?`);
    assert.equal(res.statusCode, 200, res.body);
  }
  const sixth = await ask('rules-around-you', 'Sixth?');
  assert.equal(sixth.statusCode, 429, sixth.body);
  assert.equal(JSON.parse(sixth.body).error.code, 'lesson_question_limit');
  assert.equal(fakeCalls, 5);
  removeSetting(getDb(), LESSON_QUESTIONS_SETTING);
});

test('the existing ai_usage cap still applies', async () => {
  resetAsk();
  getDb()
    .update(schema.profiles)
    .set({ dailyAiLimit: 1 })
    .where(eq(schema.profiles.id, 'prof_sam'))
    .run();
  fakeCalls = 0;
  const first = await ask('rules-around-you', 'First question?');
  assert.equal(first.statusCode, 200, first.body);
  assert.equal(usage(), 1);
  const second = await ask('rules-around-you', 'Second question?');
  assert.equal(second.statusCode, 429, second.body);
  assert.equal(JSON.parse(second.body).error.code, 'ai_limit');
  assert.equal(fakeCalls, 1, 'the capped ask must not reach the model');
  assert.equal(usage(), 1);
  getDb()
    .update(schema.profiles)
    .set({ dailyAiLimit: 50 })
    .where(eq(schema.profiles.id, 'prof_sam'))
    .run();
});

test('daily ceiling: the 13th lesson question is 429', async () => {
  resetAsk();
  fakeCalls = 0;
  const now = Date.now();
  const slugs = ['turtle-first-steps', 'turtle-repeat', 'order-matters', 'html-is-boxes'];
  for (let i = 0; i < 12; i += 1) {
    getDb()
      .insert(schema.mentorLogs)
      .values({
        id: `log_day_${i}_${randomUUID()}`,
        profileId: 'prof_sam',
        mode: 'lesson',
        kind: 'lesson',
        provider: 'llm',
        code: { html: '', css: '', js: '' },
        question: 'Earlier question?',
        lessonSlug: slugs[i % slugs.length],
        reply: 'Earlier reply.',
        createdAt: now,
      })
      .run();
  }
  // The target lesson has no per-lesson rows, so the daily ceiling is the block.
  const res = await ask('rules-around-you', 'One more today?');
  assert.equal(res.statusCode, 429, res.body);
  assert.equal(JSON.parse(res.body).error.code, 'lesson_question_daily');
  assert.equal(fakeCalls, 0);
  assert.equal(usage(), 0);
});

test('question validation: empty and oversized are rejected', async () => {
  resetAsk();
  fakeCalls = 0;
  const empty = await ask('rules-around-you', '   ');
  assert.equal(empty.statusCode, 400);
  assert.equal(JSON.parse(empty.body).error.code, 'question_required');
  const long = await ask('rules-around-you', 'x'.repeat(281));
  assert.equal(long.statusCode, 400);
  assert.equal(JSON.parse(long.body).error.code, 'question_too_long');
  assert.equal(fakeCalls, 0);
  assert.equal(logRows().length, 0);
});

test('offline: 503 and nothing is consumed', async () => {
  resetAsk();
  fakeCalls = 0;
  saveOverrides({});
  const res = await ask('rules-around-you', 'What is a rule?');
  assert.equal(res.statusCode, 503, res.body);
  assert.equal(JSON.parse(res.body).error.code, 'offline');
  assert.equal(fakeCalls, 0);
  assert.equal(logRows().length, 0);
  assert.equal(usage(), 0);

  const port = (fake.address() as { port: number }).port;
  saveOverrides({
    llm: { apiKey: 'test-key', model: 'test-model', baseUrl: `http://127.0.0.1:${port}/v1` },
  });
});

test('the prompt uses public lesson fields only and never the exercise answer', async () => {
  resetAsk();
  masterRoadLessons(['rules-around-you', 'turtle-first-steps', 'turtle-repeat', 'order-matters', 'html-is-boxes']);
  const lesson = getDb()
    .select()
    .from(schema.lessons)
    .where(eq(schema.lessons.slug, 'truth-and-rules'))
    .all()[0];
  const challenge = getDb()
    .select()
    .from(schema.challenges)
    .where(eq(schema.challenges.slug, 'rules-of-the-world'))
    .all()[0];
  const puzzle = challenge.puzzle as { options: Array<{ text: string; correct?: boolean }> };
  const expected = puzzle.options.find((option) => option.correct)?.text ?? '';
  fakeCalls = 0;
  lastBody = null;
  const res = await ask('truth-and-rules', 'What does a true sentence mean?');
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(fakeCalls, 1);
  const messages = lastBody?.messages;
  assert.ok(messages && messages.length === 2);
  const system = messages[0].content;
  const user = messages[1].content;
  assert.equal(user, 'What does a true sentence mean?', 'the user message is the question only');
  assert.ok(system.includes('Never give the exercise answer'));
  assert.ok(system.includes(lesson.summary));
  assert.ok(!system.includes(lesson.contentMd), 'the reviewed body must not be sent');
  assert.ok(!system.includes(challenge.instructionsMd), 'the exercise instructions must not be sent');
  if (expected) assert.ok(!system.includes(expected), 'the hidden option text must not be sent');
  assert.ok(!system.includes('prof_sam'), 'no profile id in the prompt');
  assert.ok(!system.includes('test-key'), 'no API key in the prompt');
  assert.ok(!JSON.parse(res.body).reply.includes(expected), 'the answer must not contain the solution');
});

test('existing mentor flow still writes a mentor log', async () => {
  resetAsk();
  fakeCalls = 0;
  const res = await app.inject({
    method: 'POST',
    url: '/api/mentor',
    cookies: { kidlab_session: cookie },
    payload: { profileId: 'prof_sam', mode: 'explain', code: { html: '', css: '', js: '' } },
  });
  assert.equal(res.statusCode, 200, res.body);
  const body = JSON.parse(res.body);
  assert.equal(body.provider, 'llm');
  assert.ok(body.reply);
  const rows = logRows();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].kind, 'mentor');
  assert.equal(rows[0].mode, 'explain');
  assert.equal(rows[0].lessonSlug, null);
  assert.equal(usage(), 1);
});
