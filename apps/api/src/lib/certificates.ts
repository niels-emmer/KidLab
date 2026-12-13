import { randomUUID } from 'node:crypto';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { getDb, getSqlite, schema } from '../db';
import {
  LESSON_ROAD,
  ROAD_CHAPTERS,
  STATUS_LADDER,
  type RoadStatus,
} from '../data/road';
import { roadAwardsCutoverAt } from './gamification';
import { allChaptersCompleted, chapterCompleted, chapterLessonSlugs } from './roadStatus';
import { getSetting, setSetting } from './store';

/**
 * P5 certificates.
 *
 * A certificate row is an immutable snapshot: `child_name`, `status_*` and the
 * `payload` (chapter/lesson titles, status, counts) are captured at issue time.
 * A later rename or chapter edit never rewrites history.
 *
 * Issuance is idempotent on `(profile_id, kind, chapter_slug)`; serials are a
 * human-readable per-year counter (`KIDLAB-2026-0001`). SQLite serialises writes;
 * a unique-serial conflict is retried with the next number, so concurrent
 * requests cannot duplicate a serial.
 */

const BACKFILL_SENTINEL = 'certificates_backfill_v1';
export const CHAPTER_CERTIFICATE_KIND = 'chapter';
export const FINAL_CERTIFICATE_KIND = 'final';

export interface CertificateLesson {
  slug: string;
  title: string;
}

export interface ChapterCertificatePayload {
  kind: 'chapter';
  chapterSlug: string;
  chapterTitle: string;
  chapterOrder: number;
  themeLine: string;
  status: RoadStatus;
  lessons: CertificateLesson[];
  lessonCount: number;
  /** Snapshot of the chapter that comes next, for the one-time overlay hint. */
  nextChapterTitle: string | null;
}

export interface FinalCertificatePayload {
  kind: 'final';
  status: RoadStatus;
  roadTitle: string;
  chapters: Array<{
    slug: string;
    title: string;
    order: number;
    themeLine: string;
    lessons: CertificateLesson[];
  }>;
  lessonCount: number;
  exerciseCount: number;
}

export type CertificatePayload = ChapterCertificatePayload | FinalCertificatePayload;

export interface CertificateView {
  id: string;
  profileId: string;
  kind: 'chapter' | 'final';
  chapterSlug: string | null;
  serial: string;
  childName: string;
  statusId: string;
  statusName: string;
  issuedAt: string;
  seenAt: string | null;
  payload: CertificatePayload;
}

type CertificateRow = typeof schema.certificates.$inferSelect;

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

export function toCertificateView(row: CertificateRow): CertificateView {
  return {
    id: row.id,
    profileId: row.profileId,
    kind: row.kind,
    chapterSlug: row.chapterSlug,
    serial: row.serial,
    childName: row.childName,
    statusId: row.statusId,
    statusName: row.statusName,
    issuedAt: iso(row.issuedAt),
    seenAt: row.seenAt === null ? null : iso(row.seenAt),
    payload: row.payload as unknown as CertificatePayload,
  };
}

function lessonTitles(): Map<string, string> {
  return new Map(getDb().select().from(schema.lessons).all().map((lesson) => [lesson.slug, lesson.title]));
}

function chapterLessons(chapterSlug: string, titles: Map<string, string>): CertificateLesson[] {
  // Same chapter-membership rule as the road and status: authored order,
  // filtered to lessons that still exist. A deleted lesson is not awarded, so
  // it must not appear on the keepsake either.
  return chapterLessonSlugs(chapterSlug).map((slug) => ({
    slug,
    title: titles.get(slug) ?? slug,
  }));
}

function chapterPayload(chapterSlug: string): ChapterCertificatePayload | null {
  const chapter = ROAD_CHAPTERS.find((candidate) => candidate.slug === chapterSlug);
  if (!chapter) return null;
  const titles = lessonTitles();
  const lessons = chapterLessons(chapter.slug, titles);
  if (lessons.length === 0) return null;
  const status = STATUS_LADDER.find((candidate) => candidate.id === chapter.statusId) ?? STATUS_LADDER[0];
  const next = [...ROAD_CHAPTERS]
    .sort((a, b) => a.ord - b.ord)
    .find((candidate) => candidate.ord > chapter.ord);
  return {
    kind: 'chapter',
    chapterSlug: chapter.slug,
    chapterTitle: chapter.title,
    chapterOrder: chapter.ord,
    themeLine: chapter.themeLine,
    status,
    lessons,
    lessonCount: lessons.length,
    nextChapterTitle: next?.title ?? null,
  };
}

