import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { getDb, getSqlite, initDb, schema } from '../src/db';
import { seedIfNeeded } from '../src/db/seed';
import { buildApp } from '../src/index';
import { LESSON_ROAD, ROAD_LESSON_ORDER } from '../src/data/road';
import { backfillActivity, roadAwardsCutoverAt, sweepChampions } from '../src/lib/gamification';
import { recordProgress } from '../src/lib/progress';
import { ensureLessonMastery } from '../src/lib/road';
import { removeSetting } from '../src/lib/store';
import {
  CERTIFICATES_BACKFILL_SENTINEL,
  backfillCertificates,
  ensureChapterCertificate,
  ensureFinalCertificate,
  getCertificate,
  listCertificates,
} from '../src/lib/certificates';

/**
 * P5 certificate tests: idempotent issuance, completion-only issuance, serials,
 * name snapshots, the migration backfill, the overlay marker and access scoping.
 */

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

async function login(username: string): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username, password: 'demo1234' },
  });
  assert.equal(res.statusCode, 200, res.body);
  return sessionCookie(res.headers['set-cookie']);
}

function createProfile(name: string): string {
  const id = `prof_p5_${randomUUID()}`;
  getDb()
    .insert(schema.profiles)
    .values({
      id,
      accountId: null,
      name,
      avatar: '🦊',
      tier: 'explorer',
      dailyAiLimit: 50,
      createdAt: Date.now(),
    })
    .run();
  return id;
}

function insertProgress(profileId: string, kind: 'lesson' | 'challenge', slug: string, at: number): void {
  getSqlite()
    .prepare(
      'INSERT INTO progress (id, profile_id, kind, slug, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING',
    )
    .run(`prg_${profileId}_${kind}_${slug}`, profileId, kind, slug, at);
}

function masterLesson(profileId: string, slug: string, at = Date.now()): void {
  recordProgress(profileId, 'lesson', slug, at);
  for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
    recordProgress(profileId, 'challenge', gate, at);
  }
  ensureLessonMastery(profileId, slug);
}

function certificatesFor(profileId: string) {
  return getDb()
    .select()
    .from(schema.certificates)
    .where(eq(schema.certificates.profileId, profileId))
    .all();
}

function chapterCertificates(profileId: string) {
  return certificatesFor(profileId).filter((row) => row.kind === 'chapter');
}

before(async () => {
  initDb();
  seedIfNeeded(getDb());
  backfillActivity();
  sweepChampions();
  // The backfill test controls the one-time sentinel explicitly.
  removeSetting(getDb(), CERTIFICATES_BACKFILL_SENTINEL);
  app = await buildApp();
  await app.ready();
  samCookie = await login('sam');
  parentCookie = await login('parent');
  alexCookie = await login('alex');
});

test('a chapter certificate is issued once, only when the chapter completes', () => {
  const profileId = createProfile('Chapter Kid');
  masterLesson(profileId, 'rules-around-you');
  masterLesson(profileId, 'turtle-first-steps');
  assert.equal(chapterCertificates(profileId).length, 0, 'two of three lessons is not a chapter');

  masterLesson(profileId, 'turtle-repeat');
  const first = chapterCertificates(profileId);
  assert.equal(first.length, 1);
  assert.equal(first[0].chapterSlug, 'wake-up-robot');
  assert.equal(first[0].statusId, 'tinkerer');
  assert.equal(first[0].seenAt, null, 'a live chapter fires the overlay once');

  // Re-reading and replaying the same chapter never duplicates the keepsake.
  masterLesson(profileId, 'turtle-repeat');
  ensureLessonMastery(profileId, 'rules-around-you');
  assert.equal(chapterCertificates(profileId).length, 1);
});

test('the final certificate is issued only after the whole road is complete', () => {
  const profileId = createProfile('Road Kid');
  const chapters = ROAD_LESSON_ORDER.slice(0, -1);
  for (const slug of chapters) masterLesson(profileId, slug);
  assert.equal(certificatesFor(profileId).filter((row) => row.kind === 'final').length, 0);
  assert.ok(chapterCertificates(profileId).length < 6);

  // The last lesson completes chapter six and the road together.
  const last = ROAD_LESSON_ORDER[ROAD_LESSON_ORDER.length - 1];
  masterLesson(profileId, last);
  const rows = certificatesFor(profileId);
  assert.equal(rows.filter((row) => row.kind === 'chapter').length, 6);
  const finals = rows.filter((row) => row.kind === 'final');
  assert.equal(finals.length, 1);
  assert.equal(finals[0].chapterSlug, null);
  assert.equal(finals[0].statusId, 'coding-wizard');
  assert.ok(finals[0].seenAt !== null, 'the final keepsake does not fire the chapter overlay');

  ensureFinalCertificate(profileId);
  assert.equal(certificatesFor(profileId).filter((row) => row.kind === 'final').length, 1);
});

