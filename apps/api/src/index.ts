import fs from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { env, paths } from './env';
import { closeDb, initDb } from './db';
import { seedIfNeeded } from './db/seed';
import { serveMedia } from './lib/media';
import { healthRoutes } from './routes/health';
import { configRoutes } from './routes/config';
import { profileRoutes } from './routes/profiles';
import { projectRoutes } from './routes/projects';
import { lessonRoutes } from './routes/lessons';
import { challengeRoutes } from './routes/challenges';
import { runRoutes } from './routes/run';
import { mentorRoutes } from './routes/mentor';
import { agentRoutes } from './routes/agent';
import { parentRoutes } from './routes/parent';
import { setupRoutes } from './routes/setup';
import { authRoutes } from './routes/auth';
import { inviteRoutes } from './routes/invites';
import { progressRoutes } from './routes/progress';
import { scoreboardRoutes } from './routes/scoreboard';
import { roadRoutes } from './routes/road';
import { certificateRoutes } from './routes/certificates';
import { purgeExpiredSessions } from './lib/session';
import { backfillActivity, sweepChampions } from './lib/gamification';
import { backfillCertificates } from './lib/certificates';
import { ensurePreviewProfiles } from './lib/preview';
import { initSetupToken } from './lib/setupToken';
import { trustProxySetting } from './lib/runtime';

function resolveWebDist(): string | null {
  const candidates = [
    env.webDist,
    path.resolve(__dirname, '../../web/dist'),
    path.resolve(process.cwd(), 'apps/web/dist'),
    path.resolve(process.cwd(), 'web/dist'),
    path.resolve(process.cwd(), '../web/dist'),
  ].filter(Boolean) as string[];

  for (const c of candidates) {
    try {
      if (fs.existsSync(path.join(c, 'index.html'))) return c;
    } catch {
      /* ignore */
    }
  }
  return null;
}

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false, // no request bodies / secrets in logs
    bodyLimit: 2 * 1024 * 1024,
    trustProxy: trustProxySetting(),
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  // Accept empty bodies when a client sends `Content-Type: application/json`
  // (e.g. DELETE or POST /restore). Treat them as `{}` instead of erroring.
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    const text = typeof body === 'string' ? body : String(body ?? '');
    if (text.trim().length === 0) {
      done(null, {});
      return;
    }
    try {
      done(null, JSON.parse(text));
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      e.statusCode = 400;
      done(e, undefined);
    }
  });

  await app.register(cors, {
    origin: env.isProd ? false : env.webOrigin,
    credentials: false,
  });

  await app.register(rateLimit, { global: false });

  // JSON error envelope for anything that escapes route handlers.
  app.setErrorHandler((error, _req, reply) => {
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    if (status === 429) {
      return reply.code(429).send({
        error: {
          code: 'rate_limited',
          message: 'Too many requests — slow down for a moment.',
        },
      });
    }
    const message = status >= 500 ? 'Internal server error' : (error as Error).message || 'Error';
    return reply.code(status).send({ error: { code: 'error', message } });
  });

  // --- API routes -----------------------------------------------------
  await app.register(healthRoutes, { prefix: '/api' });
  await app.register(configRoutes, { prefix: '/api' });
  await app.register(profileRoutes, { prefix: '/api' });
  await app.register(projectRoutes, { prefix: '/api' });
  await app.register(lessonRoutes, { prefix: '/api' });
  await app.register(challengeRoutes, { prefix: '/api' });
  await app.register(runRoutes, { prefix: '/api' });
  await app.register(mentorRoutes, { prefix: '/api' });
  await app.register(agentRoutes, { prefix: '/api' });
  await app.register(parentRoutes, { prefix: '/api' });
  await app.register(setupRoutes, { prefix: '/api' });
  await app.register(authRoutes, { prefix: '/api' });
  await app.register(inviteRoutes, { prefix: '/api' });
  await app.register(progressRoutes, { prefix: '/api' });
  await app.register(scoreboardRoutes, { prefix: '/api' });
  await app.register(roadRoutes, { prefix: '/api' });
  await app.register(certificateRoutes, { prefix: '/api' });

  // --- Media (Range-capable) -----------------------------------------
  app.get('/media/*', async (req, reply) => {
    const wildcard = (req.params as Record<string, string>)['*'] ?? '';
    serveMedia(wildcard, req, reply);
  });

  // --- Static SPA + fallback -----------------------------------------
  const webDist = resolveWebDist();
  if (webDist) {
    await app.register(fastifyStatic, {
      root: webDist,
      prefix: '/',
      index: ['index.html'],
    });
  }

  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api') || req.url.startsWith('/media')) {
      return reply.code(404).send({ error: { code: 'not_found', message: 'Not found' } });
    }
    if (webDist) {
      return reply.sendFile('index.html');
    }
    return reply.code(404).send({ error: { code: 'not_found', message: 'Not found' } });
  });

  return app;
}

export async function start(): Promise<void> {
  const db = initDb();
  seedIfNeeded(db);
  // While no parent exists, mint/refresh and log the first-run setup token.
  // Seeding demo profiles creates a parent, so this prints nothing in demo mode.
  initSetupToken(db);
  // Hidden learner profiles behind the parent's "view as" switch.
  ensurePreviewProfiles();
  // History -> events once, then settle any week that closed while we were off.
  backfillActivity();
  sweepChampions();
  // P5: issue grandfathered chapter/final certificates once, on the release date.
  backfillCertificates();
  purgeExpiredSessions();

  fs.mkdirSync(paths.media, { recursive: true });

  const app = await buildApp();
  await app.listen({ port: env.port, host: '0.0.0.0' });

  const shutdown = async (signal: string) => {
    try {
      await app.close();
    } catch {
      /* ignore */
    }
    closeDb();
    if (signal) process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

if (require.main === module) {
  start().catch((err) => {
    // Never log secrets; just the error message.
    console.error('KidLab failed to start:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
