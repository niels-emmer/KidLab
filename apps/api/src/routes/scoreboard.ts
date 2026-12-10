import type { FastifyInstance } from 'fastify';
import { requireKidProfile, requireSession } from '../lib/http';
import {
  buildScoreboard,
  buildTimeline,
  listBadges,
  parseWindow,
} from '../lib/gamification';

/**
 * The trophy board is learner-only: a parent account has no profile and gets
 * `403 profile_required`. A kid only ever reads its own family's install, so
 * these routes expose names/avatars/scores and never account details.
 */
export async function scoreboardRoutes(app: FastifyInstance): Promise<void> {
  app.get('/scoreboard', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = requireKidProfile(session, reply, req);
    if (!profile) return;
    const window = parseWindow((req.query as { window?: unknown } | undefined)?.window);
    return buildScoreboard(profile, window);
  });

  app.get('/scoreboard/timeline', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = requireKidProfile(session, reply, req);
    if (!profile) return;
    const window = parseWindow((req.query as { window?: unknown } | undefined)?.window);
    return buildTimeline(profile, window);
  });

  app.get('/scoreboard/badges', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = requireKidProfile(session, reply, req);
    if (!profile) return;
    return listBadges(profile.id);
  });
}
