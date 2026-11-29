import type { FastifyInstance } from 'fastify';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { applyChange, rollback } from '../../platform/changelog';
import { getDb } from '../../platform/database';
import { requireRole } from '../../platform/http';
import { getQueueType, queueTypeLabels } from '../../platform/queue';
import { currentValue } from '../businesses/edit';
import { businesses, changeLog, reviewQueue, users } from '../db/schema';
import { blockForSpam, unblock } from '../abuse/block';

/** Every route here is refused unless the signed-in person is an admin. Checked on the server. */
export async function adminRoutes(app: FastifyInstance) {
  const db = getDb();
  const admin = { preHandler: requireRole('admin') };

  app.get('/api/admin/queue', admin, async (req) => {
    const { status, type } = z
      .object({ status: z.enum(['pending', 'decided']).default('pending'), type: z.string().max(40).optional() })
      .parse(req.query);
    const rows = await db
      .select()
      .from(reviewQueue)
      .where(
        and(
          status === 'pending' ? eq(reviewQueue.status, 'pending') : inArray(reviewQueue.status, ['approved', 'rejected']),
          type ? eq(reviewQueue.itemType, type) : undefined,
        ),
      )
      .orderBy(status === 'pending' ? reviewQueue.createdAt : desc(reviewQueue.decidedAt))
      .limit(100);

    const peopleIds = [...new Set(rows.flatMap((r) => [r.submittedBy, r.decidedBy]).filter((x): x is string => !!x))];
    const people = peopleIds.length ? await db.select({ id: users.id, name: users.displayName, role: users.role }).from(users).where(inArray(users.id, peopleIds)) : [];
    const nameOf = new Map(people.map((p) => [p.id, p.name]));
    const admins = new Set(people.filter((p) => p.role === 'admin').map((p) => p.id));

    const bizIds = [...new Set(rows.filter((r) => r.entityType === 'business').map((r) => r.entityId))];
    const bizRows = bizIds.length ? await db.select({ id: businesses.id, name: businesses.name, data: businesses.data }).from(businesses).where(inArray(businesses.id, bizIds)) : [];
    const biz = new Map(bizRows.map((b) => [b.id, b]));

    const labels = queueTypeLabels();
    return {
      items: rows.map((r) => {
        const payload = r.payload as { details?: string; registration_id?: string; proposed?: Record<string, unknown>; url?: string; as?: string; post_id?: string; snapshot?: string; reasons?: Record<string, number> };
        const b = biz.get(r.entityId);
        return {
          id: r.id,
          type: r.itemType,
          label: labels[r.itemType] ?? r.itemType.replace(/_/g, ' '),
          canDecide: !!getQueueType(r.itemType),
          status: r.status,
          entityType: r.entityType,
          entityId: r.entityId,
          entityName: b?.name ?? null,
          submittedBy: r.submittedBy ? nameOf.get(r.submittedBy) ?? 'Unknown' : 'Unknown',
          // Admins can't be blocked, so the queue doesn't offer "Spam" on their items.
          canBlock: !!r.submittedBy && !admins.has(r.submittedBy),
          submittedAt: r.createdAt,
          decidedBy: r.decidedBy ? nameOf.get(r.decidedBy) ?? null : null,
          decidedAt: r.decidedAt,
          decisionNote: r.decisionNote,
          details: payload.details ?? null,
          registrationId: payload.registration_id ?? null,
          image: payload.url ? { url: payload.url, as: payload.as } : null,
          postId: payload.post_id ?? (r.itemType === 'board_post' ? r.entityId : null),
          snapshot: payload.snapshot ?? null,
          reasons: payload.reasons ?? null,
          changes:
            payload.proposed && b
              ? Object.entries(payload.proposed).map(([field, proposed]) => ({ field, current: currentValue(b.data as Record<string, unknown>, field), proposed }))
              : null,
        };
      }),
    };
  });

  app.post('/api/admin/queue/:id/decide', admin, async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const { decision, note } = z.object({ decision: z.enum(['approve', 'reject']), note: z.string().trim().max(500).optional() }).parse(req.body);
    const actor = { id: req.user!.id, role: 'admin' };

    await db.transaction(async (tx) => {
      const [item] = await tx.select().from(reviewQueue).where(eq(reviewQueue.id, id)).for('update');
      if (!item) throw Object.assign(new Error('Item not found'), { statusCode: 404 });
      if (item.status !== 'pending') throw Object.assign(new Error('Someone already decided this item'), { statusCode: 409 });
      const handler = getQueueType(item.itemType);
      if (!handler) throw Object.assign(new Error('This kind of item cannot be decided right now, because the part of the site that handles it is switched off'), { statusCode: 409 });

      if (decision === 'approve') await handler.onApprove(tx, item, actor, note);
      else await handler.onReject?.(tx, item, actor, note);

      await tx
        .update(reviewQueue)
        .set({ status: decision === 'approve' ? 'approved' : 'rejected', decidedBy: actor.id, decidedAt: new Date(), decisionNote: note ?? null })
        .where(eq(reviewQueue.id, id));
    });
    return { ok: true };
  });

  // The changelog, newest first. Filter by one record to see its whole history.
  app.get('/api/admin/log', admin, async (req) => {
    const { entityType, entityId } = z.object({ entityType: z.string().max(40).optional(), entityId: z.string().max(100).optional() }).parse(req.query);
    const rows = await db
      .select()
      .from(changeLog)
      .where(and(entityType ? eq(changeLog.entityType, entityType) : undefined, entityId ? eq(changeLog.entityId, entityId) : undefined))
      .orderBy(desc(changeLog.createdAt))
      .limit(100);

    const actorIds = [...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x))];
    const people = actorIds.length ? await db.select({ id: users.id, name: users.displayName }).from(users).where(inArray(users.id, actorIds)) : [];
    const nameOf = new Map(people.map((p) => [p.id, p.name]));
    const undone = new Set(rows.map((r) => r.revertsId).filter(Boolean));

    return {
      entries: rows.map((r) => ({
        id: r.id,
        entityType: r.entityType,
        entityId: r.entityId,
        version: r.version,
        fieldsChanged: r.fieldsChanged,
        actor: r.actorId ? nameOf.get(r.actorId) ?? 'Unknown' : 'The system',
        actorRole: r.actorRole,
        source: r.source,
        reason: r.reason,
        createdAt: r.createdAt,
        isRollback: !!r.revertsId,
        rolledBack: undone.has(r.id),
        // Short before/after for the fields that changed, never the whole snapshot.
        diff: r.fieldsChanged.slice(0, 6).map((f) => ({
          field: f,
          before: (r.before as Record<string, unknown> | null)?.[f] ?? null,
          after: (r.after as Record<string, unknown> | null)?.[f] ?? null,
        })),
      })),
    };
  });

  // Undo one change by writing a new one. Needs a reason. Warns if the record changed since.
  app.post('/api/admin/rollback', admin, async (req) => {
    const { entryId, reason, force } = z
      .object({ entryId: z.string().uuid(), reason: z.string().trim().min(3, 'Please give a reason').max(500), force: z.boolean().optional() })
      .parse(req.body);
    await rollback({ entryId, reason, force, actor: { id: req.user!.id, role: 'admin' } });
    return { ok: true };
  });

  // Take a listing down. It is a soft delete, so a rollback can bring it back.
  app.post('/api/admin/businesses/:id/remove', admin, async (req) => {
    const { id } = z.object({ id: z.string().max(100) }).parse(req.params);
    const { reason } = z.object({ reason: z.string().trim().min(3).max(500) }).parse(req.body);
    const [row] = await db.select({ id: businesses.id }).from(businesses).where(and(eq(businesses.id, id), isNull(businesses.deletedAt)));
    if (!row) throw Object.assign(new Error('Business not found'), { statusCode: 404 });
    await applyChange({ entityType: 'business', entityId: id, actor: { id: req.user!.id, role: 'admin' }, source: 'admin_edit', reason, change: () => null });
    return { ok: true };
  });

  // Spam: block the person who sent this item and take all their waiting requests out of the queue.
  app.post('/api/admin/queue/:id/spam', admin, async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const { reason } = z.object({ reason: z.string().trim().max(500).optional() }).parse(req.body ?? {});
    const [item] = await db.select({ submittedBy: reviewQueue.submittedBy }).from(reviewQueue).where(eq(reviewQueue.id, id));
    if (!item) throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    if (!item.submittedBy) throw Object.assign(new Error('Nobody is attached to this item'), { statusCode: 409 });
    if (item.submittedBy === req.user!.id) throw Object.assign(new Error("You can't block yourself"), { statusCode: 409 });
    const { removed } = await blockForSpam(item.submittedBy, { id: req.user!.id, role: 'admin' }, reason || 'An admin marked their requests as spam');
    return { ok: true, removed };
  });

  // People blocked for spam. Only names are shown, never email addresses.
  app.get('/api/admin/blocked', admin, async () => {
    const rows = await db.select({ id: users.id, name: users.displayName }).from(users).where(eq(users.accountStatus, 'blocked')).orderBy(users.displayName);
    return { people: rows };
  });

  app.post('/api/admin/blocked/:id/unblock', admin, async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const { reason } = z.object({ reason: z.string().trim().max(500).optional() }).parse(req.body ?? {});
    await unblock(id, { id: req.user!.id, role: 'admin' }, reason || 'An admin unblocked this account');
    return { ok: true };
  });
}
