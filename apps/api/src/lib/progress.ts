import { and, eq } from 'drizzle-orm';
import { getDb, schema } from '../db';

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

export function recordProgress(profileId: string, kind: ProgressKind, slug: string): void {
  getDb()
    .insert(schema.progress)
    .values({ id: `prg_${profileId}_${kind}_${slug}`, profileId, kind, slug, createdAt: Date.now() })
    .onConflictDoNothing()
    .run();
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
