import type { FastifyInstance } from 'fastify';
import { badRequest, fail, requireSession, zodMessage } from '../lib/http';
import { profileForAccountId } from '../lib/accounts';
import { listProgress, recordProgress } from '../lib/progress';
import { progressImportSchema, progressSchema } from '../lib/validate';

/** Progress is per learner profile; a parent account has no profile. */
export async function progressRoutes(app: FastifyInstance): Promise<void> {
  app.get('/progress', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = profileForAccountId(session.account.id);
    if (!profile) return { challenges: [], lessons: [] };
    return listProgress(profile.id);
  });

  app.post('/progress', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = profileForAccountId(session.account.id);
    if (!profile) return fail(reply, 403, 'profile_required', 'This account has no learner profile');
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    recordProgress(profile.id, parsed.data.kind, parsed.data.slug);
    return { ok: true };
  });

  /** One-time import of pre-auth localStorage progress, then the client clears it. */
  app.post('/progress/import', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = profileForAccountId(session.account.id);
    if (!profile) return fail(reply, 403, 'profile_required', 'This account has no learner profile');
    const parsed = progressImportSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    for (const slug of parsed.data.challenges) recordProgress(profile.id, 'challenge', slug);
    for (const slug of parsed.data.lessons) recordProgress(profile.id, 'lesson', slug);
    return { ok: true, imported: parsed.data.challenges.length + parsed.data.lessons.length };
  });
}
