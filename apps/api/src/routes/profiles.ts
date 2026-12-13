import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb, getSqlite, schema } from '../db';
import {
  badRequest,
  fail,
  notFound,
  requireParentSession,
  requireProfileAccess,
  requireSession,
  toIso,
  zodMessage,
} from '../lib/http';
import { createProfileSchema, patchProfileSchema } from '../lib/validate';
import { dayKey, getUsageCount } from '../lib/store';
import { findAccountById } from '../lib/accounts';
import { randomUUID } from 'node:crypto';
import { deriveRoadStatus } from '../lib/roadStatus';

function toProfile(p: typeof schema.profiles.$inferSelect, used: number) {
  return {
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    tier: p.tier,
    dailyAiLimit: p.dailyAiLimit,
    createdAt: toIso(p.createdAt),
    aiUsedToday: used,
  };
}

/** Admin view: a profile plus the login it is linked to (if any). */
function toAdminProfile(p: typeof schema.profiles.$inferSelect, used: number) {
  const account = p.accountId ? findAccountById(p.accountId) : null;
  return {
    ...toProfile(p, used),
    hasAccount: Boolean(account),
    accountId: account?.id ?? null,
    username: account?.username ?? null,
    email: account?.email ?? null,
    /** P4: status is derived from completed chapters, never from points. */
    status: deriveRoadStatus(p.id).status,
  };
}

export async function profileRoutes(app: FastifyInstance): Promise<void> {
  app.get('/profiles', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const db = getDb();
    const rows = db
      .select()
      .from(schema.profiles)
      .all()
      .filter((p) => !p.isPreview);
    const day = dayKey();
    return rows
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((p) => toAdminProfile(p, getUsageCount(p.id, day)));
  });

  app.post('/profiles', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const parsed = createProfileSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const data = parsed.data;
    const row = {
      id: 'prof_' + randomUUID(),
      accountId: null,
      name: data.name,
      avatar: data.avatar,
      tier: data.tier,
      dailyAiLimit: data.dailyAiLimit ?? 50,
      createdAt: Date.now(),
    };
    db.insert(schema.profiles).values(row).run();
    return toAdminProfile(row as typeof schema.profiles.$inferSelect, 0);
  });

  app.patch('/profiles/:id', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const parsed = patchProfileSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const existing = db.select().from(schema.profiles).where(eq(schema.profiles.id, id)).all();
    if (existing.length === 0) return notFound(reply, 'Profile not found');
    if (existing[0].isPreview) return notFound(reply, 'Profile not found');

    const patch = parsed.data;
    db.update(schema.profiles)
      .set({
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.avatar !== undefined ? { avatar: patch.avatar } : {}),
        ...(patch.tier !== undefined ? { tier: patch.tier } : {}),
        ...(patch.dailyAiLimit !== undefined ? { dailyAiLimit: patch.dailyAiLimit } : {}),
      })
      .where(eq(schema.profiles.id, id))
      .run();

    const updated = db.select().from(schema.profiles).where(eq(schema.profiles.id, id)).all()[0];
    return toAdminProfile(updated, getUsageCount(id));
  });

  app.delete('/profiles/:id', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const db = getDb();
    const existing = db.select().from(schema.profiles).where(eq(schema.profiles.id, id)).all();
    if (existing.length === 0) return notFound(reply, 'Profile not found');
    if (existing[0].isPreview) return notFound(reply, 'Profile not found');

    const accountId = existing[0].accountId;
    const sqlite = getSqlite();
    const tx = sqlite.transaction(() => {
      sqlite.prepare('DELETE FROM project_versions WHERE project_id IN (SELECT id FROM projects WHERE profile_id = ?)').run(id);
      sqlite.prepare('DELETE FROM projects WHERE profile_id = ?').run(id);
      sqlite.prepare('DELETE FROM mentor_logs WHERE profile_id = ?').run(id);
      sqlite.prepare('DELETE FROM ai_usage WHERE profile_id = ?').run(id);
      sqlite.prepare('DELETE FROM progress WHERE profile_id = ?').run(id);
      // Points are personal data too: delete the learner's events and any
      // weekly wins so a removed kid cannot linger as a champion.
      sqlite.prepare('DELETE FROM activity_events WHERE profile_id = ?').run(id);
      sqlite.prepare('DELETE FROM weekly_champions WHERE profile_id = ?').run(id);
      // Certificates are personal data too; remove them with the learner.
      sqlite.prepare('DELETE FROM certificates WHERE profile_id = ?').run(id);
      sqlite.prepare('DELETE FROM profiles WHERE id = ?').run(id);
      if (accountId) {
        sqlite.prepare('DELETE FROM sessions WHERE account_id = ?').run(accountId);
        sqlite.prepare('DELETE FROM password_resets WHERE account_id = ?').run(accountId);
        sqlite.prepare('DELETE FROM invites WHERE used_by = ?').run(accountId);
        sqlite.prepare('DELETE FROM accounts WHERE id = ?').run(accountId);
      }
    });
    tx();
    return { ok: true };
  });

  app.get('/profiles/:id/projects', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    if (!requireProfileAccess(session, reply, id)) return;
    const db = getDb();
    const existing = db.select().from(schema.profiles).where(eq(schema.profiles.id, id)).all();
    if (existing.length === 0) return notFound(reply, 'Profile not found');

    const rows = db.select().from(schema.projects).where(eq(schema.projects.profileId, id)).all();
    return rows
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((p) => ({ id: p.id, title: p.title, template: p.template, updatedAt: toIso(p.updatedAt) }));
  });
}

export { toProfile };
