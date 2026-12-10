import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb, getSqlite, schema } from '../db';
import { badRequest, fail, notFound, toIso, zodMessage } from '../lib/http';
import { createProfileSchema, patchProfileSchema } from '../lib/validate';
import { dayKey, getUsageCount } from '../lib/store';
import { randomUUID } from 'node:crypto';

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

export async function profileRoutes(app: FastifyInstance): Promise<void> {
  app.get('/profiles', async () => {
    const db = getDb();
    const rows = db.select().from(schema.profiles).all();
    const day = dayKey();
    return rows
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((p) => toProfile(p, getUsageCount(p.id, day)));
  });

  app.post('/profiles', async (req, reply) => {
    const parsed = createProfileSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const data = parsed.data;
    const row = {
      id: 'prof_' + randomUUID(),
      name: data.name,
      avatar: data.avatar,
      tier: data.tier,
      dailyAiLimit: data.dailyAiLimit ?? 50,
      createdAt: Date.now(),
    };
    db.insert(schema.profiles).values(row).run();
    return toProfile(row as typeof schema.profiles.$inferSelect, 0);
  });

  app.patch('/profiles/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = patchProfileSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const existing = db.select().from(schema.profiles).where(eq(schema.profiles.id, id)).all();
    if (existing.length === 0) return notFound(reply, 'Profile not found');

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
    return toProfile(updated, getUsageCount(id));
  });

  app.delete('/profiles/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const db = getDb();
    const existing = db.select().from(schema.profiles).where(eq(schema.profiles.id, id)).all();
    if (existing.length === 0) return notFound(reply, 'Profile not found');

    const sqlite = getSqlite();
    const tx = sqlite.transaction(() => {
      sqlite.prepare('DELETE FROM project_versions WHERE project_id IN (SELECT id FROM projects WHERE profile_id = ?)').run(id);
      sqlite.prepare('DELETE FROM projects WHERE profile_id = ?').run(id);
      sqlite.prepare('DELETE FROM mentor_logs WHERE profile_id = ?').run(id);
      sqlite.prepare('DELETE FROM ai_usage WHERE profile_id = ?').run(id);
      sqlite.prepare('DELETE FROM profiles WHERE id = ?').run(id);
    });
    tx();
    return { ok: true };
  });

  app.get('/profiles/:id/projects', async (req, reply) => {
    const { id } = req.params as { id: string };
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
