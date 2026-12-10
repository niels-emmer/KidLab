/**
 * Runtime configuration.
 *
 * Operator settings can be edited from the Grown-ups area. They live in the
 * `settings` table under a single JSON key and take precedence over the matching
 * `.env` value only when that field is present. Removing a field falls back to
 * `.env`, so a container with a complete `.env` keeps working unchanged.
 *
 * Secrets (the LLM key and SMTP password) are stored in the same local SQLite
 * database as everything else. They are never returned by the API: the parent
 * settings view only reports whether a secret is set and where it came from.
 */
import { env, parseTrustProxy } from '../env';
import { getDb, type DB } from '../db';
import { getSetting, setSetting } from './store';

export type ConfigSource = 'settings' | 'env' | 'none';

export interface LlmOverrides {
  provider?: string;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

export interface SmtpOverrides {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  from?: string;
}

export interface RuntimeOverrides {
  llm?: LlmOverrides;
  smtp?: SmtpOverrides;
  appUrl?: string;
  network?: { trustProxy?: 'off' | 'socket' | '1' | '2' };
  session?: { ttlDays?: number; cookieSecure?: 'auto' | 'on' | 'off' };
  seed?: { demoProfiles?: boolean };
  sandbox?: { timeoutMs?: number; maxMemoryMb?: number };
  rateLimit?: { runMax?: number; mentorMax?: number };
}

export const RUNTIME_SETTING_KEY = 'runtime_config';

export interface LlmProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  modelHint: string;
}

/** Common OpenAI-compatible providers. "custom" keeps whatever URL is typed. */
export const LLM_PROVIDERS: LlmProviderPreset[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    modelHint: 'gpt-4o-mini',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    modelHint: 'openai/gpt-4o-mini',
  },
  {
    id: 'groq',
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    modelHint: 'llama-3.3-70b-versatile',
  },
  {
    id: 'together',
    label: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    modelHint: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
  },
  {
    id: 'ollama',
    label: 'Ollama on this server',
    baseUrl: 'http://127.0.0.1:11434/v1',
    modelHint: 'llama3.2',
  },
  {
    id: 'custom',
    label: 'Custom OpenAI-compatible',
    baseUrl: '',
    modelHint: '',
  },
];

export function getOverrides(db: DB = getDb()): RuntimeOverrides {
  const record = getSetting<RuntimeOverrides>(db, RUNTIME_SETTING_KEY);
  return record && typeof record === 'object' && !Array.isArray(record) ? record : {};
}

export function saveOverrides(next: RuntimeOverrides, db: DB = getDb()): void {
  // Drop empty sections so the stored JSON stays easy to read and diff.
  const clean: RuntimeOverrides = {};
  if (next.llm && Object.keys(next.llm).length > 0) clean.llm = next.llm;
  if (next.smtp && Object.keys(next.smtp).length > 0) clean.smtp = next.smtp;
  if (next.appUrl !== undefined) clean.appUrl = next.appUrl;
  if (next.network && Object.keys(next.network).length > 0) clean.network = next.network;
  if (next.session && Object.keys(next.session).length > 0) clean.session = next.session;
  if (next.seed && Object.keys(next.seed).length > 0) clean.seed = next.seed;
  if (next.sandbox && Object.keys(next.sandbox).length > 0) clean.sandbox = next.sandbox;
  if (next.rateLimit && Object.keys(next.rateLimit).length > 0) clean.rateLimit = next.rateLimit;
  setSetting(db, RUNTIME_SETTING_KEY, clean);
}

export type RuntimePatch = {
  llm?: Record<string, string | null | undefined>;
  smtp?: Record<string, string | number | boolean | null | undefined>;
  appUrl?: string | null;
  network?: Record<string, string | null | undefined>;
  session?: Record<string, string | number | null | undefined>;
  seed?: Record<string, boolean | null | undefined>;
  sandbox?: Record<string, number | null | undefined>;
  rateLimit?: Record<string, number | null | undefined>;
};

