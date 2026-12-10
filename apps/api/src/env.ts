import path from 'node:path';

function bool(v: string | undefined): boolean {
  if (!v) return false;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

const isProd = (process.env.NODE_ENV ?? 'development') === 'production';

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd,
  port: Number(process.env.PORT ?? 3000),
  dataDir: path.resolve(process.env.DATA_DIR ?? path.join(process.cwd(), 'data')),

  // Optional OpenAI-compatible LLM
  llmBaseUrl: (process.env.LLM_BASE_URL ?? '').replace(/\/+$/, ''),
  llmApiKey: process.env.LLM_API_KEY ?? '',
  llmModel: process.env.LLM_MODEL ?? '',

  // Parent PIN. No implicit default in production: a fresh production database
  // generates a random PIN on first boot and prints it once (see db/seed.ts).
  parentPin: process.env.PARENT_PIN ?? '',

  // Demo profiles (Alex/Sam) are a convenience for demos and local dev, never a
  // default for a real family install. Unset => enabled in non-production only.
  seedDemoProfiles:
    process.env.SEED_DEMO_PROFILES === undefined
      ? !isProd
      : bool(process.env.SEED_DEMO_PROFILES),

  // Dev CORS origin for the Vite server
  webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:5173',

  // Allow overriding the built web assets location (prod container uses default)
  webDist: process.env.WEB_DIST ?? '',

  // Rate limits
  rateLimitRunMax: Number(process.env.RATE_LIMIT_RUN_MAX ?? 60),
  rateLimitMentorMax: Number(process.env.RATE_LIMIT_MENTOR_MAX ?? 30),

  // Sandbox
  sandboxTimeoutMs: Number(process.env.SANDBOX_TIMEOUT_MS ?? 3000),
  sandboxMaxMemoryMb: Number(process.env.SANDBOX_MAX_MEMORY_MB ?? 64),

  version: process.env.APP_VERSION ?? '1.0.0',
} as const;

export const paths = {
  sqlite: path.join(env.dataDir, 'kidlab.sqlite'),
  media: path.join(env.dataDir, 'media'),
};

export function llmConfigured(): boolean {
  // A model and base URL are needed along with a key. A key alone (with default
  // base url) can be enough for OpenAI itself.
  return Boolean(env.llmApiKey && env.llmModel);
}

export { bool };
