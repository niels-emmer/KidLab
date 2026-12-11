import type { FastifyInstance, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { getDb, schema } from '../db';
import {
  badRequest,
  notFound,
  requireProfileAccess,
  requireSession,
  toIso,
  zodMessage,
} from '../lib/http';
import {
  createProjectSchema,
  projectVersionSchema,
  updateProjectSchema,
} from '../lib/validate';
import { awardProject, awardVersion } from '../lib/gamification';

function toProject(p: typeof schema.projects.$inferSelect) {
  return {
    id: p.id,
    profileId: p.profileId,
    title: p.title,
    template: p.template,
    files: p.files,
    sourceKind: p.sourceKind ?? 'template',
    sourceSlug: p.sourceSlug ?? null,
    createdAt: toIso(p.createdAt),
    updatedAt: toIso(p.updatedAt),
  };
}

const VERSION_THROTTLE_MS = 60_000;

function loadProject(id: string) {
  const rows = getDb().select().from(schema.projects).where(eq(schema.projects.id, id)).all();
  return rows[0] ?? null;
}

/** Load a project and 403 unless the session may act on its profile. */
function loadAllowedProject(
  id: string,
  session: ReturnType<typeof requireSession>,
  reply: FastifyReply,
): typeof schema.projects.$inferSelect | null {
  const project = loadProject(id);
  if (!project) {
    notFound(reply, 'Project not found');
    return null;
  }
  if (!session || !requireProfileAccess(session, reply, project.profileId)) return null;
  return project;
}

export async function projectRoutes(app: FastifyInstance): Promise<void> {
  app.get('/projects/:id', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const project = loadAllowedProject(id, session, reply);
    if (!project) return;
    return toProject(project);
  });

  app.post('/projects', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const data = parsed.data;
    if (!requireProfileAccess(session, reply, data.profileId)) return;

    const profile = db.select().from(schema.profiles).where(eq(schema.profiles.id, data.profileId)).all();
    if (profile.length === 0) return notFound(reply, 'Profile not found');

    // Provenance is a promise the UI renders as a back-link, so a lesson or
    // challenge slug must name a real row; the gallery half is free-form because
    // template ids live in the web bundle (and may include `lesson:<slug>`).
    const sourceKind = data.sourceKind ?? 'template';
    let sourceSlug = data.sourceSlug ?? null;
    if (sourceKind === 'lesson' || sourceKind === 'challenge') {
      if (!sourceSlug) return badRequest(reply, `sourceSlug is required for a ${sourceKind} project`);
      const exists =
        sourceKind === 'lesson'
          ? db.select({ slug: schema.lessons.slug }).from(schema.lessons).where(eq(schema.lessons.slug, sourceSlug)).all()
          : db.select({ slug: schema.challenges.slug }).from(schema.challenges).where(eq(schema.challenges.slug, sourceSlug)).all();
      if (exists.length === 0) return badRequest(reply, `Unknown ${sourceKind} slug: ${sourceSlug}`);
    } else {
      sourceSlug = sourceSlug ?? null;
    }

    const now = Date.now();
    const row = {
      id: 'prj_' + randomUUID(),
      profileId: data.profileId,
      title: data.title,
      template: data.template,
      files: data.files,
      sourceKind,
      sourceSlug,
      createdAt: now,
      updatedAt: now,
    };
    db.insert(schema.projects).values(row).run();
    awardProject(data.profileId, row.id, data.title, now);
    return toProject(row as typeof schema.projects.$inferSelect);
  });

  app.put('/projects/:id', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const parsed = updateProjectSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const existing = loadAllowedProject(id, session, reply);
    if (!existing) return;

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
    // A real content change is a "version saved" award, capped at two per day.
    if (filesChanged) awardVersion(existing.profileId, id, updated.title, now);
    return toProject(updated);
  });

  app.delete('/projects/:id', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const project = loadAllowedProject(id, session, reply);
    if (!project) return;
    const db = getDb();
    db.delete(schema.projectVersions).where(eq(schema.projectVersions.projectId, id)).run();
    db.delete(schema.projects).where(eq(schema.projects.id, id)).run();
    return { ok: true };
  });

  app.get('/projects/:id/versions', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const project = loadAllowedProject(id, session, reply);
    if (!project) return;
    return getDb()
      .select()
      .from(schema.projectVersions)
      .where(eq(schema.projectVersions.projectId, id))
      .all()
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((v) => ({ id: v.id, label: v.label, createdAt: toIso(v.createdAt) }));
  });

  app.post('/projects/:id/versions', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const parsed = projectVersionSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const project = loadAllowedProject(id, session, reply);
    if (!project) return;
    const db = getDb();

    const versions = db
      .select()
      .from(schema.projectVersions)
      .where(eq(schema.projectVersions.projectId, id))
      .all()
      .sort((a, b) => b.createdAt - a.createdAt);
    const latest = versions[0];
    const filesChanged = !latest || JSON.stringify(latest.files) !== JSON.stringify(project.files);

    const version = {
      id: 'ver_' + randomUUID(),
      projectId: id,
      label: parsed.data.label ?? `Snapshot ${versions.length + 1}`,
      files: project.files,
      createdAt: Date.now(),
    };
    db.insert(schema.projectVersions).values(version).run();
    if (filesChanged) awardVersion(project.profileId, id, project.title, version.createdAt);
    return { id: version.id, label: version.label, createdAt: toIso(version.createdAt) };
  });

  app.post('/projects/:id/versions/:versionId/restore', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { id, versionId } = req.params as { id: string; versionId: string };
    const db = getDb();
    const project = loadAllowedProject(id, session, reply);
    if (!project) return;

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
