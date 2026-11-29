import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { applyChange, type Json } from '../../platform/changelog';
import { requireRole } from '../../platform/http';
import { DEFAULT_LAYOUT, HOME_SECTIONS, cleanLayout, readLayout } from '../home/layout';

const known = HOME_SECTIONS.map((s) => s.id) as string[];

const body = z
  .object({
    sections: z.array(z.object({ id: z.string().max(40), visible: z.boolean() })).length(known.length),
    reason: z.string().trim().max(200).optional(),
  })
  .refine((b) => new Set(b.sections.map((s) => s.id)).size === known.length && b.sections.every((s) => known.includes(s.id)), { message: 'Every section must appear exactly once' })
  .refine((b) => b.sections.some((s) => s.visible), { message: 'Keep at least one section visible' });

/** The home page layout: anyone can read it, only an admin can change it. */
export async function homeRoutes(app: FastifyInstance) {
  app.get('/api/home-layout', async () => ({ layout: await readLayout(), sections: HOME_SECTIONS }));

  async function save(req: { user?: { id: string } | null }, layout: Json, reason: string) {
    await applyChange({
      entityType: 'home_layout',
      entityId: 'home_layout',
      actor: { id: req.user!.id, role: 'admin' },
      source: 'admin_edit',
      reason,
      change: () => layout,
    });
  }

  app.put('/api/admin/home-layout', { preHandler: requireRole('admin') }, async (req) => {
    const { sections, reason } = body.parse(req.body);
    await save(req, cleanLayout({ sections }) as unknown as Json, reason || 'Home page layout changed');
    return { ok: true, layout: await readLayout() };
  });

  app.post('/api/admin/home-layout/reset', { preHandler: requireRole('admin') }, async (req) => {
    await save(req, DEFAULT_LAYOUT as unknown as Json, 'Home page layout reset to the default');
    return { ok: true, layout: await readLayout() };
  });
}