test('serials are human-readable, unique and stable', () => {
  const created = [];
  for (let index = 0; index < 3; index += 1) {
    const profileId = createProfile(`Serial Kid ${index}`);
    masterLesson(profileId, 'rules-around-you');
    masterLesson(profileId, 'turtle-first-steps');
    masterLesson(profileId, 'turtle-repeat');
    created.push(chapterCertificates(profileId)[0]);
  }
  const serials = created.map((row) => row.serial);
  assert.equal(new Set(serials).size, serials.length, 'serials are unique');
  for (const serial of serials) assert.match(serial, /^KIDLAB-\d{4}-\d{4}$/);

  const numbers = serials.map((serial) => Number(serial.slice(serial.lastIndexOf('-') + 1)));
  assert.equal(numbers[1], numbers[0] + 1);
  assert.equal(numbers[2], numbers[1] + 1);

  // Re-reading an issued certificate returns the same serial, not a new one.
  const again = ensureChapterCertificate(created[0].profileId, 'wake-up-robot');
  assert.equal(again?.serial, created[0].serial);
});

test('the child name is a snapshot that survives a profile rename', () => {
  const profileId = createProfile('Before Rename');
  masterLesson(profileId, 'rules-around-you');
  masterLesson(profileId, 'turtle-first-steps');
  masterLesson(profileId, 'turtle-repeat');
  const issued = chapterCertificates(profileId)[0];
  assert.equal(issued.childName, 'Before Rename');

  getDb()
    .update(schema.profiles)
    .set({ name: 'After Rename' })
    .where(eq(schema.profiles.id, profileId))
    .run();

  assert.equal(getCertificate(issued.id)?.childName, 'Before Rename');
  assert.equal(listCertificates(profileId)[0].childName, 'Before Rename');
});

test('grandfathered chapters get certificates at the migration date, marked seen', () => {
  const cutover = roadAwardsCutoverAt();
  const old = cutover - 86_400_000;
  const profileId = createProfile('Grandfathered Kid');
  for (const slug of ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']) {
    insertProgress(profileId, 'lesson', slug, old);
    for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
      insertProgress(profileId, 'challenge', gate, old);
    }
  }

  backfillCertificates();
  const rows = certificatesFor(profileId);
  assert.equal(rows.length, 1, 'only the completed chapter is issued');
  assert.equal(rows[0].kind, 'chapter');
  assert.equal(rows[0].chapterSlug, 'wake-up-robot');
  assert.equal(rows[0].issuedAt, cutover, 'issued at the release/migration marker');
  assert.ok(rows[0].seenAt !== null, 'old work does not fire the overlay');

  // The sentinel makes it a one-time migration: a later pass adds nothing.
  const later = createProfile('Arrived Later');
  for (const slug of ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']) {
    insertProgress(later, 'lesson', slug, old);
    for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
      insertProgress(later, 'challenge', gate, old);
    }
  }
  backfillCertificates();
  assert.equal(certificatesFor(later).length, 0);
});

test('no certificate is issued for an incomplete chapter or the unfinished road', () => {
  const profileId = createProfile('Not Yet Kid');
  for (const slug of [
    'wake-up-robot',
    'lines-and-boxes',
    'think-in-rules',
    'make-it-move',
    'build-real-things',
    'teach-the-machine',
  ]) {
    assert.equal(ensureChapterCertificate(profileId, slug), null);
  }
  assert.equal(ensureFinalCertificate(profileId), null);
  assert.equal(certificatesFor(profileId).length, 0);

  // Every lesson understood but one chapter-1 gate still missing: no keepsake.
  const at = Date.now();
  for (const slug of ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']) {
    insertProgress(profileId, 'lesson', slug, at);
  }
  const gates = [
    'rule-cat-and-mouse',
    'rule-sun-or-lamp',
    'turtle-reach-star',
    'turtle-around-wall',
    // turtle-draw-square deliberately missing
  ];
  for (const gate of gates) insertProgress(profileId, 'challenge', gate, at);
  ensureLessonMastery(profileId, 'turtle-repeat');
  assert.equal(ensureChapterCertificate(profileId, 'wake-up-robot'), null);
  assert.equal(certificatesFor(profileId).length, 0);
});

