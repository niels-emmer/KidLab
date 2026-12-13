import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { getDb, schema } from '../db';
import { badRequest, notFound, requireParentSession, zodMessage } from '../lib/http';
import { lessonBodySchema, lessonUpdateSchema } from '../lib/validate';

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
    return toLesson(rows[0]);
  });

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
