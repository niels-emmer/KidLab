import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { getDb, schema } from '../db';
import {
  activeProfile,
  badRequest,
  fail,
  notFound,
  requireKidProfile,
  requireParentSession,
  requireSession,
  zodMessage,
} from '../lib/http';
import { resolveSession } from '../lib/session';
import { isLessonUnlocked, unlockingLesson } from '../lib/road';
import {
  askState,
  lessonTutorSuffix,
} from '../lib/lessonQuestions';
import { llmConfigured, rateLimitMentorMax } from '../lib/runtime';
import { callLlm } from '../lib/mentor';
import { dayKey, getUsageCount, incrementUsage } from '../lib/store';
import { lessonBodySchema, lessonUpdateSchema } from '../lib/validate';
import type { LessonConcept } from '../data/lesson-concepts';

function toLesson(l: typeof schema.lessons.$inferSelect) {
  return {
    id: l.id,
    slug: l.slug,
    title: l.title,
    summary: l.summary,
    tier: l.tier,
    order: l.ord,
    contentMd: l.contentMd,
    diagram: (l.diagram as Record<string, unknown> | null) ?? null,
    videoUrl: l.videoUrl ?? null,
    videoPath: l.videoPath ?? null,
    starter: l.starter,
    kind: l.kind ?? 'code',
    challengeSlugs: (l.challengeSlugs as string[] | null) ?? [],
    /** The lesson's one primary Make: a gallery template id, or the 'starter' sentinel. */
    makeTemplateId: l.makeTemplateId ?? null,
    alternativeTemplateIds: (l.alternativeTemplateIds as string[] | null) ?? [],
    /** Road to Coding (2.0): chapter grouping and gating exercises. */
    chapterSlug: l.chapterSlug ?? null,
    chapterPosition: l.chapterPosition ?? null,
    requiredChallengeSlugs: (l.requiredChallengeSlugs as string[] | null) ?? [],
    heroArt: l.heroArt ?? null,
    /** KidLab 2.1 "A closer look": concept paragraph + examples table. */
    concept: (l.concept as LessonConcept | null) ?? null,
  };
}

/**
 * Parent CRUD may attach missions, but only real ones: a dead slug would make
 * the lesson's "Go to Play" button 404. Returns the unknown slugs (empty = ok).
 */
function unknownChallengeSlugs(slugs: string[] | undefined): string[] {
  if (!slugs || slugs.length === 0) return [];
  const known = new Set(
    getDb()
      .select({ slug: schema.challenges.slug })
      .from(schema.challenges)
      .all()
      .map((c) => c.slug),
  );
  return slugs.filter((slug) => !known.has(slug));
}

