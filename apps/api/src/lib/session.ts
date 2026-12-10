import type { FastifyReply, FastifyRequest } from 'fastify';
import { and, eq, lt, ne } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { randomToken, sha256 } from './password';
import { isPreviewTier, type PreviewTier } from './preview';
import { cookieSecure, sessionTtlMs } from './runtime';

export const SESSION_COOKIE = 'kidlab_session';
export const PREVIEW_COOKIE = 'kidlab_preview';
const TOKEN_BYTES = 32;

/**
 * Fastify appends every `Set-Cookie` value instead of replacing it, so writing
 * one cookie at a time is enough. (Passing an array that already contains the
 * previous value would duplicate it.)
 */
function appendSetCookie(reply: FastifyReply, cookie: string): void {
  reply.header('Set-Cookie', cookie);
}

/** Parse the `Cookie` header into a plain map. There is only ever one ours. */
export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (!key) continue;
    let value = part.slice(idx + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      /* keep raw if malformed */
    }
    out[key] = value;
  }
  return out;
}

export function readSessionToken(req: FastifyRequest): string | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  return typeof token === 'string' && token.length > 0 ? token : null;
}

function cookieAttributes(): string {
  const attrs = ['Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${Math.floor(sessionTtlMs() / 1000)}`];
  if (cookieSecure()) attrs.push('Secure');
  return attrs.join('; ');
}

export function setSessionCookie(reply: FastifyReply, token: string): void {
  appendSetCookie(reply, `${SESSION_COOKIE}=${encodeURIComponent(token)}; ${cookieAttributes()}`);
}

export function clearSessionCookie(reply: FastifyReply): void {
  appendSetCookie(
    reply,
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${cookieSecure() ? '; Secure' : ''}`,
  );
}

export function createSession(accountId: string): string {
  const token = randomToken(TOKEN_BYTES);
  const now = Date.now();
  getDb()
    .insert(schema.sessions)
    .values({
      id: sha256(token),
      accountId,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + sessionTtlMs(),
    })
    .run();
  return token;
}

/** The tier the parent is currently previewing, if any. */
export function readPreviewTier(req: FastifyRequest): PreviewTier | null {
  const raw = parseCookies(req.headers.cookie)[PREVIEW_COOKIE];
  return isPreviewTier(raw) ? raw : null;
}

export function setPreviewCookie(reply: FastifyReply, tier: PreviewTier): void {
  appendSetCookie(
    reply,
    `${PREVIEW_COOKIE}=${tier}; ${cookieAttributes()}`,
  );
}

export function clearPreviewCookie(reply: FastifyReply): void {
  appendSetCookie(
    reply,
    `${PREVIEW_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${cookieSecure() ? '; Secure' : ''}`,
  );
}

export interface ResolvedSession {
  tokenHash: string;
  account: typeof schema.accounts.$inferSelect;
}

/**
 * Resolve the cookie to an account and roll its expiry forward. Returns null for
 * a missing, expired, or unknown token. Expired rows are deleted opportunistically.
 */
export function resolveSession(req: FastifyRequest): ResolvedSession | null {
  const token = readSessionToken(req);
  if (!token) return null;
  const tokenHash = sha256(token);
  const db = getDb();
  const rows = db.select().from(schema.sessions).where(eq(schema.sessions.id, tokenHash)).all();
  const session = rows[0];
  if (!session) return null;
  const now = Date.now();
  if (session.expiresAt <= now) {
    db.delete(schema.sessions).where(eq(schema.sessions.id, tokenHash)).run();
    return null;
  }
  const accounts = db.select().from(schema.accounts).where(eq(schema.accounts.id, session.accountId)).all();
  const account = accounts[0];
  if (!account) {
    db.delete(schema.sessions).where(eq(schema.sessions.id, tokenHash)).run();
    return null;
  }
  // Rolling window, refreshed at most once per minute to keep writes down.
  if (now - session.lastSeenAt > 60_000) {
    db.update(schema.sessions)
      .set({ lastSeenAt: now, expiresAt: now + sessionTtlMs() })
      .where(eq(schema.sessions.id, tokenHash))
      .run();
  }
  return { tokenHash, account };
}

export function deleteSession(tokenHash: string): void {
  getDb().delete(schema.sessions).where(eq(schema.sessions.id, tokenHash)).run();
}

/** Kill every session for an account, optionally sparing the current one. */
export function deleteAccountSessions(accountId: string, exceptTokenHash?: string): void {
  const db = getDb();
  if (exceptTokenHash) {
    db.delete(schema.sessions)
      .where(and(eq(schema.sessions.accountId, accountId), ne(schema.sessions.id, exceptTokenHash)))
      .run();
  } else {
    db.delete(schema.sessions).where(eq(schema.sessions.accountId, accountId)).run();
  }
}

export function purgeExpiredSessions(): void {
  getDb().delete(schema.sessions).where(lt(schema.sessions.expiresAt, Date.now())).run();
}
