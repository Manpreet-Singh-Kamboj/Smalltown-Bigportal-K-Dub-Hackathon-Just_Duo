import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
// Modules may import ONLY from '@platform' (never core internals or other modules).
import { applyChange, businessRoles, businesses, getDb, managerRole, requireRole, requireSignedIn, sendMessage, users, type Json } from '@platform';
import { owCheckins } from '../db/schema';
import { registerCheckinEntity, type CheckinRecord } from './entity';
import { trafficSummary } from './traffic';
import { addDays, mondayOf, todayLocal } from './week';

interface Deal { text: string; url: string | null; starts: string; ends: string | null }
type BusinessData = { deals?: Deal[]; last_updated?: string } & Record<string, unknown>;

const fail = (message: string, statusCode: number) => Object.assign(new Error(message), { statusCode });
const liveDeals = (deals: Deal[] = [], today = todayLocal()) => deals.filter((d) => !d.ends || d.ends >= today);

const plugin: FastifyPluginAsync = async (app) => {
  const db = getDb();
  registerCheckinEntity();

  /** Every route below checks on the server that this person may act for this business. */
  async function guard(req: { user: { id: string; role: string } | null }, businessId: string) {
    const as = await managerRole(req.user as never, businessId);
    if (!as) throw fail('Only the verified owner of this business can do that.', 403);
    return as;
  }

  // The businesses I can check in for.
  app.get('/mine', { preHandler: requireSignedIn }, async (req) => {
    const rows = await db
      .select({ id: businesses.id, name: businesses.name, category: businesses.category })
      .from(businessRoles)
      .innerJoin(businesses, eq(businesses.id, businessRoles.businessId))
      .where(and(eq(businessRoles.userId, req.user!.id), inArray(businessRoles.role, ['owner', 'manager']), eq(businesses.claimStatus, 'verified'), isNull(businesses.deletedAt)));
    return { businesses: rows };
  });

  // The week at a glance: check-in state, live deals, traffic summary.
  app.get('/week/:businessId', { preHandler: requireSignedIn }, async (req) => {
    const { businessId } = z.object({ businessId: z.string().max(100) }).parse(req.params);
    await guard(req, businessId);
    const [biz] = await db.select({ name: businesses.name, data: businesses.data }).from(businesses).where(and(eq(businesses.id, businessId), isNull(businesses.deletedAt)));
    if (!biz) throw fail('Business not found', 404);

    const weekOf = mondayOf(todayLocal());
    const history = await db
      .select({ weekOf: owCheckins.weekOf, data: owCheckins.data })
      .from(owCheckins)
      .where(and(eq(owCheckins.businessId, businessId), isNull(owCheckins.deletedAt)))
      .orderBy(desc(owCheckins.weekOf))
      .limit(12);
    const done = new Set(history.map((h) => h.weekOf));
    let streak = 0;
    for (let w = done.has(weekOf) ? weekOf : addDays(weekOf, -7); done.has(w); w = addDays(w, -7)) streak++;

    const data = biz.data as BusinessData;
    return {
      business: { id: businessId, name: biz.name },
      weekOf,
      checkin: (history.find((h) => h.weekOf === weekOf)?.data as CheckinRecord | undefined) ?? null,
      streak,
      deals: (data.deals ?? []).map((d, index) => ({ ...d, index, live: !d.ends || d.ends >= todayLocal() })),
      traffic: await trafficSummary(businessId),
    };
  });

  // One tap: "my hours are right". Or "different this week" with a short note.
  const checkinSchema = z.object({ status: z.enum(['hours_ok', 'hours_different']), note: z.string().trim().max(160).optional() });
  app.post('/week/:businessId/checkin', { preHandler: requireSignedIn }, async (req) => {
    const { businessId } = z.object({ businessId: z.string().max(100) }).parse(req.params);
    const body = checkinSchema.parse(req.body);
    const as = await guard(req, businessId);
    if (body.status === 'hours_different' && !body.note) throw fail('Say what is different, in a few words.', 400);
    const weekOf = mondayOf(todayLocal());
    const record: CheckinRecord = { business_id: businessId, week_of: weekOf, status: body.status, note: body.status === 'hours_different' ? body.note ?? null : null, confirmed_at: new Date().toISOString() };
    await applyChange({ entityType: 'ow_checkin', entityId: `${businessId}:${weekOf}`, actor: { id: req.user!.id, role: req.user!.role }, source: as === 'admin' ? 'admin_edit' : 'owner_edit', reason: 'Weekly check-in', change: () => record as unknown as Json });
    return { ok: true };
  });

  // Post a deal. It is a change to the business page, so it goes through applyChange and is in its history.
  const dealSchema = z.object({
    text: z.string().trim().min(5).max(140),
    ends: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  });
  app.post('/week/:businessId/deals', { preHandler: requireSignedIn }, async (req) => {
    const { businessId } = z.object({ businessId: z.string().max(100) }).parse(req.params);
    const body = dealSchema.parse(req.body);
    const as = await guard(req, businessId);
    const today = todayLocal();
    const ends = body.ends || addDays(today, 7);
    if (ends < today) throw fail('The end date is in the past.', 400);
    await applyChange({
      entityType: 'business',
      entityId: businessId,
      actor: { id: req.user!.id, role: req.user!.role },
      source: as === 'admin' ? 'admin_edit' : 'owner_edit',
      reason: 'Posted a deal from the weekly check-in',
      change: (before) => {
        const b = before as BusinessData;
        if (liveDeals(b.deals, today).length >= 3) throw fail('You already have 3 live deals. Take one down first.', 409);
        return { ...b, deals: [...(b.deals ?? []), { text: body.text, url: null, starts: today, ends }], last_updated: today } as unknown as Json;
      },
    });
    return { ok: true };
  });

  app.delete('/week/:businessId/deals/:index', { preHandler: requireSignedIn }, async (req) => {
    const { businessId, index } = z.object({ businessId: z.string().max(100), index: z.coerce.number().int().min(0).max(50) }).parse(req.params);
    const { text } = z.object({ text: z.string().max(140) }).parse(req.query); // must match, so a stale page cannot remove the wrong deal
    const as = await guard(req, businessId);
    await applyChange({
      entityType: 'business',
      entityId: businessId,
      actor: { id: req.user!.id, role: req.user!.role },
      source: as === 'admin' ? 'admin_edit' : 'owner_edit',
      reason: 'Took down a deal',
      change: (before) => {
        const b = before as BusinessData;
        if (b.deals?.[index]?.text !== text) throw fail('That deal has changed. Reload the page.', 409);
        return { ...b, deals: b.deals.filter((_, i) => i !== index), last_updated: todayLocal() } as unknown as Json;
      },
    });
    return { ok: true };
  });

  // Public: has the owner confirmed hours this week? Shown on the business page.
  app.get('/public/:businessId', async (req) => {
    const { businessId } = z.object({ businessId: z.string().max(100) }).parse(req.params);
    const [row] = await db.select({ data: owCheckins.data }).from(owCheckins).where(and(eq(owCheckins.businessId, businessId), eq(owCheckins.weekOf, mondayOf(todayLocal())), isNull(owCheckins.deletedAt)));
    const c = row?.data as CheckinRecord | undefined;
    return { confirmed: !!c, status: c?.status ?? null, note: c?.note ?? null, on: c?.confirmed_at ?? null };
  });

  // Admin: who has not checked in this week? Reminders are logged, never really sent.
  app.post('/remind', { preHandler: requireRole('admin') }, async () => {
    const weekOf = mondayOf(todayLocal());
    const done = new Set((await db.select({ b: owCheckins.businessId }).from(owCheckins).where(and(eq(owCheckins.weekOf, weekOf), isNull(owCheckins.deletedAt)))).map((r) => r.b));
    const owners = await db
      .select({ email: users.email, businessId: businessRoles.businessId, name: businesses.name })
      .from(businessRoles)
      .innerJoin(users, eq(users.id, businessRoles.userId))
      .innerJoin(businesses, eq(businesses.id, businessRoles.businessId))
      .where(and(eq(businessRoles.role, 'owner'), eq(businesses.claimStatus, 'verified'), isNull(businesses.deletedAt)));
    const due = owners.filter((o) => o.email && !done.has(o.businessId));
    for (const o of due) await sendMessage({ to: o.email!, subject: `Five minutes for ${o.name}?`, body: 'One tap to confirm your hours this week. Sign in to Fergie and open "My week".' });
    return { reminded: due.length };
  });
};

export default plugin;
