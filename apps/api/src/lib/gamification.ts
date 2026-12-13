import { randomUUID } from 'node:crypto';
import { and, eq, gte, lt } from 'drizzle-orm';
import { getDb, getSqlite, schema, type DB } from '../db';
import { ROAD_AWARDS_CUTOVER_KEY } from '../db/migrations';
import { previewProfileIds } from './preview';
import { ROAD_CHAPTERS, type RoadStatus } from '../data/road';
import { deriveRoadStatus } from './roadStatus';
import { getSetting, setSetting } from './store';

/**
 * Server-authoritative gamification.
 *
 * Points are decided here, never accepted from a request body. Every award is
 * an append-only `activity_events` row; the weekly score and career total are
 * derived from those rows. The one exception is the weekly-champion bonus: it
 * lives in `weekly_champions` so detecting a winner never rewrites the closed
 * week's event history.
 *
 * Week boundaries are ISO weeks in UTC: Monday 00:00 UTC .. next Monday 00:00
 * UTC. Active-day streaks use the same UTC calendar day so a streak day and a
 * week always agree, even for a family far from UTC.
 */

export type ScoreWindow = 'week' | 'month' | 'all';
export type ActivityKind =
  | 'lesson'
  | 'challenge'
  | 'project'
  | 'version'
  | 'agent_test'
  | 'streak'
  | 'lesson_mastered'
  | 'chapter'
  | 'road';

export const ACTIVITY_KINDS: readonly ActivityKind[] = [
  'lesson',
  'challenge',
  'project',
  'version',
  'agent_test',
  'streak',
  'lesson_mastered',
  'chapter',
  'road',
];

/** Authoritative award table. Keep in sync with `docs/GAMIFICATION.md`. */
export const POINTS = {
  // Historical: the pre-2.0 lesson read. New understands do not pay; the
  // backfill still reconstructs old rows from 1.6 progress.
  lesson: 20,
  challenge: 30,
  project: 10,
  version: 5,
  agent_test: 15,
  streak: 5,
  lesson_mastered: 60,
  chapter: 100,
  road: 250,
} as const;

export const CHAMPION_BONUS = 50;
const WEEKLY_ACTIVE_CAP = 35;
const VERSION_DAILY_CAP = 2;
const DAY_MS = 86_400_000;
const BACKFILL_SENTINEL = 'activity_backfill_v1';

type ProfileRow = typeof schema.profiles.$inferSelect;
type EventRow = typeof schema.activityEvents.$inferSelect;

