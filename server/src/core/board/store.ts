import { and, eq, isNull } from 'drizzle-orm';
import { registerEntity, type Json } from '../../platform/changelog';
import { boardPosts, boardReplies } from '../db/schema';

export interface PostRecord {
  id: string;
  kind: string;
  title: string;
  body: string;
  neighbourhood: string | null;
  authorId: string | null;
  postingAs: { kind: 'business' | 'group'; id: string } | null;
  links: unknown[];
  created: string;
  status: 'pending' | 'approved' | 'rejected';
  holdReason: string | null;
  rejectionReason: string | null;
}

export interface ReplyRecord {
  id: string;
  postId: string;
  parentReplyId: string | null;
  depth: 1 | 2;
  authorId: string | null;
  postingAs: { kind: 'business' | 'group'; id: string } | null;
  created: string;
  text: string;
  links: unknown[];
  status: 'visible' | 'hidden_pending_review' | 'removed' | 'deleted';
  removalReason: string | null;
}

export const POST_KINDS = ['lost_found', 'road_closure', 'looking_for', 'help_offered', 'event', 'general'] as const;

/** Teaches the changelog how to load, save and soft-delete board posts and replies. */
export function registerBoardEntities() {
  registerEntity('board_post', {
    async load(tx, id) {
      const [row] = await tx.select({ data: boardPosts.data }).from(boardPosts).where(and(eq(boardPosts.id, id), isNull(boardPosts.deletedAt)));
      return (row?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      if (value === null) {
        await tx.update(boardPosts).set({ deletedAt: new Date() }).where(eq(boardPosts.id, id));
        return;
      }
      const p = value as unknown as PostRecord;
      const row = { kind: p.kind, status: p.status, neighbourhood: p.neighbourhood, authorId: p.authorId, createdAt: new Date(p.created), data: value, deletedAt: null };
      await tx.insert(boardPosts).values({ id, ...row }).onConflictDoUpdate({ target: boardPosts.id, set: row });
    },
  });

  registerEntity('board_reply', {
    async load(tx, id) {
      const [row] = await tx.select({ data: boardReplies.data }).from(boardReplies).where(eq(boardReplies.id, id));
      return (row?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      if (value === null) {
        await tx.update(boardReplies).set({ status: 'deleted' }).where(eq(boardReplies.id, id));
        return;
      }
      const r = value as unknown as ReplyRecord;
      const row = { postId: r.postId, status: r.status, authorId: r.authorId, createdAt: new Date(r.created), data: value };
      await tx.insert(boardReplies).values({ id, ...row }).onConflictDoUpdate({ target: boardReplies.id, set: row });
    },
  });
}