export async function lessonRoutes(app: FastifyInstance): Promise<void> {
  app.get('/lessons', async (req) => {
    const db = getDb();
    const { tier } = req.query as { tier?: string };
    let rows = db.select().from(schema.lessons).all();
    if (tier === 'explorer' || tier === 'builder') {
      rows = rows.filter((l) => l.tier === tier || l.tier === 'both');
    }
    return rows.sort((a, b) => a.ord - b.ord).map(toLesson);
  });

  app.get('/lessons/:slug', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const db = getDb();
    const rows = db.select().from(schema.lessons).where(eq(schema.lessons.slug, slug)).all();
    if (rows.length === 0) return notFound(reply, 'Lesson not found');
    const payload = toLesson(rows[0]);
    // The lesson page needs its Q&A counter before the box opens. This is
    // per-profile, so only a resolved learner (or a previewing parent) gets it.
    const session = resolveSession(req);
    const profile = session ? activeProfile(session, req) : null;
    return profile ? { ...payload, ask: askState(profile.id, slug) } : payload;
  });

  /**
   * P3 — "Ask about this lesson".
   *
   * Order (all before any model call): lesson unlocked, question valid, offline,
   * per-lesson lifetime cap, per-profile daily ceiling, existing ai_usage cap.
   * The existing mentor rate limiter guards the route. Counters are derived from
   * persisted `mentor_logs` rows (`kind='lesson'`), never from the client.
   */
  app.post(
    '/lessons/:slug/ask',
    { config: { rateLimit: { max: () => rateLimitMentorMax(), timeWindow: '1 minute' } } },
    async (req, reply) => {
      const session = requireSession(req, reply);
      if (!session) return;
      const profile = requireKidProfile(session, reply, req);
      if (!profile) return;

      const { slug } = req.params as { slug: string };
      const db = getDb();
      const rows = db.select().from(schema.lessons).where(eq(schema.lessons.slug, slug)).all();
      if (rows.length === 0) return notFound(reply, 'Lesson not found');
      const lesson = rows[0];

      if (!isLessonUnlocked(profile.id, slug)) {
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

      const body = (req.body ?? {}) as { question?: unknown };
      const question = typeof body.question === 'string' ? body.question.trim() : '';
      if (!question) return fail(reply, 400, 'question_required', 'Type a question first.');
      if (question.length > 280) {
        return fail(reply, 400, 'question_too_long', 'Keep your question to 280 characters or fewer.');
      }

      // No model: return a clear offline code and consume nothing. The lesson
      // page shows its static FAQ instead of the ask box in this state.
      if (!llmConfigured()) {
        return reply.code(503).send({
          error: {
            code: 'offline',
            message: 'Lesson help needs an AI connection. Ask a grown-up or use the lesson FAQ.',
          },
        });
      }

      const state = askState(profile.id, slug);
      if (state.remaining <= 0) {
        return reply.code(429).send({
          error: {
            code: 'lesson_question_limit',
            message: 'That was your last question here. Ask a grown-up, or re-read the example above.',
          },
          ...state,
        });
      }
      if (state.dailyRemaining <= 0) {
        return reply.code(429).send({
          error: {
            code: 'lesson_question_daily',
            message: 'That is 12 lesson questions today. Try again tomorrow, or ask a grown-up.',
          },
          ...state,
        });
      }

      const aiLimit = profile.dailyAiLimit;
      let aiUsed = getUsageCount(profile.id, dayKey());
      if (aiUsed >= aiLimit) {
        return reply.code(429).send({
          error: { code: 'ai_limit', message: 'Daily AI limit reached for this profile.' },
          ...state,
          aiUsed,
          aiLimit,
        });
      }

      const diagram = lesson.diagram as { title?: string } | null;
      const replyText = await callLlm({
        mode: 'explain',
        code: { html: '', css: '', js: '' },
        message: question,
        lessonSlug: slug,
        systemSuffix: lessonTutorSuffix({
          title: lesson.title,
          slug: lesson.slug,
          summary: lesson.summary,
          diagram,
        }),
        // Send the current question only; no code, console, profile or history.
        userContent: question,
      });
      if (!replyText) {
        return reply.code(503).send({
          error: {
            code: 'offline',
            message: 'The lesson tutor is not available right now. Ask a grown-up or use the lesson FAQ.',
          },
          ...state,
        });
      }

      aiUsed = incrementUsage(profile.id, dayKey());
      const logId = 'log_' + randomUUID();
      db.insert(schema.mentorLogs)
        .values({
          id: logId,
          profileId: profile.id,
          // Keep the existing `mode` contract: lesson rows say 'lesson', mentor
          // rows keep explain|debug|hint|challenge. `kind` is the discriminator.
          mode: 'lesson',
          kind: 'lesson',
          provider: 'llm',
          code: { html: '', css: '', js: '' },
          question,
          lessonSlug: slug,
          reply: replyText,
          createdAt: Date.now(),
        })
        .run();

      const next = askState(profile.id, slug);
      return {
        reply: replyText,
        provider: 'llm',
        remaining: next.remaining,
        limit: next.limit,
        used: next.used,
        dailyRemaining: next.dailyRemaining,
        dailyLimit: next.dailyLimit,
        usage: {
          used: aiUsed,
          limit: aiLimit,
          remaining: Math.max(0, aiLimit - aiUsed),
        },
        logId,
      };
    },
  );

  app.post('/lessons', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const parsed = lessonBodySchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const data = parsed.data;

    const unknown = unknownChallengeSlugs(data.challengeSlugs);
    if (unknown.length > 0) {
      return badRequest(reply, `Unknown challenge slug(s): ${unknown.join(', ')}`);
    }

    const maxOrd = db
      .select()
      .from(schema.lessons)
      .all()
      .reduce((m, l) => Math.max(m, l.ord), 0);

    const row = {
      id: 'lsn_' + randomUUID(),
      slug: data.slug,
      title: data.title,
      summary: data.summary ?? '',
      tier: data.tier ?? 'both',
      ord: data.order ?? data.ord ?? maxOrd + 1,
      contentMd: data.contentMd ?? '',
      diagram: data.diagram ?? null,
      videoUrl: data.videoUrl ?? null,
      videoPath: data.videoPath ?? null,
      starter: data.starter ?? { title: 'Starter', files: { html: '', css: '', js: '' } },
      kind: data.kind ?? 'code',
      challengeSlugs: data.challengeSlugs ?? [],
      makeTemplateId: data.makeTemplateId ?? null,
      alternativeTemplateIds: data.alternativeTemplateIds ?? [],
      concept: data.concept ?? null,
      createdAt: Date.now(),
    };
    db.insert(schema.lessons).values(row).run();
    return toLesson(row as typeof schema.lessons.$inferSelect);
  });

  app.put('/lessons/:id', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const parsed = lessonUpdateSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const rows = db.select().from(schema.lessons).where(eq(schema.lessons.id, id)).all();
    if (rows.length === 0) return notFound(reply, 'Lesson not found');

    const d = parsed.data;
    const unknown = unknownChallengeSlugs(d.challengeSlugs);
    if (unknown.length > 0) {
      return badRequest(reply, `Unknown challenge slug(s): ${unknown.join(', ')}`);
    }
    const ord = d.order ?? d.ord;
    db.update(schema.lessons)
      .set({
        ...(d.slug !== undefined ? { slug: d.slug } : {}),
        ...(d.title !== undefined ? { title: d.title } : {}),
        ...(d.summary !== undefined ? { summary: d.summary } : {}),
        ...(d.tier !== undefined ? { tier: d.tier } : {}),
        ...(ord !== undefined ? { ord } : {}),
        ...(d.contentMd !== undefined ? { contentMd: d.contentMd } : {}),
        ...(d.diagram !== undefined ? { diagram: d.diagram } : {}),
        ...(d.videoUrl !== undefined ? { videoUrl: d.videoUrl } : {}),
        ...(d.videoPath !== undefined ? { videoPath: d.videoPath } : {}),
        ...(d.starter !== undefined ? { starter: d.starter } : {}),
        ...(d.challengeSlugs !== undefined ? { challengeSlugs: d.challengeSlugs } : {}),
        ...(d.makeTemplateId !== undefined ? { makeTemplateId: d.makeTemplateId } : {}),
        ...(d.alternativeTemplateIds !== undefined
          ? { alternativeTemplateIds: d.alternativeTemplateIds }
          : {}),
        ...(d.concept !== undefined ? { concept: d.concept } : {}),
      })
      .where(eq(schema.lessons.id, id))
      .run();

    const updated = db.select().from(schema.lessons).where(eq(schema.lessons.id, id)).all()[0];
    return toLesson(updated);
  });

  app.delete('/lessons/:id', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const db = getDb();
    const rows = db.select().from(schema.lessons).where(eq(schema.lessons.id, id)).all();
    if (rows.length === 0) return notFound(reply, 'Lesson not found');
    db.delete(schema.lessons).where(eq(schema.lessons.id, id)).run();
    return { ok: true };
  });
}
