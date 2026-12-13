import type { FastifyInstance } from 'fastify';
import { fail, requireSession, activeProfile } from '../lib/http';
import { buildRoad } from '../lib/road';

/**
 * `GET /api/road` — the only new read the Road page needs (KidLab 2.0 P1).
 * Everything is derived from this profile's `progress` rows, so a grandfathered
 * 1.6 profile gets an honest map without a single write or retro-pay.
 */
export async function roadRoutes(app: FastifyInstance): Promise<void> {
  app.get('/road', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = activeProfile(session, req);
    if (!profile) {
      return fail(reply, 403, 'profile_required', 'This account has no learner profile');
    }
    return buildRoad(profile.id);
  });
}