function mergeSection<T extends object>(
  current: T | undefined,
  patch: Record<string, unknown> | undefined,
): T | undefined {
  if (!patch) return current;
  const next = { ...(current ?? {}) } as Record<string, unknown>;
  for (const [key, value] of Object.entries(patch)) {
    // `null` means "stop overriding this field and use .env again". Values are
    // stored verbatim so API keys and SMTP passwords keep leading/trailing
    // characters; the route trims the human-facing fields it owns.
    if (value === null || value === undefined) delete next[key];
    else next[key] = value;
  }
  return Object.keys(next).length > 0 ? (next as T) : undefined;
}

/** Apply a partial settings patch to the stored overrides. */
export function mergeOverrides(
  current: RuntimeOverrides,
  patch: RuntimePatch,
): RuntimeOverrides {
  const next: RuntimeOverrides = { ...current };
  next.llm = mergeSection(current.llm, patch.llm);
  next.smtp = mergeSection(current.smtp, patch.smtp);
  next.network = mergeSection(current.network, patch.network) as RuntimeOverrides['network'];
  next.session = mergeSection(current.session, patch.session) as RuntimeOverrides['session'];
  next.seed = mergeSection(current.seed, patch.seed);
  next.sandbox = mergeSection(current.sandbox, patch.sandbox);
  next.rateLimit = mergeSection(current.rateLimit, patch.rateLimit);
  if ('appUrl' in patch) {
    next.appUrl = patch.appUrl == null ? undefined : String(patch.appUrl).trim();
  }
  return next;
}

export function providerFromBaseUrl(baseUrl: string): string {
  const target = baseUrl.trim().toLowerCase().replace(/\/+$/, '');
  if (!target) return 'custom';
  const match = LLM_PROVIDERS.find(
    (p) => p.id !== 'custom' && p.baseUrl.toLowerCase().replace(/\/+$/, '') === target,
  );
  return match?.id ?? 'custom';
}

const DEFAULT_OPENAI_BASE = 'https://api.openai.com/v1';

export interface LlmSettings {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  configured: boolean;
  source: ConfigSource;
  overridden: boolean;
}

export function llmSettings(): LlmSettings {
  const overrides = getOverrides();
  const o = overrides.llm ?? {};
  const baseUrl = o.baseUrl !== undefined ? o.baseUrl : env.llmBaseUrl;
  const apiKey = o.apiKey !== undefined ? o.apiKey : env.llmApiKey;
  const model = o.model !== undefined ? o.model : env.llmModel;
  const storedProvider = o.provider !== undefined ? o.provider : providerFromBaseUrl(baseUrl);
  // A plain "custom" with a recognised base URL is more usefully shown as that
  // provider; it changes nothing about how the request is made.
  const provider = storedProvider === 'custom' ? providerFromBaseUrl(baseUrl) : storedProvider;
  const overridden = Object.keys(o).length > 0;
  return {
    provider,
    baseUrl,
    apiKey,
    model,
    configured: Boolean(apiKey && model),
    source: overridden ? 'settings' : apiKey && model ? 'env' : 'none',
    overridden,
  };
}

export function llmConfigured(): boolean {
  return llmSettings().configured;
}

/** The URL `callLlm` should use, with OpenAI as the historical default. */
export function llmBaseUrl(): string {
  return llmSettings().baseUrl || DEFAULT_OPENAI_BASE;
}

export interface SmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  configured: boolean;
  source: ConfigSource;
  overridden: boolean;
}

export function smtpSettings(): SmtpSettings {
  const overrides = getOverrides();
  const o = overrides.smtp ?? {};
  const host = o.host !== undefined ? o.host : env.smtp.host;
  const port = o.port !== undefined ? o.port : env.smtp.port;
  // An override port implies its usual TLS default unless secure was set too.
  const secure =
    o.secure !== undefined ? o.secure : o.port !== undefined ? port === 465 : env.smtp.secure;
  const user = o.user !== undefined ? o.user : env.smtp.user;
  const pass = o.pass !== undefined ? o.pass : env.smtp.pass;
  const from = o.from !== undefined ? o.from : env.smtp.from;
  const overridden = Object.keys(o).length > 0;
  return {
    host,
    port,
    secure,
    user,
    pass,
    from,
    configured: Boolean(host && from),
    source: overridden ? 'settings' : host && from ? 'env' : 'none',
    overridden,
  };
}