// --- Time helpers ----------------------------------------------------------

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** UTC calendar day key, e.g. 2026-12-10. */
export function utcDateKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function startOfUtcDayMs(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Monday 00:00 UTC of the ISO week containing `ms`. */
export function weekStartMs(ms: number): number {
  const day = startOfUtcDayMs(ms);
  const offset = (new Date(day).getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
  return day - offset * DAY_MS;
}

export function weekStartKey(ms: number): string {
  return utcDateKey(weekStartMs(ms));
}

export interface WindowBounds {
  startMs: number;
  endMs: number;
  startsAt: string;
  endsAt: string;
}

export function windowBounds(window: ScoreWindow, now = Date.now()): WindowBounds {
  if (window === 'week') {
    const start = weekStartMs(now);
    return { startMs: start, endMs: start + 7 * DAY_MS, startsAt: iso(start), endsAt: iso(start + 7 * DAY_MS) };
  }
  if (window === 'month') {
    const d = new Date(now);
    const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
    const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    return { startMs: start, endMs: end, startsAt: iso(start), endsAt: iso(end) };
  }
  // "All time": from the epoch to just past now, so an event stamped `now` counts.
  return { startMs: 0, endMs: now + 1, startsAt: iso(0), endsAt: iso(now) };
}

export function parseWindow(value: unknown): ScoreWindow {
  return value === 'month' || value === 'all' ? value : 'week';
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

// --- Raw writes ------------------------------------------------------------

interface NewEvent {
  profileId: string;
  kind: ActivityKind;
  slug: string;
  points: number;
  meta?: Record<string, unknown> | null;
  createdAt: number;
}

/** Insert one event; `false` when the unique (profile, kind, slug) already exists. */
function insertEvent(event: NewEvent): boolean {
  const result = getSqlite()
    .prepare(
      `INSERT INTO activity_events (id, profile_id, kind, slug, points, meta, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
    )
    .run(
      `evt_${randomUUID()}`,
      event.profileId,
      event.kind,
      event.slug,
      event.points,
      event.meta ? JSON.stringify(event.meta) : null,
      event.createdAt,
    );
  return result.changes > 0;
}

function resolveContentTitle(kind: 'lesson' | 'challenge', slug: string): string | null {
  const db = getDb();
  const rows =
    kind === 'lesson'
      ? db.select().from(schema.lessons).where(eq(schema.lessons.slug, slug)).all()
      : db.select().from(schema.challenges).where(eq(schema.challenges.slug, slug)).all();
  return rows[0]?.title ?? null;
}

/**
 * Award an event. Idempotent for every kind because the unique index (and the
 * slug encoding for repeatable kinds) makes each intended award unique.
 */
export function awardEvent(input: {
  profileId: string;
  kind: Exclude<ActivityKind, 'streak'>;
  slug: string;
  at?: number;
  meta?: Record<string, unknown>;
}): boolean {
  const at = input.at ?? Date.now();
  const inserted = insertEvent({
    profileId: input.profileId,
    kind: input.kind,
    slug: input.slug,
    points: POINTS[input.kind],
    meta: input.meta ?? null,
    createdAt: at,
  });
  if (inserted) activeDay(input.profileId, at);
  return inserted;
}

/** +5 once per UTC day the learner earned any event, capped at 35/week. */
function activeDay(profileId: string, at: number): void {
  const weekStart = weekStartMs(at);
  const weekEnd = weekStart + 7 * DAY_MS;
  const db = getDb();
  const usedThisWeek = db
    .select()
    .from(schema.activityEvents)
    .where(
      and(
        eq(schema.activityEvents.profileId, profileId),
        gte(schema.activityEvents.createdAt, weekStart),
        lt(schema.activityEvents.createdAt, weekEnd),
      ),
    )
    .all()
    .filter((e) => e.kind === 'streak')
    .reduce((sum, e) => sum + e.points, 0);
  if (usedThisWeek >= WEEKLY_ACTIVE_CAP) return;

  const day = utcDateKey(at);
  insertEvent({
    profileId,
    kind: 'streak',
    slug: day,
    points: POINTS.streak,
    meta: { date: day },
    createdAt: at,
  });
}

/** Lesson / challenge completion. Called from `recordProgress` and the backfill. */
export function awardProgress(
  profileId: string,
  kind: 'lesson' | 'challenge',
  slug: string,
  at = Date.now(),
): boolean {
  const title = resolveContentTitle(kind, slug);
  return awardEvent({ profileId, kind, slug, at, meta: title ? { title } : {} });
}

/**
 * Create a project: 10 points, **once per profile per UTC day** (P4). The first
 * project of the day pays; blank-project spam after it pays 0.
 */
export function awardProject(profileId: string, projectId: string, title: string, at = Date.now()): boolean {
  const dayStart = startOfUtcDayMs(at);
  const dayEnd = dayStart + DAY_MS;
  const today = getDb()
    .select()
    .from(schema.activityEvents)
    .where(
      and(
        eq(schema.activityEvents.profileId, profileId),
        gte(schema.activityEvents.createdAt, dayStart),
        lt(schema.activityEvents.createdAt, dayEnd),
      ),
    )
    .all()
    .filter((event) => event.kind === 'project').length;
  if (today >= 1) return false;
  return awardEvent({
    profileId,
    kind: 'project',
    slug: projectId,
    at,
    meta: { projectId, title, day: utcDateKey(at) },
  });
}

/**
 * A passed agentic test: 15 points, **once per profile per UTC day** (P4), keyed
 * by the day only so testing three projects in one day still pays once.
 */
export function awardAgentTest(
  profileId: string,
  projectId: string | null,
  title: string | null,
  at = Date.now(),
): boolean {
  const day = utcDateKey(at);
  return awardEvent({
    profileId,
    kind: 'agent_test',
    slug: day,
    at,
    meta: { projectId, title, day },
  });
}

/** A path lesson mastered: 60 points, once per lesson. */
export function awardLessonMastered(
  profileId: string,
  lesson: { slug: string; title: string },
  at = Date.now(),
): boolean {
  return awardEvent({
    profileId,
    kind: 'lesson_mastered',
    slug: lesson.slug,
    at,
    meta: { title: lesson.title, lessonSlug: lesson.slug },
  });
}

/** A completed chapter: 100 points, once per chapter. */
export function awardChapter(
  profileId: string,
  chapter: { slug: string; title: string },
  at = Date.now(),
): boolean {
  return awardEvent({
    profileId,
    kind: 'chapter',
    slug: chapter.slug,
    at,
    meta: { title: chapter.title, chapterSlug: chapter.slug },
  });
}

/** The whole road: 250 points, once. */
export function awardRoad(profileId: string, at = Date.now()): boolean {
  return awardEvent({
    profileId,
    kind: 'road',
    slug: 'v2',
    at,
    meta: { title: 'Road to Coding' },
  });
}

/**
 * The P4 no-retro-pay boundary. A path award is only written when the evidence
 * that completed it is at or after this marker; anything older is grandfathered
 * from 1.6. The marker is set once at boot (`db/migrations.ts`).
 */
export function roadAwardsCutoverAt(db: DB = getDb()): number {
  const record = getSetting<{ at?: unknown }>(db, ROAD_AWARDS_CUTOVER_KEY);
  const at = Number(record?.at);
  return Number.isFinite(at) ? at : 0;
}
/** A real file change, at most twice per profile per UTC day. */
export function awardVersion(
  profileId: string,
  projectId: string,
  title: string,
  at = Date.now(),
): boolean {
  const dayStart = startOfUtcDayMs(at);
  const dayEnd = dayStart + DAY_MS;
  const today = getDb()
    .select()
    .from(schema.activityEvents)
    .where(
      and(
        eq(schema.activityEvents.profileId, profileId),
        gte(schema.activityEvents.createdAt, dayStart),
        lt(schema.activityEvents.createdAt, dayEnd),
      ),
    )
    .all()
    .filter((e) => e.kind === 'version').length;
  if (today >= VERSION_DAILY_CAP) return false;
  return awardEvent({
    profileId,
    kind: 'version',
    slug: `${projectId}:${at}`,
    at,
    meta: { projectId, title, day: utcDateKey(at) },
  });
}

// --- Backfill --------------------------------------------------------------

/**
 * Turn pre-gamification history into events exactly once (sentinel-guarded, and
 * every award is individually idempotent). Existing `progress` rows keep their
 * original `created_at`, so a past week can still produce its champion.
 */
export function backfillActivity(): void {
  const db = getDb();
  if (getSetting(db, BACKFILL_SENTINEL)) return;

  for (const row of db.select().from(schema.progress).all()) {
    awardProgress(row.profileId, row.kind, row.slug, row.createdAt);
  }
  for (const project of db.select().from(schema.projects).all()) {
    awardProject(project.profileId, project.id, project.title, project.createdAt);
  }

  setSetting(db, BACKFILL_SENTINEL, { at: Date.now() });
}

// --- Weekly champions ------------------------------------------------------

function nameMap(): Map<string, string> {
  return new Map(getDb().select().from(schema.profiles).all().map((p) => [p.id, p.name]));
}

/**
 * Find and store the winner of every closed week that has events and no champion
 * yet. Runs at boot and lazily before a scoreboard read, so a week that closed
 * while the app was off is settled the next time someone looks.
 */
export function sweepChampions(now = Date.now()): void {
  const db = getDb();
  const currentWeek = weekStartKey(now);
  const hidden = previewProfileIds();
  const events = db
    .select()
    .from(schema.activityEvents)
    .all()
    .filter((event) => !hidden.has(event.profileId));
  if (events.length === 0) return;

  const weeks = new Set<string>();
  for (const e of events) {
    const week = weekStartKey(e.createdAt);
    if (week < currentWeek) weeks.add(week);
  }
  if (weeks.size === 0) return;

  const existing = new Set(db.select().from(schema.weeklyChampions).all().map((c) => c.weekStart));
  const names = nameMap();

  for (const week of weeks) {
    if (existing.has(week)) continue;
    const start = Date.parse(`${week}T00:00:00.000Z`);
    const end = start + 7 * DAY_MS;
    const totals = new Map<string, { points: number; lastAt: number }>();
    for (const e of events) {
      if (e.createdAt < start || e.createdAt >= end) continue;
      const stat = totals.get(e.profileId) ?? { points: 0, lastAt: 0 };
      stat.points += e.points;
      stat.lastAt = Math.max(stat.lastAt, e.createdAt);
      totals.set(e.profileId, stat);
    }
    if (totals.size === 0) continue;
    const winner = [...totals.entries()].sort(
      (a, b) =>
        b[1].points - a[1].points ||
        a[1].lastAt - b[1].lastAt ||
        (names.get(a[0]) ?? '').localeCompare(names.get(b[0]) ?? ''),
    )[0];
    if (!winner) continue;
    getSqlite()
      .prepare(
        `INSERT INTO weekly_champions (week_start, profile_id, points, awarded_at)
         VALUES (?, ?, ?, ?) ON CONFLICT(week_start) DO NOTHING`,
      )
      .run(week, winner[0], winner[1].points, now);
  }
}

// --- Badges ----------------------------------------------------------------

export interface BadgeView {
  id: string;
  label: string;
  description: string;
  earnedAt: string | null;
}

export interface NextBadgeView {
  id: string;
  label: string;
  progress: number;
  target: number;
}

const BADGE_DEFS = [
  { id: 'first-lesson', label: 'First Lesson', description: 'Finish your first lesson.' },
  { id: 'first-challenge', label: 'Puzzle Passer', description: 'Pass your first challenge.' },
  { id: 'first-project', label: 'Maker', description: 'Make your first project.' },
  { id: 'first-test', label: 'Test Pilot', description: 'Pass your first agent test.' },
  { id: 'streak-3', label: 'Three in a Row', description: 'Be active 3 days in a row.' },
  { id: 'streak-7', label: 'Week Streak', description: 'Be active 7 days in a row.' },
  { id: 'century', label: '100 Points', description: 'Collect 100 points in all.' },
  { id: 'champion', label: 'Weekly Champion', description: 'Win a week and wear the crown.' },
] as const;

const BADGE_TARGETS: Record<string, number> = {
  'first-lesson': 1,
  'first-challenge': 1,
  'first-project': 1,
  'first-test': 1,
  'streak-3': 3,
  'streak-7': 7,
  century: 100,
  champion: 1,
};

function firstAt(events: EventRow[], kind: ActivityKind): number | null {
  const hit = events.filter((e) => e.kind === kind).sort((a, b) => a.createdAt - b.createdAt)[0];
  return hit?.createdAt ?? null;
}

function isNextDay(a: string, b: string): boolean {
  return Date.parse(`${b}T00:00:00.000Z`) - Date.parse(`${a}T00:00:00.000Z`) === DAY_MS;
}

/** First day on which a run of `target` consecutive active days was reached. */
function streakTargetAt(events: EventRow[], target: number): number | null {
  const days = [...new Set(events.filter((e) => e.kind === 'streak').map((e) => e.slug))].sort();
  let run = 0;
  for (let i = 0; i < days.length; i += 1) {
    run = i > 0 && isNextDay(days[i - 1], days[i]) ? run + 1 : 1;
    if (run >= target) return Date.parse(`${days[i]}T00:00:00.000Z`);
  }
  return null;
}

function currentStreak(events: EventRow[], now: number): number {
  const days = new Set(events.filter((e) => e.kind === 'streak').map((e) => e.slug));
  let cursor = startOfUtcDayMs(now);
  if (!days.has(utcDateKey(cursor))) cursor -= DAY_MS;
  let run = 0;
  while (days.has(utcDateKey(cursor))) {
    run += 1;
    cursor -= DAY_MS;
  }
  return run;
}

interface BadgeResult {
  badges: BadgeView[];
  nextBadge: NextBadgeView | null;
  streakDays: number;
  careerPoints: number;
}

function computeBadges(profileId: string, now: number): BadgeResult {
  const db = getDb();
  const events = db.select().from(schema.activityEvents).where(eq(schema.activityEvents.profileId, profileId)).all();
  const wins = db.select().from(schema.weeklyChampions).where(eq(schema.weeklyChampions.profileId, profileId)).all();

  const eventPoints = events.reduce((sum, e) => sum + e.points, 0);
  const careerPoints = eventPoints + wins.length * CHAMPION_BONUS;

  const timeline = [
    ...events.map((e) => ({ at: e.createdAt, points: e.points })),
    ...wins.map((w) => ({ at: w.awardedAt, points: CHAMPION_BONUS })),
  ].sort((a, b) => a.at - b.at);
  let running = 0;
  let centuryAt: number | null = null;
  for (const step of timeline) {
    running += step.points;
    if (running >= 100) {
      centuryAt = step.at;
      break;
    }
  }

  const earned: Record<string, number | null> = {
    'first-lesson':
      [firstAt(events, 'lesson'), firstAt(events, 'lesson_mastered')]
        .filter((value): value is number => value !== null)
        .sort((a, b) => a - b)[0] ?? null,
    'first-challenge': firstAt(events, 'challenge'),
    'first-project': firstAt(events, 'project'),
    'first-test': firstAt(events, 'agent_test'),
    'streak-3': streakTargetAt(events, 3),
    'streak-7': streakTargetAt(events, 7),
    century: centuryAt,
    champion: wins.length > 0 ? Math.max(...wins.map((w) => w.awardedAt)) : null,
  };

  const streakDays = currentStreak(events, now);
  const count = (kind: ActivityKind) => events.filter((e) => e.kind === kind).length;
  const progressOf = (id: string): number => {
    if (id === 'first-lesson') return count('lesson') + count('lesson_mastered');
    if (id === 'first-challenge') return count('challenge');
    if (id === 'first-project') return count('project');
    if (id === 'first-test') return count('agent_test');
    if (id === 'streak-3' || id === 'streak-7') return streakDays;
    if (id === 'century') return careerPoints;
    if (id === 'champion') return wins.length;
    return 0;
  };

  const badges: BadgeView[] = BADGE_DEFS.map((def) => ({
    id: def.id,
    label: def.label,
    description: def.description,
    earnedAt: earned[def.id] != null ? iso(earned[def.id] as number) : null,
  }));

  const nextDef = BADGE_DEFS.find((def) => earned[def.id] == null);
  const nextBadge: NextBadgeView | null = nextDef
    ? {
        id: nextDef.id,
        label: nextDef.label,
        progress: Math.min(progressOf(nextDef.id), BADGE_TARGETS[nextDef.id] ?? 1),
        target: BADGE_TARGETS[nextDef.id] ?? 1,
      }
    : null;

  return { badges, nextBadge, streakDays, careerPoints };
}

export function listBadges(profileId: string, now = Date.now()): BadgeView[] {
  return computeBadges(profileId, now).badges;
}

// --- Leaderboard setting ---------------------------------------------------

export const LEADERBOARD_SETTING = 'leaderboard_enabled';

export function getLeaderboardEnabled(db: DB = getDb()): boolean {
  const record = getSetting<{ value?: unknown }>(db, LEADERBOARD_SETTING);
  return typeof record?.value === 'boolean' ? record.value : true;
}

export function setLeaderboardEnabled(db: DB, enabled: boolean): void {
  setSetting(db, LEADERBOARD_SETTING, { value: enabled });
}

// --- Read models -----------------------------------------------------------

export interface ScorePlayer {
  profileId: string;
  name: string;
  avatar: string;
  tier: ProfileRow['tier'];
  points: number;
  rank: number;
  streakDays: number;
  isMe: boolean;
  /** P4: derived from completed chapters, never from points. */
  status: RoadStatus;
}

export interface ScoreboardPayload {
  window: ScoreWindow;
  startsAt: string;
  endsAt: string;
  updatedAt: string;
  me: {
    profileId: string;
    name: string;
    avatar: string;
    tier: ProfileRow['tier'];
    points: number;
    rank: number;
    streakDays: number;
    badges: BadgeView[];
    nextBadge: NextBadgeView | null;
    status: RoadStatus;
  };
  players: ScorePlayer[];
  champion: { profileId: string; name: string; weekStart: string; points: number } | null;
  leaderboardEnabled: boolean;
}

function streakDaysByProfile(events: EventRow[], now: number): Map<string, number> {
  const byProfile = new Map<string, EventRow[]>();
  for (const e of events) {
    if (e.kind !== 'streak') continue;
    const list = byProfile.get(e.profileId) ?? [];
    list.push(e);
    byProfile.set(e.profileId, list);
  }
  const result = new Map<string, number>();
  for (const [profileId, rows] of byProfile) result.set(profileId, currentStreak(rows, now));
  return result;
}

export function buildScoreboard(me: ProfileRow, window: ScoreWindow, now = Date.now()): ScoreboardPayload {
  sweepChampions(now);
  const db = getDb();
  const bounds = windowBounds(window, now);
  const hidden = previewProfileIds();
  // Preview profiles are invisible to the family. The one exception is the
  // previewer's own row, so the "view as" board renders like a real kid's.
  const profiles = db
    .select()
    .from(schema.profiles)
    .all()
    .filter((profile) => !profile.isPreview || profile.id === me.id);
  const allEvents = db.select().from(schema.activityEvents).all();
  const windowEvents = allEvents.filter((e) => e.createdAt >= bounds.startMs && e.createdAt < bounds.endMs);
  const wins = db
    .select()
    .from(schema.weeklyChampions)
    .all()
    .filter((win) => !hidden.has(win.profileId));
  const winsByProfile = new Map<string, number>();
  for (const win of wins) winsByProfile.set(win.profileId, (winsByProfile.get(win.profileId) ?? 0) + 1);

  const totals = new Map<string, { points: number; lastAt: number | null }>();
  for (const profile of profiles) totals.set(profile.id, { points: 0, lastAt: null });
  for (const event of windowEvents) {
    const stat = totals.get(event.profileId);
    if (!stat) continue;
    stat.points += event.points;
    stat.lastAt = stat.lastAt === null ? event.createdAt : Math.max(stat.lastAt, event.createdAt);
  }
  if (window === 'all') {
    for (const [profileId, stat] of totals) {
      stat.points += (winsByProfile.get(profileId) ?? 0) * CHAMPION_BONUS;
    }
  }

  const ordered = profiles
    .map((profile) => ({ profile, ...(totals.get(profile.id) ?? { points: 0, lastAt: null }) }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        (a.lastAt ?? Number.POSITIVE_INFINITY) - (b.lastAt ?? Number.POSITIVE_INFINITY) ||
        a.profile.name.localeCompare(b.profile.name),
    );

  let rank = 0;
  let previousPoints: number | null = null;
  const ranked = ordered.map((row, index) => {
    if (previousPoints === null || row.points !== previousPoints) {
      rank = index + 1;
      previousPoints = row.points;
    }
    return { ...row, rank };
  });

  const streakMap = streakDaysByProfile(allEvents, now);
  const meRow = ranked.find((row) => row.profile.id === me.id);
  if (!meRow) throw new Error('profile missing from leaderboard');
  const badgeInfo = computeBadges(me.id, now);

  const playerRows: ScorePlayer[] = ranked.map((row) => ({
    profileId: row.profile.id,
    name: row.profile.name,
    avatar: row.profile.avatar,
    tier: row.profile.tier,
    points: row.points,
    rank: row.rank,
    streakDays: streakMap.get(row.profile.id) ?? 0,
    isMe: row.profile.id === me.id,
    status: deriveRoadStatus(row.profile.id).status,
  }));

  const leaderboardEnabled = getLeaderboardEnabled(db);
  const players = leaderboardEnabled ? playerRows : playerRows.filter((p) => p.isMe);

  const currentWeek = weekStartKey(now);
  const closed = wins
    .filter((win) => win.weekStart < currentWeek)
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0];
  const names = new Map(profiles.map((p) => [p.id, p.name]));
  const champion = closed
    ? {
        profileId: closed.profileId,
        name: names.get(closed.profileId) ?? 'A player',
        weekStart: closed.weekStart,
        points: closed.points,
      }
    : null;

  const latest = windowEvents.reduce((max, e) => Math.max(max, e.createdAt), 0);

  return {
    window,
    startsAt: bounds.startsAt,
    endsAt: bounds.endsAt,
    updatedAt: latest > 0 ? iso(latest) : bounds.endsAt,
    me: {
      profileId: me.id,
      name: me.name,
      avatar: me.avatar,
      tier: me.tier,
      points: meRow.points,
      rank: meRow.rank,
      streakDays: badgeInfo.streakDays,
      badges: badgeInfo.badges,
      nextBadge: badgeInfo.nextBadge,
      status: deriveRoadStatus(me.id).status,
    },
    players,
    champion,
    leaderboardEnabled,
  };
}

export interface TimelineEventView {
  kind: ActivityKind;
  slug: string;
  title: string;
  points: number;
  at: string;
}

export interface TimelineDayView {
  date: string;
  total: number;
  events: TimelineEventView[];
}

export interface TimelinePayload {
  days: TimelineDayView[];
  totals: {
    points: number;
    lessons: number;
    challenges: number;
    projects: number;
    activeDays: number;
  };
  byKind: Record<ActivityKind, number>;
}

const KIND_FALLBACK: Record<ActivityKind, string> = {
  lesson: 'Lesson',
  challenge: 'Challenge',
  project: 'Project',
  version: 'Saved version',
  agent_test: 'Agent test',
  streak: 'Active day',
  lesson_mastered: 'Lesson mastered',
  chapter: 'Chapter complete',
  road: 'Road complete',
};

function emptyByKind(): Record<ActivityKind, number> {
  return {
    lesson: 0,
    challenge: 0,
    project: 0,
    version: 0,
    agent_test: 0,
    streak: 0,
    lesson_mastered: 0,
    chapter: 0,
    road: 0,
  };
}

/** Titles for events backfilled before we stored a title in `meta`. */
function titleResolver(): (event: EventRow) => string {
  const db = getDb();
  const lessons = new Map(db.select().from(schema.lessons).all().map((l) => [l.slug, l.title]));
  const challenges = new Map(db.select().from(schema.challenges).all().map((c) => [c.slug, c.title]));
  const projects = new Map(db.select().from(schema.projects).all().map((p) => [p.id, p.title]));
  const chapters = new Map(ROAD_CHAPTERS.map((chapter) => [chapter.slug, chapter.title]));
  return (event) => {
    const meta = (event.meta ?? {}) as Record<string, unknown>;
    if (typeof meta.title === 'string' && meta.title.trim()) return meta.title;
    if (event.kind === 'lesson') return lessons.get(event.slug) ?? KIND_FALLBACK.lesson;
    if (event.kind === 'challenge') return challenges.get(event.slug) ?? KIND_FALLBACK.challenge;
    if (event.kind === 'project') return projects.get(event.slug) ?? KIND_FALLBACK.project;
    if (event.kind === 'lesson_mastered') return lessons.get(event.slug) ?? KIND_FALLBACK.lesson_mastered;
    if (event.kind === 'chapter') return chapters.get(event.slug) ?? KIND_FALLBACK.chapter;
    if (event.kind === 'road') return KIND_FALLBACK.road;
    if (typeof meta.projectId === 'string') {
      const projectTitle = projects.get(meta.projectId);
      if (projectTitle) {
        if (event.kind === 'version') return `${projectTitle}: saved version`;
        if (event.kind === 'agent_test') return `${projectTitle}: agent test`;
        return projectTitle;
      }
    }
    return KIND_FALLBACK[event.kind];
  };
}

export function buildTimeline(profile: ProfileRow, window: ScoreWindow, now = Date.now()): TimelinePayload {
  const bounds = windowBounds(window, now);
  const events = getDb()
    .select()
    .from(schema.activityEvents)
    .where(
      and(
        eq(schema.activityEvents.profileId, profile.id),
        gte(schema.activityEvents.createdAt, bounds.startMs),
        lt(schema.activityEvents.createdAt, bounds.endMs),
      ),
    )
    .all()
    .sort((a, b) => b.createdAt - a.createdAt);

  const resolveTitle = titleResolver();
  const byDay = new Map<string, TimelineDayView>();
  const byKind = emptyByKind();
  const activeDays = new Set<string>();
  let points = 0;
  let lessons = 0;
  let challenges = 0;
  let projects = 0;

  for (const event of events) {
    const date = utcDateKey(event.createdAt);
    const view: TimelineEventView = {
      kind: event.kind,
      slug: event.slug,
      title: resolveTitle(event),
      points: event.points,
      at: iso(event.createdAt),
    };
    const day = byDay.get(date) ?? { date, total: 0, events: [] };
    day.total += event.points;
    day.events.push(view);
    byDay.set(date, day);

    byKind[event.kind] += 1;
    points += event.points;
    if (event.kind === 'lesson' || event.kind === 'lesson_mastered') lessons += 1;
    if (event.kind === 'challenge') challenges += 1;
    if (event.kind === 'project') projects += 1;
    activeDays.add(date);
  }

  return {
    days: [...byDay.values()].sort((a, b) => b.date.localeCompare(a.date)),
    totals: { points, lessons, challenges, projects, activeDays: activeDays.size },
    byKind,
  };
}
