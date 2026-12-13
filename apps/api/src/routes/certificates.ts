import type { FastifyInstance } from 'fastify';
import { getDb, schema } from '../db';
import {
  notFound,
  requireKidProfile,
  requireParentSession,
  requireProfileAccess,
  requireSession,
} from '../lib/http';
import {
  firstUnseenChapterCertificate,
  getCertificate,
  listCertificates,
  markCertificateSeen,
  parentCertificates,
} from '../lib/certificates';

/**
 * P5 certificates.
 *
 * - `GET /certificates` returns the active child's issued certificates plus the
 *   one unseen chapter certificate that should fire the celebratory overlay.
 * - `POST /certificates/:id/seen` records the overlay dismissal on the server, so
 *   a second device does not show it again.
 * - `GET /certificates/:id` is the print payload. Access is scoped: a kid sees
 *   only its own certificate, a parent sees any child's.
 * - `GET /parent/certificates` lists certificates for the Grown-ups area.
 *
 * Certificates are never created here: issuance happens only on a real chapter
 * completion or the one-time migration backfill (`lib/certificates.ts`).
 */
export async function certificateRoutes(app: FastifyInstance): Promise<void> {
  app.get('/certificates', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const profile = requireKidProfile(session, reply, req);
    if (!profile) return;
    return {
      certificates: listCertificates(profile.id),
      pending: firstUnseenChapterCertificate(profile.id),
    };
  });

  app.post('/certificates/:id/seen', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const certificate = getCertificate(id);
    if (!certificate) return notFound(reply, 'Certificate not found');
    if (!requireProfileAccess(session, reply, certificate.profileId)) return;
    markCertificateSeen(id, certificate.profileId);
    return { ok: true };
  });

  app.get('/certificates/:id', async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const certificate = getCertificate(id);
    if (!certificate) return notFound(reply, 'Certificate not found');
    if (!requireProfileAccess(session, reply, certificate.profileId)) return;
    return { certificate };
  });

  app.get('/parent/certificates', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const { profileId } = req.query as { profileId?: string };
    const kids = getDb()
      .select()
      .from(schema.profiles)
      .all()
      .filter((profile) => !profile.isPreview)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((profile) => ({
        id: profile.id,
        name: profile.name,
        avatar: profile.avatar,
        tier: profile.tier,
      }));
    return { kids, certificates: parentCertificates(profileId) };
  });
}
