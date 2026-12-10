import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { badRequest, notFound, zodMessage } from '../lib/http';
import { checkSubmissionSchema } from '../lib/validate';
import { runChecks } from '../lib/checks';
import type { CheckSeed, StarterFiles } from '../data/curriculum';

function summary(c: typeof schema.challenges.$inferSelect) {
  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    tier: c.tier,
    order: c.ord,
  };
}

function full(c: typeof schema.challenges.$inferSelect) {
  const checks = (c.checks as unknown as CheckSeed[]) ?? [];
  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    tier: c.tier,
    order: c.ord,
    instructionsMd: c.instructionsMd,
    starterFiles: c.starterFiles as StarterFiles,
    hints: (c.hints as string[]) ?? [],
    checks: checks.map((ch) => ({ id: ch.id, label: ch.label })),
  };
}

export async function challengeRoutes(app: FastifyInstance): Promise<void> {
  app.get('/challenges', async (req) => {
    const db = getDb();
    const { tier } = req.query as { tier?: string };
    let rows = db.select().from(schema.challenges).all();
    if (tier === 'explorer' || tier === 'builder') {
      rows = rows.filter((c) => c.tier === tier || c.tier === 'both');
    }
    return rows.sort((a, b) => a.ord - b.ord).map(summary);
  });

  app.get('/challenges/:slug', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const db = getDb();
    const rows = db.select().from(schema.challenges).where(eq(schema.challenges.slug, slug)).all();
    if (rows.length === 0) return notFound(reply, 'Challenge not found');
    return full(rows[0]);
  });

  app.post('/challenges/:slug/check', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const parsed = checkSubmissionSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const rows = db.select().from(schema.challenges).where(eq(schema.challenges.slug, slug)).all();
    if (rows.length === 0) return notFound(reply, 'Challenge not found');

    const c = rows[0];
    const checks = (c.checks as unknown as CheckSeed[]) ?? [];
    const hints = (c.hints as string[]) ?? [];
    const results = runChecks(parsed.data.files, checks);
    const passed = results.every((r) => r.passed);
    const passedCount = results.filter((r) => r.passed).length;

    const earnedHint = passed ? null : hints[Math.min(passedCount, hints.length - 1)] ?? null;

    return { passed, results, earnedHint };
  });
}
