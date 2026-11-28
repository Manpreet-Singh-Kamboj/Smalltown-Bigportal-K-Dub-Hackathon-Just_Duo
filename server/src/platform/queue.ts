import type { reviewQueue } from '../core/db/schema';
import type { Actor, Tx } from './changelog';

/**
 * The admin review queue is core (C5). Core and modules each register the item types they
 * submit; the queue calls the handler when an admin approves or rejects.
 */
export type QueueItem = typeof reviewQueue.$inferSelect;

export interface QueueTypeHandler {
  /** Shown to the admin, e.g. "Business claim". */
  label: string;
  /** Apply the change. Use applyChange(..., tx) so it is logged in the same transaction. */
  onApprove(tx: Tx, item: QueueItem, admin: Actor, note?: string): Promise<void>;
  onReject?(tx: Tx, item: QueueItem, admin: Actor, note?: string): Promise<void>;
}

const types = new Map<string, QueueTypeHandler>();

export function registerQueueType(itemType: string, handler: QueueTypeHandler) {
  types.set(itemType, handler);
}

export function getQueueType(itemType: string) {
  return types.get(itemType);
}

export function queueTypeLabels() {
  return Object.fromEntries([...types].map(([k, v]) => [k, v.label]));
}
