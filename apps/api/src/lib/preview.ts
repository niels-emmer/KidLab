/**
 * Parent "view as" preview.
 *
 * The parent area can show exactly what a normal Explorer or Builder sees. That
 * needs a real learner profile for progress and project routes, but it must not
 * appear anywhere a family member looks: not in the profile list, not on the
 * scoreboard, not in the stats, and not as a weekly champion. These profiles are
 * created on demand, flagged `is_preview`, and linked to no account.
 */
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';

export type PreviewTier = 'explorer' | 'builder';

interface PreviewSpec {
  id: string;
  name: string;
  avatar: string;
}

const PREVIEW_PROFILES: Record<PreviewTier, PreviewSpec> = {
  explorer: { id: 'prof_preview_explorer', name: 'Explorer preview', avatar: '🧭' },
  builder: { id: 'prof_preview_builder', name: 'Builder preview', avatar: '🛠️' },
};

export function isPreviewTier(value: unknown): value is PreviewTier {
  return value === 'explorer' || value === 'builder';
}

let ensured = false;

/** Idempotently create both hidden profiles. Safe on every boot and every use. */
export function ensurePreviewProfiles(force = false): void {
  if (ensured && !force) return;
  const db = getDb();
  const now = Date.now();
  for (const tier of Object.keys(PREVIEW_PROFILES) as PreviewTier[]) {
    const spec = PREVIEW_PROFILES[tier];
    db.insert(schema.profiles)
      .values({
        id: spec.id,
        accountId: null,
        name: spec.name,
        avatar: spec.avatar,
        tier,
        dailyAiLimit: 50,
        isPreview: true,
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
  ensured = true;
}

function readPreview(tier: PreviewTier): typeof schema.profiles.$inferSelect | null {
  const rows = getDb()
    .select()
    .from(schema.profiles)
    .where(eq(schema.profiles.id, PREVIEW_PROFILES[tier].id))
    .all();
  return rows[0] ?? null;
}

export function previewProfile(tier: PreviewTier): typeof schema.profiles.$inferSelect {
  ensurePreviewProfiles();
  let profile = readPreview(tier);
  // A manual deletion mid-session is rare, but recreating it is harmless.
  if (!profile) {
    ensurePreviewProfiles(true);
    profile = readPreview(tier);
  }
  if (!profile) throw new Error('preview profile missing');
  return profile;
}

export function previewProfileIds(): Set<string> {
  return new Set(Object.values(PREVIEW_PROFILES).map((spec) => spec.id));
}
