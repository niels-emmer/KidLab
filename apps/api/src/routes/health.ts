import type { FastifyInstance } from 'fastify';
import { env } from '../env';

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', async () => ({
    status: 'ok',
    uptime: process.uptime(),
    version: env.version,
  }));
}