export function mailerConfigured(): boolean {
  return smtpSettings().configured;
}

export interface UrlSettings {
  value: string;
  configured: boolean;
  source: ConfigSource;
}

export function appUrlSettings(): UrlSettings {
  const overrides = getOverrides();
  const value = overrides.appUrl !== undefined ? overrides.appUrl : env.appUrl;
  return {
    value,
    configured: Boolean(value),
    source: overrides.appUrl !== undefined ? 'settings' : value ? 'env' : 'none',
  };
}

export function appUrl(): string {
  return appUrlSettings().value;
}

export type TrustProxyChoice = 'env' | 'off' | 'socket' | '1' | '2';

export function trustProxyChoice(): TrustProxyChoice {
  return getOverrides().network?.trustProxy ?? 'env';
}

/**
 * `trustProxy` is read when Fastify is constructed, so a change here applies on
 * the next server start (unlike the other runtime settings).
 */
export function trustProxySetting(): boolean | ((address: string, hop: number) => boolean) {
  const choice = trustProxyChoice();
  if (choice === 'env') return env.trustProxy;
  if (choice === 'off') return false;
  if (choice === 'socket') return true;
  return parseTrustProxy(choice);
}

export function sessionTtlDays(): number {
  return getOverrides().session?.ttlDays ?? env.sessionTtlDays;
}

export function sessionTtlMs(): number {
  return sessionTtlDays() * 24 * 60 * 60 * 1000;
}

export function cookieSecureMode(): 'auto' | 'on' | 'off' {
  return getOverrides().session?.cookieSecure ?? 'auto';
}

export function cookieSecure(): boolean {
  const mode = cookieSecureMode();
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return env.cookieSecure || appUrl().startsWith('https://');
}

export function seedDemoProfiles(): boolean {
  return getOverrides().seed?.demoProfiles ?? env.seedDemoProfiles;
}

export function sandboxTimeoutMs(): number {
  return getOverrides().sandbox?.timeoutMs ?? env.sandboxTimeoutMs;
}

export function sandboxMaxMemoryMb(): number {
  return getOverrides().sandbox?.maxMemoryMb ?? env.sandboxMaxMemoryMb;
}

export function rateLimitRunMax(): number {
  return getOverrides().rateLimit?.runMax ?? env.rateLimitRunMax;
}

export function rateLimitMentorMax(): number {
  return getOverrides().rateLimit?.mentorMax ?? env.rateLimitMentorMax;
}

/** Effective values plus provenance, for the parent settings screen. */
export function runtimeStatus() {
  const overrides = getOverrides();
  const llm = llmSettings();
  const smtp = smtpSettings();
  const links = appUrlSettings();
  return {
    providers: LLM_PROVIDERS,
    llm: {
      provider: llm.provider,
      baseUrl: llm.baseUrl,
      model: llm.model,
      configured: llm.configured,
      source: llm.source,
      overridden: llm.overridden,
      apiKeySet: Boolean(llm.apiKey),
      apiKeySource: (overrides.llm?.apiKey !== undefined
        ? 'settings'
        : env.llmApiKey
          ? 'env'
          : 'none') as ConfigSource,
    },
    email: {
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      user: smtp.user,
      from: smtp.from,
      configured: smtp.configured,
      source: smtp.source,
      overridden: smtp.overridden,
      passSet: Boolean(smtp.pass),
    },
    links,
    server: {
      trustProxy: trustProxyChoice(),
      sessionTtlDays: sessionTtlDays(),
      cookieSecure: cookieSecureMode(),
      demoProfiles: seedDemoProfiles(),
      sandboxTimeoutMs: sandboxTimeoutMs(),
      sandboxMaxMemoryMb: sandboxMaxMemoryMb(),
      rateLimitRunMax: rateLimitRunMax(),
      rateLimitMentorMax: rateLimitMentorMax(),
    },
  };
}
