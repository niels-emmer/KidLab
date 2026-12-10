import type { FastifyReply, FastifyRequest } from 'fastify';
import { getDb } from '../db';
import { verifyParentPin } from './store';

export function fail(reply: FastifyReply, status: number, code: string, message: string): FastifyReply {
  return reply.code(status).send({ error: { code, message } });
}

export function notFound(reply: FastifyReply, message = 'Not found'): FastifyReply {
  return fail(reply, 404, 'not_found', message);
}

export function badRequest(reply: FastifyReply, message = 'Invalid request'): FastifyReply {
  return fail(reply, 400, 'bad_request', message);
}

/** Returns true when the request carries a valid parent PIN header. */
export function isParent(req: FastifyRequest): boolean {
  const header = req.headers['x-parent-pin'];
  const pin = Array.isArray(header) ? header[0] : header;
  return verifyParentPin(typeof pin === 'string' ? pin : undefined, getDb());
}

/**
 * Guard a parent-only route. Sends 401 and returns false when unauthorized.
 */
export function requireParent(req: FastifyRequest, reply: FastifyReply): boolean {
  if (isParent(req)) return true;
  fail(reply, 401, 'parent_auth_required', 'A valid parent PIN is required');
  return false;
}

/**
 * SQLite stores timestamps as epoch milliseconds, but the HTTP contract exposes
 * ISO 8601 UTC strings — that is what the web client's types and `new Date()`
 * expect, and what every `curl` of the API should show.
 */
export function toIso(ms: number): string {
  return new Date(ms).toISOString();
}

export function zodMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'issues' in err) {
    const issues = (err as { issues: Array<{ path: Array<string | number>; message: string }> }).issues;
    return issues
      .map((i) => `${i.path.join('.') || 'body'}: ${i.message}`)
      .join('; ');
  }
  return err instanceof Error ? err.message : 'Invalid request';
}
