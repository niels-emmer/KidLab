import type { FastifyInstance } from 'fastify';
import { getDb } from '../db';
import { env, llmConfigured } from '../env';
import { badRequest, requireParent, zodMessage } from '../lib/http';
import { parentLoginSchema, parentSettingsSchema } from '../lib/validate';
import { defaultDailyLimit, setSetting, verifyParentPin } from '../lib/store';

export async function parentRoutes(app: FastifyInstance): Promise<void> {
  app.post('/parent/login', async (req, reply) => {
    const parsed = parentLoginSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const ok = verifyParentPin(parsed.data.pin, getDb());
    return { ok };
  });

  app.get('/parent/settings', async (req, reply) => {
    if (!requireParent(req, reply)) return;
    const db = getDb();
    return {
      pinEnabled: true,
      llmConfigured: llmConfigured(),
      llmModel: env.llmModel || null,
      dailyAiLimitDefault: defaultDailyLimit(db),
    };
  });

  app.put('/parent/settings', async (req, reply) => {
    if (!requireParent(req, reply)) return;
    const parsed = parentSettingsSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    if (parsed.data.dailyAiLimitDefault !== undefined) {
      setSetting(db, 'daily_ai_limit_default', { value: parsed.data.dailyAiLimitDefault });
    }
    return { ok: true };
  });
}
