import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { activeProfile, badRequest, fail, requireSession, zodMessage } from '../lib/http';
import { listProgress, recordProgress } from '../lib/progress';
import { ensureLessonMastery, isLessonUnlocked, unlockingLesson } from '../lib/road';
import { progressImportSchema, progressSchema } from '../lib/validate';

/** Progress is per learner profile; a parent account has no profile. */
export async function progressRoutes(app: FastifyInstance): Promise<void> {
  app.get('/progress', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = activeProfile(session, req);
    if (!profile) return { challenges: [], lessons: [] };
    return listProgress(profile.id);
  });

  app.post('/progress', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = activeProfile(session, req);
    if (!profile) return fail(reply, 403, 'profile_required', 'This account has no learner profile');
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));

    const { kind, slug } = parsed.data;

    // Road to Coding (P1): pressing the lesson gate on a lesson whose earlier
    // lesson is not mastered is a 409. The lock check lives here, not in
    // `recordProgress()`, so `POST /progress/import` can still replay historical
    // slugs in any order (proposal §12).
    if (kind === 'lesson') {
      const lesson = getDb()
        .select({ slug: schema.lessons.slug })
        .from(schema.lessons)
        .where(eq(schema.lessons.slug, slug))
        .all()[0];
      if (lesson && !isLessonUnlocked(profile.id, slug)) {
        const blocker = unlockingLesson(slug);
        return fail(
          reply,
          409,
          'lesson_locked',
          blocker
            ? `Finish "${blocker.title}" to unlock this lesson.`
            : 'Finish the earlier lessons to unlock this one.',
        );
      }
    }

    recordProgress(profile.id, kind, slug);

    // Both entry points (understand, and a passed challenge in
    // routes/challenges.ts) call the same idempotent predicate. It derives
    // mastery from `progress`; P4 will attach the award to this helper.
    const mastery = kind === 'lesson' ? ensureLessonMastery(profile.id, slug) : null;
    return { ok: true, mastered: mastery?.mastered ?? null };
  });

  /** One-time import of pre-auth localStorage progress, then the client clears it. */
  app.post('/progress/import', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = activeProfile(session, req);
    if (!profile) return fail(reply, 403, 'profile_required', 'This account has no learner profile');
    const parsed = progressImportSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    for (const slug of parsed.data.challenges) recordProgress(profile.id, 'challenge', slug);
    for (const slug of parsed.data.lessons) recordProgress(profile.id, 'lesson', slug);
    return { ok: true, imported: parsed.data.challenges.length + parsed.data.lessons.length };
  });
}
