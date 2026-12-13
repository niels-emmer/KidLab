import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { eq } from 'drizzle-orm';
import { paths } from '../src/env';
import { getDb, getSqlite, initDb, schema } from '../src/db';
import { seedIfNeeded } from '../src/db/seed';
import {
  buildScoreboard,
  sweepChampions,
  weekStartKey,
} from '../src/lib/gamification';
import { buildRoad, ensureLessonMastery } from '../src/lib/road';
import { ROAD_AWARDS_CUTOVER_KEY } from '../src/db/migrations';
import { getSetting } from '../src/lib/store';
import { LESSON_ROAD } from '../src/data/road';

/**
 * A 1.6-shaped database: the old `activity_events` CHECK, ten existing events
 * (225 points), old progress for chapter 1, and the backfill sentinel. Booting
 * P4 must rebuild the table, keep every row and total, accept the new kinds, and
 * never retro-pay the grandfathered profile.
 */
test('1.6 fixture migrates with identical totals and no retro-pay', () => {
  fs.mkdirSync(path.dirname(paths.sqlite), { recursive: true });
  const old = Date.now() - 30 * 86_400_000;
  const raw = new Database(paths.sqlite);
  raw.exec(`
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE activity_events (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('lesson','challenge','project','version','agent_test','streak')),
      slug TEXT NOT NULL,
      points INTEGER NOT NULL,
      meta TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX activity_events_unique_idx ON activity_events(profile_id, kind, slug);
    CREATE INDEX activity_events_profile_time_idx ON activity_events(profile_id, created_at);
    CREATE INDEX activity_events_time_idx ON activity_events(created_at);
    CREATE TABLE progress (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('challenge','lesson')),
      slug TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX progress_profile_kind_slug_idx ON progress(profile_id, kind, slug);
  `);

  const setting = raw.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
  setting.run('content_revision', JSON.stringify({ revision: 10 }));
  setting.run('activity_backfill_v1', JSON.stringify({ at: old }));

  const event = raw.prepare(
    'INSERT INTO activity_events (id, profile_id, kind, slug, points, meta, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  const lessons = ['rules-around-you', 'turtle-first-steps', 'turtle-repeat'];
  const gates = [
    'rule-cat-and-mouse',
    'rule-sun-or-lamp',
    'turtle-reach-star',
    'turtle-around-wall',
    'turtle-draw-square',
  ];
  for (const slug of lessons) event.run(`evt_old_lesson_${slug}`, 'prof_sam', 'lesson', slug, 20, null, old);
  for (const slug of gates) event.run(`evt_old_challenge_${slug}`, 'prof_sam', 'challenge', slug, 30, null, old);
  event.run('evt_old_project', 'prof_sam', 'project', 'proj_old', 10, null, old);
  event.run('evt_old_streak', 'prof_sam', 'streak', 'old-day', 5, null, old);

  const progress = raw.prepare(
    'INSERT INTO progress (id, profile_id, kind, slug, created_at) VALUES (?, ?, ?, ?, ?)',
  );
  for (const slug of lessons) progress.run(`prg_old_lesson_${slug}`, 'prof_sam', 'lesson', slug, old);
  for (const slug of gates) progress.run(`prg_old_challenge_${slug}`, 'prof_sam', 'challenge', slug, old);

  const baseline = raw
    .prepare(
      'SELECT id, profile_id AS profileId, kind, slug, points, meta, created_at AS createdAt FROM activity_events ORDER BY id',
    )
    .all();
  const baselineTotals = raw
    .prepare('SELECT COUNT(*) AS count, COALESCE(SUM(points), 0) AS points FROM activity_events')
    .get() as { count: number; points: number };
  raw.close();

  initDb();
  seedIfNeeded(getDb());

  // A 1.6 install would already have the closed-week champion; insert it before
  // the sweep so the sweep is a no-op and the career bonus is unchanged.
  const week = weekStartKey(old);
  getSqlite()
    .prepare('INSERT INTO weekly_champions (week_start, profile_id, points, awarded_at) VALUES (?, ?, ?, ?)')
    .run(week, 'prof_sam', 120, old);
  sweepChampions();

  const after = getDb()
    .select()
    .from(schema.activityEvents)
    .all()
    .sort((a, b) => a.id.localeCompare(b.id));
  const afterTotals = {
    count: after.length,
    points: after.reduce((sum, row) => sum + row.points, 0),
  };
  assert.equal(afterTotals.count, baselineTotals.count);
  assert.equal(afterTotals.points, baselineTotals.points);
  assert.deepEqual(
    after.map((row) => ({
      id: row.id,
      profileId: row.profileId,
      kind: row.kind,
      slug: row.slug,
      points: row.points,
      meta: row.meta,
      createdAt: row.createdAt,
    })),
    baseline,
    'every existing event row is preserved byte-for-byte',
  );

  // The rebuilt CHECK accepts a new P4 kind.
  assert.doesNotThrow(() => {
    getSqlite()
      .prepare(
        'INSERT INTO activity_events (id, profile_id, kind, slug, points, meta, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run('evt_probe_mastered', 'prof_probe', 'lesson_mastered', 'probe', 60, null, Date.now());
  });
  getSqlite().prepare("DELETE FROM activity_events WHERE id = 'evt_probe_mastered'").run();

  // Grandfathered chapter 1: deriving and evaluating it writes no path award.
  assert.equal(buildRoad('prof_sam').status.id, 'tinkerer');
  assert.equal(ensureLessonMastery('prof_sam', 'rules-around-you').mastered, true);
  const pathEvents = getDb()
    .select()
    .from(schema.activityEvents)
    .all()
    .filter((row) => ['lesson_mastered', 'chapter', 'road'].includes(row.kind));
  assert.equal(pathEvents.length, 0, 'a grandfathered profile receives zero new path events');

  // Career and closed-week totals are unchanged: 225 events + the 50 champion.
  const profile = getDb().select().from(schema.profiles).where(eq(schema.profiles.id, 'prof_sam')).all()[0];
  const board = buildScoreboard(profile, 'all');
  assert.equal(board.me.points, 225 + 50);
  const champion = getDb()
    .select()
    .from(schema.weeklyChampions)
    .where(eq(schema.weeklyChampions.weekStart, week))
    .all()[0];
  assert.equal(champion.points, 120);

  const cutover = getSetting<{ at?: number }>(getDb(), ROAD_AWARDS_CUTOVER_KEY);
  assert.ok(cutover && typeof cutover.at === 'number' && cutover.at > old);

  // The lesson/gate map still has the authored gates (sanity for the fixture).
  assert.ok(LESSON_ROAD['rules-around-you'].requiredChallengeSlugs.length > 0);
});
