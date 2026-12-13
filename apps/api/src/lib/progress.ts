import { and, eq } from 'drizzle-orm';
import { getDb, getSqlite, schema } from '../db';
import { awardProgress } from './gamification';

export type ProgressKind = 'challenge' | 'lesson';

export interface ProgressSummary {
  challenges: string[];
  lessons: string[];
}

export function listProgress(profileId: string): ProgressSummary {
  const rows = getDb().select().from(schema.progress).where(eq(schema.progress.profileId, profileId)).all();
  return {
    challenges: rows.filter((r) => r.kind === 'challenge').map((r) => r.slug),
    lessons: rows.filter((r) => r.kind === 'lesson').map((r) => r.slug),
  };
}

/**
 * Mark a lesson/challenge complete. A first-time insert also awards its
 * gamification event; re-marking an existing row is a no-op (points are never
 * paid twice because the event's (profile, kind, slug) is unique).
 */
export function recordProgress(
  profileId: string,
  kind: ProgressKind,
  slug: string,
  at = Date.now(),
): void {
  const result = getSqlite()
    .prepare(
      `INSERT INTO progress (id, profile_id, kind, slug, created_at)
       VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
    )
    .run(`prg_${profileId}_${kind}_${slug}`, profileId, kind, slug, at);
  // P4: a new lesson-gate press no longer pays the old 20-point lesson event; the
  // 60-point lesson_mastered award is materialised by `ensureLessonMastery` once
  // the gates also pass. Old `lesson` rows remain for backfill/history.
  if (result.changes > 0 && kind === 'challenge') awardProgress(profileId, kind, slug, at);
}

export function isCompleted(profileId: string, kind: ProgressKind, slug: string): boolean {
  const rows = getDb()
    .select()
    .from(schema.progress)
    .where(
      and(
        eq(schema.progress.profileId, profileId),
        eq(schema.progress.kind, kind),
        eq(schema.progress.slug, slug),
      ),
    )
    .all();
  return rows.length > 0;
}
