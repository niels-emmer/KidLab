import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { getDb, schema } from '../db';
import { badRequest, notFound, toIso, zodMessage } from '../lib/http';
import {
  createProjectSchema,
  projectVersionSchema,
  updateProjectSchema,
} from '../lib/validate';

function toProject(p: typeof schema.projects.$inferSelect) {
  return {
    id: p.id,
    profileId: p.profileId,
    title: p.title,
    template: p.template,
    files: p.files,
    createdAt: toIso(p.createdAt),
    updatedAt: toIso(p.updatedAt),
  };
}

const VERSION_THROTTLE_MS = 60_000;

export async function projectRoutes(app: FastifyInstance): Promise<void> {
  app.get('/projects/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const db = getDb();
    const rows = db.select().from(schema.projects).where(eq(schema.projects.id, id)).all();
    if (rows.length === 0) return notFound(reply, 'Project not found');
    return toProject(rows[0]);
  });

  app.post('/projects', async (req, reply) => {
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const data = parsed.data;

    const profile = db.select().from(schema.profiles).where(eq(schema.profiles.id, data.profileId)).all();
    if (profile.length === 0) return notFound(reply, 'Profile not found');

    const now = Date.now();
    const row = {
      id: 'prj_' + randomUUID(),
      profileId: data.profileId,
      title: data.title,
      template: data.template,
      files: data.files,
      createdAt: now,
      updatedAt: now,
    };
    db.insert(schema.projects).values(row).run();
    return toProject(row as typeof schema.projects.$inferSelect);
  });

  app.put('/projects/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = updateProjectSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const rows = db.select().from(schema.projects).where(eq(schema.projects.id, id)).all();
    if (rows.length === 0) return notFound(reply, 'Project not found');
    const existing = rows[0];

    const now = Date.now();
    const nextFiles = parsed.data.files ?? existing.files;
    const filesChanged =
      parsed.data.files !== undefined &&
      JSON.stringify(parsed.data.files) !== JSON.stringify(existing.files);

    db.update(schema.projects)
      .set({
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.files !== undefined ? { files: parsed.data.files } : {}),
        updatedAt: now,
      })
      .where(eq(schema.projects.id, id))
      .run();

    // Throttled auto-snapshot of the just-saved state.
    if (filesChanged) {
      const last = db
        .select()
        .from(schema.projectVersions)
        .where(eq(schema.projectVersions.projectId, id))
        .all()
        .sort((a, b) => b.createdAt - a.createdAt)[0];
      if (!last || now - last.createdAt >= VERSION_THROTTLE_MS) {
        db.insert(schema.projectVersions)
          .values({
            id: 'ver_' + randomUUID(),
            projectId: id,
            label: 'Auto save',
            files: nextFiles,
            createdAt: now,
          })
          .run();
      }
    }

    const updated = db.select().from(schema.projects).where(eq(schema.projects.id, id)).all()[0];
    return toProject(updated);
  });

  app.delete('/projects/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const db = getDb();
    const rows = db.select().from(schema.projects).where(eq(schema.projects.id, id)).all();
    if (rows.length === 0) return notFound(reply, 'Project not found');
    db.delete(schema.projectVersions).where(eq(schema.projectVersions.projectId, id)).run();
    db.delete(schema.projects).where(eq(schema.projects.id, id)).run();
    return { ok: true };
  });

  app.get('/projects/:id/versions', async (req, reply) => {
    const { id } = req.params as { id: string };
    const db = getDb();
    const rows = db.select().from(schema.projects).where(eq(schema.projects.id, id)).all();
    if (rows.length === 0) return notFound(reply, 'Project not found');
    return db
      .select()
      .from(schema.projectVersions)
      .where(eq(schema.projectVersions.projectId, id))
      .all()
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((v) => ({ id: v.id, label: v.label, createdAt: toIso(v.createdAt) }));
  });

  app.post('/projects/:id/versions', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = projectVersionSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const rows = db.select().from(schema.projects).where(eq(schema.projects.id, id)).all();
    if (rows.length === 0) return notFound(reply, 'Project not found');
    const project = rows[0];

    const count = db
      .select()
      .from(schema.projectVersions)
      .where(eq(schema.projectVersions.projectId, id))
      .all().length;

    const version = {
      id: 'ver_' + randomUUID(),
      projectId: id,
      label: parsed.data.label ?? `Snapshot ${count + 1}`,
      files: project.files,
      createdAt: Date.now(),
    };
    db.insert(schema.projectVersions).values(version).run();
    return { id: version.id, label: version.label, createdAt: toIso(version.createdAt) };
  });

  app.post('/projects/:id/versions/:versionId/restore', async (req, reply) => {
    const { id, versionId } = req.params as { id: string; versionId: string };
    const db = getDb();
    const rows = db.select().from(schema.projects).where(eq(schema.projects.id, id)).all();
    if (rows.length === 0) return notFound(reply, 'Project not found');

    const versions = db
      .select()
      .from(schema.projectVersions)
      .where(eq(schema.projectVersions.id, versionId))
      .all();
    const version = versions.find((v) => v.projectId === id);
    if (!version) return notFound(reply, 'Version not found');

    const now = Date.now();
    db.update(schema.projects)
      .set({ files: version.files, updatedAt: now })
      .where(eq(schema.projects.id, id))
      .run();

    const updated = db.select().from(schema.projects).where(eq(schema.projects.id, id)).all()[0];
    return toProject(updated);
  });
}
