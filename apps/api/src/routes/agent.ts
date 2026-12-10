import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { badRequest, notFound, requireProfileAccess, requireSession, zodMessage } from '../lib/http';
import { agentSchema } from '../lib/validate';
import { diffStage, planStage, testStage, type AgentFiles } from '../lib/agent';
import { awardAgentTest } from '../lib/gamification';

export async function agentRoutes(app: FastifyInstance): Promise<void> {
  app.post('/agent', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const parsed = agentSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const data = parsed.data;
    if (!requireProfileAccess(session, reply, data.profileId)) return;

    const profiles = db.select().from(schema.profiles).where(eq(schema.profiles.id, data.profileId)).all();
    if (profiles.length === 0) return notFound(reply, 'Profile not found');

    const code: AgentFiles = data.code ?? { html: '', css: '', js: '' };

    if (data.stage === 'plan') {
      const { plan, questions } = planStage(data.spec, code);
      return { stage: 'plan', plan, questions };
    }

    if (data.stage === 'diff') {
      const { diffs } = diffStage(code);
      return { stage: 'diff', diffs };
    }

    const { tests, passed } = testStage(code, data.approvedDiffIds);
    if (passed) {
      const project = data.projectId
        ? db.select().from(schema.projects).where(eq(schema.projects.id, data.projectId)).all()[0]
        : undefined;
      if (!project || project.profileId === data.profileId) {
        awardAgentTest(data.profileId, data.projectId ?? null, project?.title ?? null);
      }
    }
    return { stage: 'test', tests, passed };
  });
}
