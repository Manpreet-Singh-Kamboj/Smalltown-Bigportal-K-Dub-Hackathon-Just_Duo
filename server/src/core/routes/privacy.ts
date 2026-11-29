import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { applyChange } from '../../platform/changelog';
import { requireRole } from '../../platform/http';
import { MAX_PRIVACY_CHARS, PRIVACY_KEY, readPrivacy } from '../privacy/store';

const body = z.object({
  text: z.string().max(MAX_PRIVACY_CHARS, `Please keep it under ${MAX_PRIVACY_CHARS} characters`).transform((t) => t.replace(/\r\n/g, '\n').trim()),
  reason: z.string().trim().max(200).optional(),
});

/** The privacy policy page: anyone can read it, only an admin can change it (checked on the server). */
export async function privacyRoutes(app: FastifyInstance) {
  // text is null until an admin writes one; the page then shows its built-in placeholder.
  app.get('/api/privacy', async () => readPrivacy());

  app.put('/api/admin/privacy', { preHandler: requireRole('admin') }, async (req) => {
    const { text, reason } = body.parse(req.body);
    await applyChange({
      entityType: 'privacy_policy',
      entityId: PRIVACY_KEY,
      actor: { id: req.user!.id, role: 'admin' },
      source: 'admin_edit',
      reason: reason || 'Privacy policy edited',
      // An empty text goes back to the built-in placeholder.
      change: () => (text ? { text } : null),
    });
    return { ok: true, ...(await readPrivacy()) };
  });
}
