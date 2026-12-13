import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { fail, requireSession, activeProfile } from '../lib/http';
import { buildRoad } from '../lib/road';

/**
 * `GET /api/road` — the only new read the Road page needs (KidLab 2.0 P1).
 * Everything is derived from this profile's `progress` rows, so a grandfathered
 * 1.6 profile gets an honest map without a single write or retro-pay.
 *
 * P4 adds a server-side `showStatusSummary` marker: the one-time "you're already
 * a <status>" card is dismissed per profile, so a second device never sees it
 * again. A fresh profile (noob) never sees it.
 */
export async function roadRoutes(app: FastifyInstance): Promise<void> {
  app.get('/road', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = activeProfile(session, req);
    if (!profile) {
      return fail(reply, 403, 'profile_required', 'This account has no learner profile');
    }
    const road = buildRoad(profile.id);
    return {
      ...road,
      showStatusSummary: !profile.roadSummarySeen && road.status.id !== 'noob',
    };
  });

  /** Dismiss the grandfathered status card; idempotent per profile. */
  app.post('/road/summary-seen', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = activeProfile(session, req);
    if (!profile) {
      return fail(reply, 403, 'profile_required', 'This account has no learner profile');
    }
    getDb()
      .update(schema.profiles)
      .set({ roadSummarySeen: true })
      .where(eq(schema.profiles.id, profile.id))
      .run();
    return { ok: true };
  });
}