function finalPayload(): FinalCertificatePayload {
  const titles = lessonTitles();
  const chapters = [...ROAD_CHAPTERS]
    .sort((a, b) => a.ord - b.ord)
    .map((chapter) => ({
      slug: chapter.slug,
      title: chapter.title,
      order: chapter.ord,
      themeLine: chapter.themeLine,
      lessons: chapterLessons(chapter.slug, titles),
    }));
  const lessonCount = chapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0);
  const exerciseCount = chapters.reduce(
    (sum, chapter) =>
      sum +
      chapter.lessons.reduce(
        (inner, lesson) => inner + (LESSON_ROAD[lesson.slug]?.requiredChallengeSlugs.length ?? 0),
        0,
      ),
    0,
  );
  const status = STATUS_LADDER.find((candidate) => candidate.id === 'coding-wizard') ?? STATUS_LADDER[0];
  return {
    kind: 'final',
    status,
    roadTitle: 'Road to Coding',
    chapters,
    lessonCount,
    exerciseCount,
  };
}

function profileName(profileId: string): { name: string; preview: boolean } | null {
  const row = getDb().select().from(schema.profiles).where(eq(schema.profiles.id, profileId)).all()[0];
  return row ? { name: row.name, preview: row.isPreview } : null;
}

function findCertificate(
  profileId: string,
  kind: 'chapter' | 'final',
  chapterSlug: string | null,
): CertificateRow | null {
  const rows = getDb()
    .select()
    .from(schema.certificates)
    .where(
      and(
        eq(schema.certificates.profileId, profileId),
        eq(schema.certificates.kind, kind),
        chapterSlug === null
          ? isNull(schema.certificates.chapterSlug)
          : eq(schema.certificates.chapterSlug, chapterSlug),
      ),
    )
    .all();
  return rows[0] ?? null;
}

function nextSerial(issuedAt: number): string {
  const year = new Date(issuedAt).getUTCFullYear();
  const prefix = `KIDLAB-${year}-`;
  const row = getSqlite()
    .prepare('SELECT serial FROM certificates WHERE serial LIKE ? ORDER BY serial DESC LIMIT 1')
    .get(`${prefix}%`) as { serial?: string } | undefined;
  const last = row?.serial ? Number(row.serial.slice(prefix.length)) : 0;
  return `${prefix}${String((Number.isFinite(last) ? last : 0) + 1).padStart(4, '0')}`;
}

