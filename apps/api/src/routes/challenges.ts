import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { badRequest, notFound, requireSession, zodMessage } from '../lib/http';
import { checkSubmissionSchema, simulateSchema } from '../lib/validate';
import { resolveSession } from '../lib/session';
import { profileForAccountId } from '../lib/accounts';
import { isCompleted, recordProgress } from '../lib/progress';
import { runChecks, type CheckResult } from '../lib/checks';
import {
  gradeChoice,
  isChoicePuzzle,
  isRuleWorldPuzzle,
  simulate,
  validatePuzzle,
  type Puzzle,
} from '../lib/ruleworld';
import type { ChallengeKind, CheckSeed, StarterFiles } from '../data/curriculum';

/**
 * Strip everything the learner must not see yet: the author's reference answer
 * and which multiple-choice option is correct. Grading always uses the full
 * puzzle straight from the database.
 */
function publicPuzzle(puzzle: Puzzle | null): Puzzle | null {
  if (!puzzle) return null;
  if (isRuleWorldPuzzle(puzzle)) {
    const { answer: _answer, ...rest } = puzzle;
    void _answer;
    return rest;
  }
  if (isChoicePuzzle(puzzle)) {
    return {
      ...puzzle,
      options: puzzle.options.map(({ correct: _correct, ...option }) => {
        void _correct;
        return option;
      }),
    };
  }
  return puzzle;
}

function summary(c: typeof schema.challenges.$inferSelect) {
  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    tier: c.tier,
    order: c.ord,
    kind: (c.kind as ChallengeKind) ?? 'code',
  };
}

function full(c: typeof schema.challenges.$inferSelect) {
  const checks = (c.checks as unknown as CheckSeed[]) ?? [];
  const kind = (c.kind as ChallengeKind) ?? 'code';
  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    tier: c.tier,
    order: c.ord,
    kind,
    instructionsMd: c.instructionsMd,
    starterFiles: c.starterFiles as StarterFiles,
    hints: (c.hints as string[]) ?? [],
    checks: checks.map((ch) => ({ id: ch.id, label: ch.label })),
    puzzle: publicPuzzle((c.puzzle as Puzzle | null) ?? null),
  };
}

function badPuzzle(reply: Parameters<typeof badRequest>[0], message: string) {
  return reply.status(500).send({ error: 'puzzle_misconfigured', message });
}

export async function challengeRoutes(app: FastifyInstance): Promise<void> {
  app.get('/challenges', async (req) => {
    const db = getDb();
    const { tier } = req.query as { tier?: string };
    let rows = db.select().from(schema.challenges).all();
    if (tier === 'explorer' || tier === 'builder') {
      rows = rows.filter((c) => c.tier === tier || c.tier === 'both');
    }
    const session = resolveSession(req);
    const profile = session ? profileForAccountId(session.account.id) : null;
    return rows
      .sort((a, b) => a.ord - b.ord)
      .map((c) => ({
        ...summary(c),
        completed: profile ? isCompleted(profile.id, 'challenge', c.slug) : false,
      }));
  });

  app.get('/challenges/:slug', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const db = getDb();
    const rows = db.select().from(schema.challenges).where(eq(schema.challenges.slug, slug)).all();
    if (rows.length === 0) return notFound(reply, 'Challenge not found');
    return full(rows[0]);
  });

  /**
   * Preview without grading: run the learner's current rule order over the
   * fixture worlds and return the trace. Lets the client animate a "Try it"
   * press while the server stays the only simulator.
   */
  app.post('/challenges/:slug/simulate', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const parsed = simulateSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));

    const db = getDb();
    const rows = db.select().from(schema.challenges).where(eq(schema.challenges.slug, slug)).all();
    if (rows.length === 0) return notFound(reply, 'Challenge not found');

    const puzzle = rows[0].puzzle as Puzzle | null;
    if (!isRuleWorldPuzzle(puzzle)) return badRequest(reply, 'This challenge is not a rule world.');

    const result = simulate(puzzle, parsed.data.ruleIds, parsed.data.ticks);
    if ('error' in result) return badPuzzle(reply, result.error);
    return { ok: result.ok, traces: result.traces };
  });

  app.post('/challenges/:slug/check', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { slug } = req.params as { slug: string };
    const parsed = checkSubmissionSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const rows = db.select().from(schema.challenges).where(eq(schema.challenges.slug, slug)).all();
    if (rows.length === 0) return notFound(reply, 'Challenge not found');

    const c = rows[0];
    const hints = (c.hints as string[]) ?? [];
    const kind = (c.kind as ChallengeKind) ?? 'code';
    const puzzle = (c.puzzle as Puzzle | null) ?? null;

    let results: CheckResult[];
    let explain: string | null = null;

    if (kind === 'ruleworld') {
      if (!isRuleWorldPuzzle(puzzle)) return badPuzzle(reply, 'Rule world is missing its puzzle data.');
      const invalid = validatePuzzle(puzzle);
      if (invalid) return badPuzzle(reply, invalid);

      const outcome = simulate(puzzle, parsed.data.puzzle?.ruleIds ?? [], parsed.data.puzzle?.ticks);
      if ('error' in outcome) return badPuzzle(reply, outcome.error);

      results = outcome.traces.map((trace) => ({
        id: trace.worldId,
        label: trace.label,
        passed: trace.goalMet,
        detail: trace.goalMet
          ? 'Goal reached.'
          : `Ended at: ${describeState(trace.ticks[trace.ticks.length - 1]?.state)}`,
      }));
    } else if (kind === 'choice') {
      if (!isChoicePuzzle(puzzle)) return badPuzzle(reply, 'Choice challenge is missing its options.');
      const grade = gradeChoice(puzzle, parsed.data.puzzle?.choiceId ?? '');
      explain = puzzle.explain;
      results = [{ id: 'answer', label: 'Your answer', passed: grade.passed, detail: grade.detail }];
    } else {
      const checks = (c.checks as unknown as CheckSeed[]) ?? [];
      results = runChecks(parsed.data.files, checks);
    }

    const passed = results.length > 0 && results.every((r) => r.passed);
    const passedCount = results.filter((r) => r.passed).length;

    if (passed) {
      const profile = profileForAccountId(session.account.id);
      if (profile) recordProgress(profile.id, 'challenge', c.slug);
    }

    const earnedHint = passed ? null : hints[Math.min(passedCount, hints.length - 1)] ?? null;

    return { passed, results, earnedHint, explain };
  });
}

/** Compress a world state into one readable line for the failure message. */
function describeState(state: Record<string, Record<string, unknown>> | undefined): string {
  if (!state) return 'nothing';
  const parts: string[] = [];
  for (const thingId of Object.keys(state)) {
    const props = state[thingId];
    for (const prop of Object.keys(props)) {
      parts.push(`${thingId}.${prop}=${String(props[prop])}`);
    }
  }
  return parts.join(', ');
}
