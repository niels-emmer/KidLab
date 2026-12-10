import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { getDb, getSqlite, schema } from '../db';
import { badRequest, fail, zodMessage } from '../lib/http';
import { setupSchema } from '../lib/validate';
import { hashPin } from '../lib/pin';
import { defaultDailyLimit, isSetupComplete, markSetupComplete, setSetting } from '../lib/store';
import { toProfile } from './profiles';

/**
 * One-time first-run setup. Creates the parent PIN and the first child profiles
 * in a single transaction, then flips the `setup_complete` sentinel.
 *
 * Unauthenticated by necessity (a fresh install has no PIN yet), but it is only
 * actionable while setup is incomplete; afterwards every call returns 409.
 */
export async function setupRoutes(app: FastifyInstance): Promise<void> {
  app.post('/setup', async (req, reply) => {
    const parsed = setupSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));

    const db = getDb();
    if (isSetupComplete(db)) {
      return fail(reply, 409, 'already_setup', 'KidLab has already been set up');
    }

    const { parentPin, children } = parsed.data;
    const dailyAiLimit = defaultDailyLimit(db);
    const now = Date.now();
    const rows = children.map((child) => ({
      id: 'prof_' + randomUUID(),
      name: child.name,
      avatar: child.avatar,
      tier: child.tier,
      dailyAiLimit,
      createdAt: now,
    }));
    const pin = hashPin(parentPin);

    let alreadySetup = false;
    const sqlite = getSqlite();
    const tx = sqlite.transaction(() => {
      // Re-check inside the transaction so a double-submit or a race cannot
      // create two sets of profiles or overwrite an established PIN.
      if (isSetupComplete(db)) {
        alreadySetup = true;
        return;
      }
      // Setup only runs on a fresh database, so this is normally a no-op; it
      // keeps the "replace child profiles" promise and mirrors the cascade in
      // DELETE /api/profiles/:id.
      sqlite
        .prepare('DELETE FROM project_versions WHERE project_id IN (SELECT id FROM projects)')
        .run();
      sqlite.prepare('DELETE FROM projects').run();
      sqlite.prepare('DELETE FROM mentor_logs').run();
      sqlite.prepare('DELETE FROM ai_usage').run();
      sqlite.prepare('DELETE FROM profiles').run();

      db.insert(schema.profiles).values(rows).run();
      setSetting(db, 'parent_pin', pin);
      markSetupComplete(db);
    });
    tx();

    if (alreadySetup) {
      return fail(reply, 409, 'already_setup', 'KidLab has already been set up');
    }

    return reply.send({
      ok: true,
      profiles: rows.map((row) => toProfile(row as typeof schema.profiles.$inferSelect, 0)),
    });
  });
}
