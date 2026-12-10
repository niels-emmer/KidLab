import path from 'node:path';

function bool(v: string | undefined): boolean {
  if (!v) return false;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

/**
 * Fastify `trustProxy`: off by default. `true`/`1` trusts the socket peer,
 * a positive integer is a hop count (e.g. `1` for one reverse proxy), and
 * `false`/`0` disables it. Fastify does not accept a number, so a hop count is
 * expressed as the equivalent trust function. Anything unrecognised stays off.
 */
function parseTrustProxy(v: string | undefined): boolean | ((address: string, hop: number) => boolean) {
  if (!v) return false;
  const value = v.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(value)) return true;
  if (['0', 'false', 'no', 'off'].includes(value)) return false;
  const hops = Number(value);
  if (Number.isInteger(hops) && hops > 0) return (_address, hop) => hop < hops;
  return false;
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

  // Public base URL used to build invite/reset links, e.g. https://kidlab.example.org
  appUrl: (process.env.APP_URL ?? '').replace(/\/+$/, ''),

  // Trust X-Forwarded-For from a reverse proxy so per-IP rate limits and the
  // login lockout see the real client. Off by default; a hop count is safest.
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),

  // Session cookies: 30-day rolling. Secure when APP_URL is https or forced.
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS ?? 30),
  cookieSecure:
    bool(process.env.COOKIE_SECURE) || (process.env.APP_URL ?? '').startsWith('https://'),

  // Optional SMTP for invite and password-reset email. Blank host/from = disabled,
  // so the app makes no mail egress unless the operator opts in.
  smtp: {
    host: process.env.SMTP_HOST ?? '',
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: bool(process.env.SMTP_SECURE) || Number(process.env.SMTP_PORT ?? 587) === 465,
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.SMTP_FROM ?? '',
  },

  // Demo profiles/accounts (Alex/Sam) are a convenience for demos and local dev,
  // never a default for a real family install. Unset => enabled in non-production.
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

export function mailerConfigured(): boolean {
  return Boolean(env.smtp.host && env.smtp.from);
}

export { bool };
