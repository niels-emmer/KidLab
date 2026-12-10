import fs from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { getDb } from '../db';
import { env, llmConfigured, paths } from '../env';
import { defaultDailyLimit } from '../lib/store';

const TEMPLATES = [
  {
    id: 'blank',
    title: 'Blank Canvas',
    description: 'An empty page with HTML, CSS, and JavaScript ready to go.',
    tier: 'both',
  },
  {
    id: 'soundboard',
    title: 'Soundboard',
    description: 'Buttons that make sounds and change the page colour.',
    tier: 'explorer',
  },
  {
    id: 'story',
    title: 'Story Page',
    description: 'A simple page for telling a story with text and pictures.',
    tier: 'explorer',
  },
  {
    id: 'arcade',
    title: 'Arcade Game',
    description: 'A canvas game loop to build your own game on top of.',
    tier: 'builder',
  },
];

export async function configRoutes(app: FastifyInstance): Promise<void> {
  app.get('/config', async () => {
    const db = getDb();
    return {
      llmConfigured: llmConfigured(),
      llmModel: env.llmModel || null,
      defaults: { dailyAiLimit: defaultDailyLimit(db) },
      templates: TEMPLATES,
      media: fs.existsSync(paths.media),
    };
  });
}
