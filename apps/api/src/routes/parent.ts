import type { FastifyInstance } from 'fastify';
import { getDb } from '../db';
import { env, llmConfigured } from '../env';
import { badRequest, fail, requireParent, zodMessage } from '../lib/http';
import { changePinSchema, parentLoginSchema, parentSettingsSchema } from '../lib/validate';
import { hashPin } from '../lib/pin';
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
      pinIsDefault: verifyParentPin('1234', db),
      llmConfigured: llmConfigured(),
      llmModel: env.llmModel || null,
      dailyAiLimitDefault: defaultDailyLimit(db),
    };
  });

  app.put('/parent/pin', async (req, reply) => {
    if (!requireParent(req, reply)) return;
    const parsed = changePinSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    if (!verifyParentPin(parsed.data.currentPin, db)) {
      return fail(reply, 401, 'bad_pin', 'The current PIN is wrong');
    }
    setSetting(db, 'parent_pin', hashPin(parsed.data.newPin));
    return { ok: true };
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
