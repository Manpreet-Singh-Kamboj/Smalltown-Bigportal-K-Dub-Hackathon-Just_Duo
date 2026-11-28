import { applyChange, type Json, type Tx } from '../../platform/changelog';
import { registerQueueType, type QueueItem } from '../../platform/queue';
import type { PostRecord, ReplyRecord } from './store';

/** What approving or rejecting a board post, or a reported reply, does. */
function change<T>(tx: Tx, entityType: string, item: QueueItem, admin: { id: string | null; role: string }, reason: string, fn: (b: T) => T) {
  return applyChange(
    {
      entityType,
      entityId: item.entityId,
      actor: admin,
      source: 'queue_approval',
      queueItemId: item.id,
      reason,
      change: (before) => {
        if (!before) throw Object.assign(new Error('That item no longer exists'), { statusCode: 409 });
        return fn(before as unknown as T) as unknown as Json;
      },
    },
    tx,
  );
}

export function registerBoardQueueTypes() {
  registerQueueType('board_post', {
    label: 'Community board post',
    async onApprove(tx, item, admin) {
      await change<PostRecord>(tx, 'board_post', item, admin, 'Post approved', (p) => ({ ...p, status: 'approved', holdReason: null }));
    },
    async onReject(tx, item, admin, note) {
      await change<PostRecord>(tx, 'board_post', item, admin, 'Post rejected', (p) => ({ ...p, status: 'rejected', rejectionReason: note?.trim() || 'Not suitable for the board' }));
    },
  });

  // Approve = the report is right and the reply comes down. Reject = the reply stays.
  registerQueueType('reported_reply', {
    label: 'Reported reply',
    async onApprove(tx, item, admin, note) {
      const reasons = (item.payload as { reasons?: Record<string, number> }).reasons ?? {};
      const top = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'reported';
      await change<ReplyRecord>(tx, 'board_reply', item, admin, 'Reported reply removed', (r) => ({ ...r, status: 'removed', removalReason: note?.trim() || top }));
    },
    async onReject(tx, item, admin) {
      await change<ReplyRecord>(tx, 'board_reply', item, admin, 'Report not upheld', (r) => (r.status === 'hidden_pending_review' ? { ...r, status: 'visible' } : r));
    },
  });
}