test('the overlay marker is server-side and idempotent across sessions', async () => {
  // prof_sam is a real demo account: give it chapter 1 evidence and a certificate.
  const at = Date.now();
  for (const slug of ['rules-around-you', 'turtle-first-steps', 'turtle-repeat']) {
    insertProgress('prof_sam', 'lesson', slug, at);
    for (const gate of LESSON_ROAD[slug].requiredChallengeSlugs) {
      insertProgress('prof_sam', 'challenge', gate, at);
    }
  }
  const certificate = ensureChapterCertificate('prof_sam', 'wake-up-robot');
  assert.ok(certificate);

  const first = await app.inject({
    method: 'GET',
    url: '/api/certificates',
    cookies: { kidlab_session: samCookie },
  });
  assert.equal(first.statusCode, 200, first.body);
  const firstBody = JSON.parse(first.body);
  assert.equal(firstBody.pending?.id, certificate.id);

  const dismiss = await app.inject({
    method: 'POST',
    url: `/api/certificates/${certificate.id}/seen`,
    cookies: { kidlab_session: samCookie },
  });
  assert.equal(dismiss.statusCode, 200, dismiss.body);

  const secondCookie = await login('sam');
  const second = await app.inject({
    method: 'GET',
    url: '/api/certificates',
    cookies: { kidlab_session: secondCookie },
  });
  assert.equal(JSON.parse(second.body).pending, null);
  assert.ok(
    JSON.parse(second.body).certificates.some((row: { id: string }) => row.id === certificate.id),
  );

  // Dismissing again is a no-op, not an error.
  const again = await app.inject({
    method: 'POST',
    url: `/api/certificates/${certificate.id}/seen`,
    cookies: { kidlab_session: secondCookie },
  });
  assert.equal(again.statusCode, 200);
});

test('certificate access is scoped to the owner and the parent, not another kid', async () => {
  const samCertificate = listCertificates('prof_sam')[0];
  assert.ok(samCertificate);

  const own = await app.inject({
    method: 'GET',
    url: `/api/certificates/${samCertificate.id}`,
    cookies: { kidlab_session: samCookie },
  });
  assert.equal(own.statusCode, 200, own.body);
  assert.equal(JSON.parse(own.body).certificate.id, samCertificate.id);

  const parent = await app.inject({
    method: 'GET',
    url: `/api/certificates/${samCertificate.id}`,
    cookies: { kidlab_session: parentCookie },
  });
  assert.equal(parent.statusCode, 200, parent.body);

  const otherKid = await app.inject({
    method: 'GET',
    url: `/api/certificates/${samCertificate.id}`,
    cookies: { kidlab_session: alexCookie },
  });
  assert.equal(otherKid.statusCode, 403);

  const otherKidSeen = await app.inject({
    method: 'POST',
    url: `/api/certificates/${samCertificate.id}/seen`,
    cookies: { kidlab_session: alexCookie },
  });
  assert.equal(otherKidSeen.statusCode, 403);

  const parentList = await app.inject({
    method: 'GET',
    url: '/api/parent/certificates',
    cookies: { kidlab_session: parentCookie },
  });
  assert.equal(parentList.statusCode, 200, parentList.body);
  const parentBody = JSON.parse(parentList.body);
  assert.ok(parentBody.kids.length >= 2);
  assert.ok(parentBody.certificates.some((row: { id: string }) => row.id === samCertificate.id));

  const kidOnParentList = await app.inject({
    method: 'GET',
    url: '/api/parent/certificates',
    cookies: { kidlab_session: samCookie },
  });
  assert.equal(kidOnParentList.statusCode, 403);
});

test('deleting a profile removes its certificates', async () => {
  const profileId = createProfile('Leaving Kid');
  masterLesson(profileId, 'rules-around-you');
  masterLesson(profileId, 'turtle-first-steps');
  masterLesson(profileId, 'turtle-repeat');
  assert.equal(certificatesFor(profileId).length, 1);

  const res = await app.inject({
    method: 'DELETE',
    url: `/api/profiles/${profileId}`,
    cookies: { kidlab_session: parentCookie },
  });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(certificatesFor(profileId).length, 0);
});