function isUnique(err: unknown, field: string): boolean {
  return (
    err instanceof Error &&
    (err as Error & { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE' &&
    err.message.includes(field)
  );
}

interface InsertInput {
  profileId: string;
  kind: 'chapter' | 'final';
  chapterSlug: string | null;
  childName: string;
  statusId: string;
  statusName: string;
  payload: CertificatePayload;
  issuedAt: number;
  seenAt: number | null;
}

/** Insert one certificate; idempotent on the profile+kind+chapter key. */
function insertCertificate(input: InsertInput): CertificateRow {
  const sqlite = getSqlite();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const existing = findCertificate(input.profileId, input.kind, input.chapterSlug);
    if (existing) return existing;

    const id = `cert_${randomUUID()}`;
    const serial = nextSerial(input.issuedAt);
    try {
      sqlite
        .prepare(
          `INSERT INTO certificates
             (id, profile_id, kind, chapter_slug, serial, child_name, status_id, status_name, payload, issued_at, seen_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          input.profileId,
          input.kind,
          input.chapterSlug,
          serial,
          input.childName,
          input.statusId,
          input.statusName,
          JSON.stringify(input.payload),
          input.issuedAt,
          input.seenAt,
        );
      return findCertificate(input.profileId, input.kind, input.chapterSlug) as CertificateRow;
    } catch (error) {
      if (isUnique(error, 'certificates.profile_id')) {
        const again = findCertificate(input.profileId, input.kind, input.chapterSlug);
        if (again) return again;
      }
      if (isUnique(error, 'certificates.serial')) continue; // next counter
      throw error;
    }
  }
  throw new Error('Could not allocate a certificate serial');
}

/**
 * Create one chapter certificate if (and only if) every lesson and gate in the
 * chapter is complete. Idempotent; a grandfathered issue is marked seen so the
 * celebratory overlay does not fire for old 1.6 work.
 */
export function ensureChapterCertificate(
  profileId: string,
  chapterSlug: string,
  issuedAt = Date.now(),
  options: { grandfathered?: boolean } = {},
): CertificateRow | null {
  const profile = profileName(profileId);
  if (!profile || profile.preview) return null;
  if (!chapterCompleted(profileId, chapterSlug)) return null;
  const existing = findCertificate(profileId, 'chapter', chapterSlug);
  if (existing) return existing;
  const payload = chapterPayload(chapterSlug);
  if (!payload) return null;
  return insertCertificate({
    profileId,
    kind: 'chapter',
    chapterSlug,
    childName: profile.name,
    statusId: payload.status.id,
    statusName: payload.status.name,
    payload,
    issuedAt,
    seenAt: options.grandfathered ? issuedAt : null,
  });
}

/** The final certificate, only once every chapter is complete; one per profile. */
export function ensureFinalCertificate(
  profileId: string,
  issuedAt = Date.now(),
): CertificateRow | null {
  const profile = profileName(profileId);
  if (!profile || profile.preview) return null;
  if (!allChaptersCompleted(profileId)) return null;
  const existing = findCertificate(profileId, 'final', null);
  if (existing) return existing;
  const payload = finalPayload();
  return insertCertificate({
    profileId,
    kind: 'final',
    chapterSlug: null,
    childName: profile.name,
    statusId: payload.status.id,
    statusName: payload.status.name,
    payload,
    issuedAt,
    // The final certificate is a keepsake, not a chapter overlay.
    seenAt: issuedAt,
  });
}

/** The final keepsake first, then newest chapter certificates. */
function byFinalThenNewest(
  a: typeof schema.certificates.$inferSelect,
  b: typeof schema.certificates.$inferSelect,
): number {
  if (a.kind !== b.kind) return a.kind === 'final' ? -1 : 1;
  return b.issuedAt - a.issuedAt;
}

export function listCertificates(profileId: string): CertificateView[] {
  return getDb()
    .select()
    .from(schema.certificates)
    .where(eq(schema.certificates.profileId, profileId))
    .all()
    .sort(byFinalThenNewest)
    .map(toCertificateView);
}

export function parentCertificates(profileId?: string): CertificateView[] {
  const rows = getDb().select().from(schema.certificates).all();
  return rows
    .filter((row) => !profileId || row.profileId === profileId)
    .sort(byFinalThenNewest)
    .map(toCertificateView);
}

export function getCertificate(id: string): CertificateView | null {
  const row = getDb().select().from(schema.certificates).where(eq(schema.certificates.id, id)).all()[0];
  return row ? toCertificateView(row) : null;
}

export function getCertificateRow(id: string): CertificateRow | null {
  return getDb().select().from(schema.certificates).where(eq(schema.certificates.id, id)).all()[0] ?? null;
}

/** The oldest unseen chapter certificate, for the one-time overlay. */
export function firstUnseenChapterCertificate(profileId: string): CertificateView | null {
  const row = getDb()
    .select()
    .from(schema.certificates)
    .where(
      and(
        eq(schema.certificates.profileId, profileId),
        eq(schema.certificates.kind, 'chapter'),
        isNull(schema.certificates.seenAt),
      ),
    )
    .all()
    .sort((a, b) => a.issuedAt - b.issuedAt)[0];
  return row ? toCertificateView(row) : null;
}

/** Mark the overlay seen; idempotent and owner-scoped. */
export function markCertificateSeen(id: string, profileId: string, at = Date.now()): boolean {
  const result = getSqlite()
    .prepare('UPDATE certificates SET seen_at = COALESCE(seen_at, ?) WHERE id = ? AND profile_id = ?')
    .run(at, id, profileId);
  return result.changes > 0;
}

/**
 * One-time grandfathered issuance at the 2.0 migration. Chapters completed after
 * the P4 cutover (there is a `chapter` event at/after it) are treated as live:
 * their certificate is unseen so the child gets the overlay; older evidence is
 * issued at the migration date and marked seen. Never issues for incomplete work.
 */
export function backfillCertificates(): void {
  const db = getDb();
  if (getSetting(db, BACKFILL_SENTINEL)) return;
  const cutover = roadAwardsCutoverAt();
  const migrationAt = cutover > 0 ? cutover : Date.now();
  const events = db.select().from(schema.activityEvents).all();
  const profiles = db.select().from(schema.profiles).all().filter((profile) => !profile.isPreview);

  for (const profile of profiles) {
    for (const chapter of [...ROAD_CHAPTERS].sort((a, b) => a.ord - b.ord)) {
      if (!chapterCompleted(profile.id, chapter.slug)) continue;
      const chapterEvent = events.find(
        (event) => event.profileId === profile.id && event.kind === 'chapter' && event.slug === chapter.slug,
      );
      const live = Boolean(chapterEvent && chapterEvent.createdAt >= migrationAt);
      ensureChapterCertificate(
        profile.id,
        chapter.slug,
        live && chapterEvent ? chapterEvent.createdAt : migrationAt,
        { grandfathered: !live },
      );
    }
    if (allChaptersCompleted(profile.id)) {
      const roadEvent = events.find(
        (event) => event.profileId === profile.id && event.kind === 'road',
      );
      const live = Boolean(roadEvent && roadEvent.createdAt >= migrationAt);
      ensureFinalCertificate(
        profile.id,
        live && roadEvent ? roadEvent.createdAt : migrationAt,
      );
    }
  }

  setSetting(db, BACKFILL_SENTINEL, { at: Date.now() });
}

export { BACKFILL_SENTINEL as CERTIFICATES_BACKFILL_SENTINEL };
