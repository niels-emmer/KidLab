import fs from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { getDb } from '../db';
import { paths } from '../env';
import {
  appUrlSettings,
  llmConfigured,
  llmSettings,
  mailerConfigured,
} from '../lib/runtime';
import { defaultDailyLimit } from '../lib/store';
import { onboardingState } from '../lib/onboarding';

// Must stay in sync with the web template gallery (apps/web/src/lib/templates.ts):
// these ids are what Studio sends as `project.template`.
// apps/web/scripts/check-templates.ts enforces that the two lists match exactly.
const TEMPLATES = [
  {
    id: 'blank-web-app',
    title: 'Blank Web App',
    description: 'Start from a clean page with a heading, a button, and a friendly welcome.',
    tier: 'explorer',
  },
  {
    id: 'canvas-arcade',
    title: '2D Canvas Arcade Game',
    description: 'Move a square around a canvas and collect glowing coins.',
    tier: 'builder',
  },
  {
    id: 'interactive-story',
    title: 'Interactive Story',
    description: 'Build a choose-your-path adventure with branching buttons.',
    tier: 'explorer',
  },
  {
    id: 'ai-prompt-tester',
    title: 'AI Prompt & Logic Tester',
    description: 'Type prompts and watch simple keyword rules shape the reply.',
    tier: 'builder',
  },
  {
    id: 'mini-chatbot',
    title: 'Mini Chatbot Simulator',
    description: 'Make a chatty bot that answers with friendly rule-based replies.',
    tier: 'builder',
  },
];

export async function configRoutes(app: FastifyInstance): Promise<void> {
  app.get('/config', async () => {
    const db = getDb();
    const onboarding = onboardingState(db);
    return {
      llmConfigured: llmConfigured(),
      llmModel: llmSettings().model || null,
      defaults: { dailyAiLimit: defaultDailyLimit(db) },
      templates: TEMPLATES,
      media: fs.existsSync(paths.media),
      needsSetup: onboarding.needsSetup,
      needsMigration: onboarding.needsMigration,
      smtpConfigured: mailerConfigured(),
      appUrlConfigured: appUrlSettings().configured,
    };
  });
}
