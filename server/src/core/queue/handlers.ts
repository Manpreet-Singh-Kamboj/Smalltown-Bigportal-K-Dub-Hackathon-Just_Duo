import { and, eq, ne } from 'drizzle-orm';
import { applyChange, type Json, type Tx } from '../../platform/changelog';
import { registerQueueType, type QueueItem } from '../../platform/queue';
import { applyFields, SOURCE_LABELS } from '../businesses/edit';
import { businessRoles, reviewQueue } from '../db/schema';

/**
 * What happens when an admin approves or rejects each kind of queue item.
 * The kind names match data/seed/review_queue.json. Modules register their own kinds.
 */
type Payload = { business_id?: string; proposed?: Record<string, unknown>; as?: 'logo' | 'gallery'; url?: string; key?: string; alt?: string };

const payloadOf = (item: QueueItem) => item.payload as Payload;
const MAX_GALLERY = 12;

function businessChange(tx: Tx, item: QueueItem, admin: { id: string | null; role: string }, reason: string, change: (b: Record<string, unknown>) => Json) {
  return applyChange(
    {
      entityType: 'business',
      entityId: item.entityId,
      actor: admin,
      source: 'queue_approval',
      queueItemId: item.id,
      reason,
      change: (before) => {
        if (!before) throw Object.assign(new Error('That business no longer exists'), { statusCode: 409 });
        return change(before);
      },
    },
    tx,
  );
}

export function registerCoreQueueTypes() {
  // A resident asks to be the owner. Approving makes them the verified owner.
  registerQueueType('claim', {
    label: 'Business claim',
    async onApprove(tx, item, admin) {
      if (!item.submittedBy) throw Object.assign(new Error('This claim has no person attached'), { statusCode: 409 });
      const today = new Date().toISOString().slice(0, 10);
      await businessChange(tx, item, admin, 'Claim approved', (b) => ({
        ...b,
        claim: { status: 'verified', owner_user_id: item.submittedBy },
        sources: [...((b.sources as unknown[]) ?? []), { fields: ['ownership'], source: 'verified by an admin against the business registration', as_of: today }],
        last_updated: today,
      }));
      await tx
        .insert(businessRoles)
        .values({ userId: item.submittedBy, businessId: item.entityId, role: 'owner', since: new Date().toISOString().slice(0, 10) })
        .onConflictDoUpdate({ target: [businessRoles.userId, businessRoles.businessId], set: { role: 'owner' } });
    },
    async onReject(tx, item, admin) {
      // Go back to "unclaimed" unless somebody else is still waiting.
      const others = await tx
        .select({ id: reviewQueue.id })
        .from(reviewQueue)
        .where(and(eq(reviewQueue.itemType, 'claim'), eq(reviewQueue.entityId, item.entityId), eq(reviewQueue.status, 'pending'), ne(reviewQueue.id, item.id)));
      if (others.length) return;
      await businessChange(tx, item, admin, 'Claim rejected', (b) => {
        const claim = b.claim as { status?: string } | undefined;
        if (claim?.status !== 'pending') return b as Json;
        return { ...b, claim: { status: 'unclaimed', owner_user_id: null } };
      });
    },
  });

  // The owner asks to take the page off the public site. Nothing happens until an admin approves.
  // Approving hides the page; it never deletes anything, and it can be put back.
  registerQueueType('takedown_request', {
    label: 'Take page down',
    async onApprove(tx, item, admin) {
      const today = new Date().toISOString().slice(0, 10);
      await businessChange(tx, item, admin, 'Page taken off the public site (owner asked)', (b) => ({ ...b, taken_down: true, last_updated: today }));
    },
  });

  // A resident suggests new facts. Approving writes them onto the page.
  registerQueueType('edit', {
    label: 'Suggested change',
    async onApprove(tx, item, admin) {
      const proposed = payloadOf(item).proposed ?? {};
      await businessChange(tx, item, admin, 'Suggestion approved', (b) => applyFields(b, proposed, SOURCE_LABELS.resident));
    },
  });

  // "This looks wrong." Approving means the admin agrees; they then fix the page with the edit form.
  registerQueueType('correction_flag', {
    label: 'Report: something looks wrong',
    async onApprove() {},
  });

  // Someone who isn't the verified owner offers a logo or photo.
  registerQueueType('business_image', {
    label: 'Photo or logo',
    async onApprove(tx, item, admin) {
      const p = payloadOf(item);
      if (!p.url || !p.key) throw Object.assign(new Error('This item has no image'), { statusCode: 409 });
      const today = new Date().toISOString().slice(0, 10);
      await businessChange(tx, item, admin, 'Image approved', (b) => {
        const field = p.as === 'logo' ? 'logo' : 'gallery';
        const sources = [...((b.sources as unknown[]) ?? []), { fields: [field], source: 'resident upload, approved by an admin', as_of: today }];
        if (field === 'logo') return { ...b, logo: { url: p.url, key: p.key }, sources, last_updated: today };
        const gallery = ((b.gallery as unknown[]) ?? []).slice();
        if (gallery.length >= MAX_GALLERY) throw Object.assign(new Error('That page already has the most photos it can show'), { statusCode: 409 });
        return { ...b, gallery: [...gallery, { id: crypto.randomUUID(), url: p.url, key: p.key, alt: p.alt ?? '' }], sources, last_updated: today };
      });
    },
  });

  // A family asks for a listing to come down. Approving removes it (soft delete: an admin can roll it back).
  registerQueueType('removal_request', {
    label: 'Request to remove a listing',
    async onApprove(tx, item, admin) {
      await applyChange(
        { entityType: 'business', entityId: item.entityId, actor: admin, source: 'queue_approval', queueItemId: item.id, reason: 'Removal request approved', change: () => null },
        tx,
      );
    },
  });
}
