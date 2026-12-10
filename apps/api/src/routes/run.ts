import type { FastifyInstance } from 'fastify';
import { badRequest, requireSession, zodMessage } from '../lib/http';
import { rateLimitRunMax } from '../lib/runtime';
import { runSchema } from '../lib/validate';
import { runCode } from '../lib/sandbox';

export async function runRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/run',
    { config: { rateLimit: { max: () => rateLimitRunMax(), timeWindow: '1 minute' } } },
    async (req, reply) => {
      const session = requireSession(req, reply);
      if (!session) return;
      const parsed = runSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
      const { language, code, stdin } = parsed.data;
      return runCode(language, code, stdin);
    },
  );
}
