import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { getDb, schema } from '../db';
import { llmConfigured, rateLimitMentorMax } from '../lib/runtime';
import { previewProfileIds } from '../lib/preview';
import { badRequest, notFound, requireParentSession, requireProfileAccess, requireSession, toIso, zodMessage } from '../lib/http';
import { mentorSchema } from '../lib/validate';
import { callLlm, offlineMentor, type MentorInput } from '../lib/mentor';
import { dayKey, getUsageCount, incrementUsage } from '../lib/store';

function logRow(l: typeof schema.mentorLogs.$inferSelect) {
  return {
    id: l.id,
    profileId: l.profileId,
    mode: l.mode,
    kind: l.kind,
    provider: l.provider,
    code: l.code,
    question: l.question,
    lessonSlug: l.lessonSlug ?? null,
    reply: l.reply,
    createdAt: toIso(l.createdAt),
  };
}

export async function mentorRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/mentor',
    { config: { rateLimit: { max: () => rateLimitMentorMax(), timeWindow: '1 minute' } } },
    async (req, reply) => {
      const session = requireSession(req, reply);
      if (!session) return;
      const parsed = mentorSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
      const db = getDb();
      const data = parsed.data;
      if (!requireProfileAccess(session, reply, data.profileId)) return;

      const profiles = db.select().from(schema.profiles).where(eq(schema.profiles.id, data.profileId)).all();
      if (profiles.length === 0) return notFound(reply, 'Profile not found');
      const profile = profiles[0];

      const limit = profile.dailyAiLimit;
      let used = getUsageCount(profile.id, dayKey());

      // Daily AI cap applies to real LLM calls. Offline hints always work.
      if (llmConfigured() && used >= limit) {
        return reply.code(429).send({
          error: { code: 'ai_limit', message: 'Daily AI limit reached for this profile.' },
        });
      }

      const input: MentorInput = {
        mode: data.mode,
        message: data.message,
        code: data.code,
        consoleOutput: data.consoleOutput,
        lessonSlug: data.lessonSlug,
      };

      let provider: 'llm' | 'offline' = 'offline';
      let replyText: string | null = null;

      if (llmConfigured()) {
        replyText = await callLlm(input);
        if (replyText) provider = 'llm';
      }

      if (!replyText) {
        provider = 'offline';
        replyText = offlineMentor(input);
      } else {
        used = incrementUsage(profile.id, dayKey());
      }

      const logId = 'log_' + randomUUID();
      db.insert(schema.mentorLogs)
        .values({
          id: logId,
          profileId: profile.id,
          mode: data.mode,
          kind: 'mentor',
          provider,
          code: data.code,
          question: data.message ?? null,
          reply: replyText,
          createdAt: Date.now(),
        })
        .run();

      return {
        reply: replyText,
        provider,
        usage: {
          used,
          limit,
          remaining: Math.max(0, limit - used),
        },
        logId,
      };
    },
  );

  app.get('/mentor/logs', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const { profileId } = req.query as { profileId?: string };
    const db = getDb();
    const hidden = previewProfileIds();
    let rows = db
      .select()
      .from(schema.mentorLogs)
      .all()
      .filter((row) => !hidden.has(row.profileId));
    if (profileId) rows = rows.filter((r) => r.profileId === profileId);
    return rows.sort((a, b) => b.createdAt - a.createdAt).map(logRow);
  });
}
