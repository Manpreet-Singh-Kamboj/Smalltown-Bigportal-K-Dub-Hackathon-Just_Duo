import type { FastifyInstance } from 'fastify';
import { eventSchema, track } from '../../platform/analytics/tracking';
import { listEnabledModules } from '../../platform/modules';

export async function systemRoutes(app: FastifyInstance) {
  app.get('/api/health', async () => ({ ok: true }));

  // The web app asks which modules are on so it only shows their pages and nav links.
  app.get('/api/modules', async () => ({ modules: listEnabledModules() }));

  // Visit tracking. The browser only calls this after the visitor accepted the cookie banner.
  app.post('/api/track', async (req, reply) => {
    const event = eventSchema.parse(req.body);
    await track({ ...event, userId: req.user?.id ?? null });
    return reply.code(204).send();
  });
}
