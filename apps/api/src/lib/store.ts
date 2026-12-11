import { eq } from 'drizzle-orm';
import { getDb, getSqlite, schema, type DB } from '../db';
import type { PinRecord } from './pin';
import { verifyPin } from './pin';

export function getSetting<T = unknown>(db: DB, key: string): T | null {
  const rows = db.select().from(schema.settings).where(eq(schema.settings.key, key)).all();
  if (rows.length === 0) return null;
  return rows[0].value as T;
}

export function setSetting(db: DB, key: string, value: unknown): void {
  db.insert(schema.settings)
    .values({ key, value: value as any })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: value as any } })
    .run();
}

export function removeSetting(db: DB, key: string): void {
  db.delete(schema.settings).where(eq(schema.settings.key, key)).run();
}

/** First-run sentinel: present once a parent has completed setup (or a demo seed ran). */
export const SETUP_COMPLETE_KEY = 'setup_complete';

export function isSetupComplete(db: DB = getDb()): boolean {
  return getSetting<unknown>(db, SETUP_COMPLETE_KEY) !== null;
}

export function markSetupComplete(db: DB = getDb()): void {
  setSetting(db, SETUP_COMPLETE_KEY, { at: Date.now() });
}

export function defaultDailyLimit(db: DB = getDb()): number {
  const rec = getSetting<{ value: number }>(db, 'daily_ai_limit_default');
  return typeof rec?.value === 'number' ? rec.value : 50;
}

export function getParentPinRecord(db: DB = getDb()): PinRecord | null {
  const rec = getSetting<PinRecord>(db, 'parent_pin');
  if (rec && typeof rec.salt === 'string' && typeof rec.hash === 'string') return rec;
  return null;
}

export function verifyParentPin(pin: string | undefined, db: DB = getDb()): boolean {
  const rec = getParentPinRecord(db);
  if (!rec) return false;
  return verifyPin(pin ?? '', rec);
}

/** Local-date day key, e.g. 2026-12-10. */
export function dayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getUsageCount(profileId: string, day: string = dayKey()): number {
  const row = getSqlite()
    .prepare('SELECT count FROM ai_usage WHERE profile_id = ? AND day = ?')
    .get(profileId, day) as { count: number } | undefined;
  return row?.count ?? 0;
}

export function incrementUsage(profileId: string, day: string = dayKey()): number {
  const id = `use_${profileId}_${day}`;
  getSqlite()
    .prepare(
      `INSERT INTO ai_usage (id, profile_id, day, count) VALUES (?, ?, ?, 1)
       ON CONFLICT(profile_id, day) DO UPDATE SET count = count + 1`,
    )
    .run(id, profileId, day);
  return getUsageCount(profileId, day);
}
