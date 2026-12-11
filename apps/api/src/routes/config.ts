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
  // Learning-flow sandboxes (docs/PLAN-LEARNING-FLOW.md §4).
  {
    id: 'turtle-studio',
    title: 'Turtle Studio',
    description: 'Tap Forward, Turn and Repeat, then watch the turtle draw.',
    tier: 'both',
  },
  {
    id: 'step-sequencer',
    title: 'Step Sequencer',
    description: 'Put steps in order, then run them one at a time.',
    tier: 'both',
  },
  {
    id: 'rule-playground',
    title: 'Rule Playground',
    description: 'Move a cat and a mouse, then build a WHEN … THEN rule.',
    tier: 'both',
  },
  {
    id: 'page-builder',
    title: 'Page Builder',
    description: 'Stack boxes into a real page and peek at the tags.',
    tier: 'both',
  },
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
    id: 'silly-sound-machine',
    title: 'Silly Sound Machine',
    description: 'Six big pads. Tap one and hear a silly noise.',
    tier: 'explorer',
  },
  {
    id: 'tap-pet',
    title: 'Tap Pet',
    description: 'Tap your pet to make it happy. Ignore it and it gets sleepy.',
    tier: 'explorer',
  },
  {
    id: 'pop-the-bubbles',
    title: 'Pop the Bubbles',
    description: 'Pop the bubbles before they float away.',
    tier: 'explorer',
  },
  {
    id: 'dress-up-doll',
    title: 'Dress-Up Doll',
    description: 'Change the hair, the top, and the shoes.',
    tier: 'explorer',
  },
  {
    id: 'sticker-scene',
    title: 'Sticker Scene',
    description: 'Pick a sticker. Tap the sky. Make a picture.',
    tier: 'explorer',
  },
  {
    id: 'weather-window',
    title: 'Weather Window',
    description: 'Pick the weather. Watch your friend react.',
    tier: 'both',
  },
  {
    id: 'bug-hunt-fixer',
    title: 'Bug Hunt Fixer',
    description: 'Three broken apps. Find the bug and fix it.',
    tier: 'builder',
  },
  {
    id: 'quiz-show',
    title: 'Quiz Show',
    description: 'Ask a question. Pick the right answer and learn why.',
    tier: 'both',
  },
  {
    id: 'prompt-lab',
    title: 'Prompt Lab',
    description: 'Train a tiny model and watch it get it wrong.',
    tier: 'builder',
  },
  {
    id: 'fireworks-lab',
    title: 'Fireworks Lab',
    description: 'Tap the sky and blow up a firework.',
    tier: 'builder',
  },
  {
    id: 'beat-machine',
    title: 'Beat Machine',
    description: 'Tap squares. Press play. Make a beat.',
    tier: 'builder',
  },
  {
    id: 'pixel-art',
    title: 'Pixel Art Studio',
    description: 'Paint a tiny grid and make a sprite.',
    tier: 'builder',
  },
  {
    id: 'platformer-kit',
    title: 'Platformer Kit',
    description: 'Run, jump, grab the coins, reach the flag.',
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
