import fs from 'node:fs';
import path from 'node:path';
import { and, eq } from 'drizzle-orm';
import { ROOT_DIR } from '../config';
import { closeDb, getDb } from '../platform/database';
import { applyChange } from '../platform/changelog';
import { registerBoardEntities, type PostRecord, type ReplyRecord } from '../core/board/store';
import { boardPosts, boardReactions, boardReplies, boardReports, reviewQueue, users } from '../core/db/schema';

/**
 * Loads the community board from data/seed: posts, replies, reactions and reports.
 * Posts and replies go through applyChange so every one has a first changelog entry.
 * Safe to run again: it only adds what is missing. Pending posts get a review-queue item.
 */
const read = <T>(file: string) => JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'data/seed', file), 'utf8')) as T;

interface SeedPost { id: string; author_user_id: string; posting_as: { kind: 'business' | 'group'; id: string } | null; kind: string; title: string; body: string; neighbourhood: string | null; links: unknown[]; created: string; status: PostRecord['status']; hold_reason: string | null; rejection_reason: string | null }
interface SeedReply { id: string; post_id: string; parent_reply_id: string | null; depth: 1 | 2; author_user_id: string; posting_as: ReplyRecord['postingAs']; created: string; text: string; links: unknown[]; status: ReplyRecord['status']; removal_reason: string | null }
interface SeedReaction { user_id: string; target_kind: string; target_id: string; kind: string; created: string }
interface SeedReport { target_id: string; reporter_user_id: string; reason: string; created: string }

registerBoardEntities();
const db = getDb();
const idBySeed = new Map((await db.select({ id: users.id, seedId: users.seedId }).from(users)).map((u) => [u.seedId, u.id]));
const uid = (seed: string | null | undefined) => (seed ? idBySeed.get(seed) ?? null : null);

/** Run async jobs a few at a time so the import finishes in a reasonable time. */
async function inBatches<T>(items: T[], size: number, job: (item: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(job));
}

// Posts
const have = new Set((await db.select({ id: boardPosts.id }).from(boardPosts)).map((p) => p.id));
const posts = read<SeedPost[]>('board_posts.json').filter((p) => !have.has(p.id));
await inBatches(posts, 8, async (p) => {
  const record: PostRecord = {
    id: p.id, kind: p.kind, title: p.title, body: p.body, neighbourhood: p.neighbourhood,
    authorId: uid(p.author_user_id), postingAs: p.posting_as, links: p.links, created: p.created,
    status: p.status, holdReason: p.hold_reason, rejectionReason: p.rejection_reason,
  };
  await applyChange({ entityType: 'board_post', entityId: p.id, actor: { id: null, role: 'system' }, source: 'import', reason: 'Fergie seed data', change: () => record as never });
});
console.log(`board posts: ${posts.length} added`);

// Pending posts wait in the review queue like any new post.
for (const p of read<SeedPost[]>('board_posts.json').filter((x) => x.status === 'pending')) {
  const [exists] = await db.select({ id: reviewQueue.id }).from(reviewQueue).where(and(eq(reviewQueue.itemType, 'board_post'), eq(reviewQueue.entityId, p.id)));
  if (exists) continue;
  await db.insert(reviewQueue).values({
    itemType: 'board_post', entityType: 'board_post', entityId: p.id,
    payload: { kind: 'board_post', details: `${p.title}: ${p.body.slice(0, 300)}`, post_id: p.id, hold_reason: p.hold_reason, status: 'pending' },
    submittedBy: uid(p.author_user_id) ?? undefined, createdAt: new Date(p.created),
  });
}

// Replies
const haveReplies = new Set((await db.select({ id: boardReplies.id }).from(boardReplies)).map((r) => r.id));
const replies = read<SeedReply[]>('replies.json').filter((r) => !haveReplies.has(r.id));
// Parents before children, so the foreign keys are happy either way.
replies.sort((a, b) => a.depth - b.depth);
await inBatches(replies, 8, async (r) => {
  const record: ReplyRecord = {
    id: r.id, postId: r.post_id, parentReplyId: r.parent_reply_id, depth: r.depth, authorId: uid(r.author_user_id),
    postingAs: r.posting_as, created: r.created, text: r.text, links: r.links, status: r.status, removalReason: r.removal_reason,
  };
  await applyChange({ entityType: 'board_reply', entityId: r.id, actor: { id: null, role: 'system' }, source: 'import', reason: 'Fergie seed data', change: () => record as never });
});
console.log(`board replies: ${replies.length} added`);

// Reactions and reports are counters and records, not content, so they load in bulk.
const reactions = read<SeedReaction[]>('reactions.json').flatMap((r) => {
  const userId = uid(r.user_id);
  return userId && (r.target_kind === 'post' || r.target_kind === 'reply') ? [{ userId, targetKind: r.target_kind, targetId: r.target_id, kind: r.kind, createdAt: new Date(r.created) }] : [];
});
for (let i = 0; i < reactions.length; i += 500) await db.insert(boardReactions).values(reactions.slice(i, i + 500)).onConflictDoNothing();
console.log(`board reactions: ${reactions.length}`);

const reports = read<SeedReport[]>('reports.json').flatMap((r) => {
  const reporterId = uid(r.reporter_user_id);
  return reporterId ? [{ replyId: r.target_id, reporterId, reason: r.reason, createdAt: new Date(r.created) }] : [];
});
if (reports.length) await db.insert(boardReports).values(reports).onConflictDoNothing();
console.log(`board reports: ${reports.length}`);

await closeDb();
