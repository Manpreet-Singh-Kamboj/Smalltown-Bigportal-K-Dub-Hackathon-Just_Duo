import type { FastifyPluginAsync } from 'fastify';
// Modules may import ONLY from '@platform' (never core internals or other modules).
import { requireRole } from '@platform';

// Registered automatically under /api/m/elder-connections when this module is enabled.
const plugin: FastifyPluginAsync = async (app) => {
  app.get('/ping', async () => ({ module: 'elder-connections', ok: true }));

  // Example of a server-side role check:
  app.get('/admin-ping', { preHandler: requireRole('admin') }, async () => ({ ok: true }));
};

export default plugin;
