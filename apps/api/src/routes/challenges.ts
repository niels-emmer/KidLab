import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { activeProfile, badRequest, notFound, requireSession, zodMessage } from '../lib/http';
import { checkSubmissionSchema, simulateSchema } from '../lib/validate';
import { resolveSession } from '../lib/session';
import { isCompleted, recordProgress } from '../lib/progress';
import { ensureLessonMastery, lessonsGatingChallenge } from '../lib/road';
import { runChecks, type CheckResult } from '../lib/checks';
import {
  gradeChoice,
  gradeHtmlLab,
  gradeSequence,
  isBuilderPuzzle,
  isChoicePuzzle,
  isHtmlLabPuzzle,
  isRuleWorldPuzzle,
  isSequencePuzzle,
  isTurtlePuzzle,
  renderHtmlLab,
  renderHtmlLabPeek,
  runTurtle,
  simulate,
  simulateBuilder,
  validateBuilderPuzzle,
  validateHtmlLabPuzzle,
  validateHtmlLabTree,
  validatePuzzle,
  validateTurtlePuzzle,
  type BuilderRule,
  type HtmlLabTree,
  type Puzzle,
  type TurtleCommand,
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
  if (isSequencePuzzle(puzzle)) {
    // The order is the answer key — it must never reach the browser.
    const { correctOrder: _correctOrder, ...rest } = puzzle;
    void _correctOrder;
    return rest as Puzzle;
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
    /** Per-challenge Make override; null means "use the kind default". */
    makeTemplateId: c.makeTemplateId ?? null,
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
    makeTemplateId: c.makeTemplateId ?? null,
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
    const profile = session ? activeProfile(session, req) : null;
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
   * Preview without grading: run the learner's current rule order / turtle
   * program / builder scene and return the trace or resulting state. The server
   * stays the only simulator and the answer keys stay hidden.
   */
  app.post('/challenges/:slug/simulate', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const parsed = simulateSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));

    const db = getDb();
    const rows = db.select().from(schema.challenges).where(eq(schema.challenges.slug, slug)).all();
    if (rows.length === 0) return notFound(reply, 'Challenge not found');

    const puzzle = rows[0].puzzle as Puzzle | null;
    const data = parsed.data;

    if (isRuleWorldPuzzle(puzzle)) {
      const result = simulate(puzzle, data.ruleIds, data.ticks);
      if ('error' in result) return badPuzzle(reply, result.error);
      return { kind: 'ruleworld', ok: result.ok, traces: result.traces };
    }
    if (isTurtlePuzzle(puzzle)) {
      const invalid = validateTurtlePuzzle(puzzle);
      if (invalid) return badPuzzle(reply, invalid);
      const result = runTurtle(puzzle, (data.commands ?? []) as TurtleCommand[]);
      if (result.error) return badRequest(reply, result.error);
      return {
        kind: 'turtle',
        ok: result.ok,
        trace: result.trace,
        end: result.end,
        violation: result.violation,
        goalMet: result.goalMet,
        steps: result.steps,
      };
    }
    if (isBuilderPuzzle(puzzle)) {
      const invalid = validateBuilderPuzzle(puzzle);
      if (invalid) return badPuzzle(reply, invalid);
      const result = simulateBuilder(puzzle, { objects: data.objects, rule: data.rule as BuilderRule | undefined });
      return {
        kind: 'builder',
        ok: result.ok,
        rooms: result.rooms,
        whenHolds: result.whenHolds,
        goalMet: result.goalMet,
        actionApplied: result.actionApplied,
        detail: result.detail,
      };
    }
    if (isSequencePuzzle(puzzle)) {
      // Preview only: echo the current order. Correctness is graded in /check.
      return { kind: 'sequence', order: data.order ?? [] };
    }
    if (isHtmlLabPuzzle(puzzle)) {
      const invalid = validateHtmlLabPuzzle(puzzle);
      if (invalid) return badPuzzle(reply, invalid);
      const tree = (data.tree ?? []) as HtmlLabTree;
      const unsafe = validateHtmlLabTree(tree);
      if (unsafe) return badRequest(reply, unsafe);
      const rendered = renderHtmlLab(tree);
      return {
        kind: 'htmllab',
        ok: true,
        html: rendered.html,
        css: rendered.css,
        peek: renderHtmlLabPeek(tree),
      };
    }
    return badRequest(reply, 'This challenge is not a puzzle.');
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

      const ruleIds = parsed.data.ruleIds ?? parsed.data.puzzle?.ruleIds ?? [];
      const ticks = parsed.data.ticks ?? parsed.data.puzzle?.ticks;
      const outcome = simulate(puzzle, ruleIds, ticks);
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
      const grade = gradeChoice(puzzle, parsed.data.choiceId ?? parsed.data.puzzle?.choiceId ?? '');
      explain = puzzle.explain;
      results = [{ id: 'answer', label: 'Your answer', passed: grade.passed, detail: grade.detail }];
    } else if (kind === 'turtle') {
      if (!isTurtlePuzzle(puzzle)) return badPuzzle(reply, 'Turtle challenge is missing its puzzle data.');
      const invalid = validateTurtlePuzzle(puzzle);
      if (invalid) return badPuzzle(reply, invalid);

      const outcome = runTurtle(puzzle, (parsed.data.commands ?? []) as TurtleCommand[]);
      if (outcome.error) {
        results = [{ id: 'commands', label: 'Your blocks', passed: false, detail: outcome.error }];
      } else {
        const goalLabel = puzzle.goal.type === 'reach' ? 'Reach the star' : 'Draw the trail';
        const violationDetail = outcome.violation
          ? outcome.violation.type === 'wall'
            ? 'You bumped into a wall.'
            : outcome.violation.type === 'oob'
              ? 'The turtle went off the grid.'
              : 'That program took too many steps.'
          : 'Stayed on the grid.';
        results = [
          { id: 'path', label: 'Stay on the grid', passed: !outcome.violation, detail: violationDetail },
          {
            id: 'goal',
            label: goalLabel,
            passed: outcome.goalMet,
            detail: outcome.goalMet ? 'Goal reached.' : 'The turtle did not finish on the goal.',
          },
        ];
      }
    } else if (kind === 'builder') {
      if (!isBuilderPuzzle(puzzle)) return badPuzzle(reply, 'Builder challenge is missing its puzzle data.');
      const invalid = validateBuilderPuzzle(puzzle);
      if (invalid) return badPuzzle(reply, invalid);

      const outcome = simulateBuilder(puzzle, {
        objects: parsed.data.objects,
        rule: parsed.data.rule as BuilderRule | undefined,
      });
      results = [
        {
          id: 'when',
          label: 'Your WHEN is true',
          passed: outcome.whenHolds,
          detail: outcome.whenHolds ? 'A rule can fire.' : 'The WHEN side is not true in this scene.',
        },
        {
          id: 'goal',
          label: 'Goal',
          passed: outcome.goalMet,
          detail: outcome.goalMet ? 'Goal met.' : outcome.detail,
        },
      ];
    } else if (kind === 'sequence') {
      if (!isSequencePuzzle(puzzle)) return badPuzzle(reply, 'Sequence challenge is missing its puzzle data.');
      const grade = gradeSequence(puzzle, parsed.data.order ?? []);
      results = [{ id: 'order', label: 'Step order', passed: grade.passed, detail: grade.detail }];
    } else if (kind === 'htmllab') {
      if (!isHtmlLabPuzzle(puzzle)) return badPuzzle(reply, 'HTML box challenge is missing its puzzle data.');
      const invalid = validateHtmlLabPuzzle(puzzle);
      if (invalid) return badPuzzle(reply, invalid);
      const tree = (parsed.data.tree ?? []) as HtmlLabTree;
      const unsafe = validateHtmlLabTree(tree);
      if (unsafe) return badRequest(reply, unsafe);
      const grade = gradeHtmlLab(puzzle, tree);
      results = grade.results;
    } else {
      const checks = (c.checks as unknown as CheckSeed[]) ?? [];
      results = runChecks(parsed.data.files, checks);
    }

    const passed = results.length > 0 && results.every((r) => r.passed);
    const passedCount = results.filter((r) => r.passed).length;

    if (passed) {
      const profile = activeProfile(session, req);
      if (profile) {
        recordProgress(profile.id, 'challenge', c.slug);
        // A pass satisfies every lesson gate that names this challenge. The
        // helper is idempotent, so passing here and then pressing the lesson gate
        // (or the reverse) always reaches the same mastered state.
        for (const lessonSlug of lessonsGatingChallenge(c.slug)) {
          ensureLessonMastery(profile.id, lessonSlug);
        }
      }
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
