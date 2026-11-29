import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { applyChange, type Json } from '../../platform/changelog';
import { requireRole } from '../../platform/http';
import { THEME_KEY, readTheme } from '../theme/store';
import { DEFAULT_SELECTION, FIELDS, FONTS, PRESETS, PRESET_IDS, selectionProblems, selectionSchema, themeCss } from '../theme/tokens';

/** The site design. Anyone can read it (every page needs it); only an admin can change it. */
export async function themeRoutes(app: FastifyInstance) {
  app.get('/api/theme', async (_req, reply) => {
    const { sel, css } = await readTheme();
    reply.header('cache-control', 'no-cache');
    return {
      selection: sel,
      css,
      presets: PRESET_IDS.map((id) => ({ id, label: PRESETS[id].label, note: PRESETS[id].note, tokens: PRESETS[id].tokens })),
      fields: FIELDS,
      fonts: Object.entries(FONTS).map(([id, f]) => ({ id, label: f.label, css: f.css })),
    };
  });

  const body = z.object({ selection: selectionSchema, reason: z.string().trim().max(200).optional() });

  // "Preview": what the page would look like and what is hard to read. Nothing is saved.
  app.post('/api/admin/theme/preview', { preHandler: requireRole('admin') }, async (req) => {
    const { selection } = body.parse(req.body);
    return { css: themeCss(selection), problems: selectionProblems(selection) };
  });

  async function save(userId: string, value: Json, reason: string) {
    await applyChange({
      entityType: 'site_theme',
      entityId: THEME_KEY,
      actor: { id: userId, role: 'admin' },
      source: 'admin_edit',
      reason,
      change: () => value,
    });
  }

  app.put('/api/admin/theme', { preHandler: requireRole('admin') }, async (req, reply) => {
    const { selection, reason } = body.parse(req.body);
    // Hard-to-read colour pairs are refused. Many of our readers are older.
    const problems = selectionProblems(selection);
    if (problems.length) return reply.code(400).send({ error: 'Some colours are too hard to read', problems });
    await save(req.user!.id, selection as unknown as Json, reason || 'Site design changed');
    return { ok: true, ...(await readTheme()) };
  });

  app.post('/api/admin/theme/reset', { preHandler: requireRole('admin') }, async (req) => {
    await save(req.user!.id, DEFAULT_SELECTION as unknown as Json, 'Site design reset to the default look');
    return { ok: true, ...(await readTheme()) };
  });
}
