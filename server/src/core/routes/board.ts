import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { and, count, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { optional } from '../../config';
import { applyChange } from '../../platform/changelog';
import { getDb } from '../../platform/database';
import { escapeHtml, registerMeta, registerSitemap } from '../../platform/meta';
import { requireResident, requireSignedIn } from '../../platform/http';
import { managerRole } from '../businesses/access';
import { boardPosts, boardReactions, boardReplies, boardReports, businesses, reviewQueue, users } from '../db/schema';
import { POST_KINDS, type PostRecord, type ReplyRecord } from '../board/store';

const publicBase = () => optional('PUBLIC_BASE_URL', 'http://localhost:5173').replace(/\/$/, '');
const fail = (message: string, statusCode: number) => Object.assign(new Error(message), { statusCode });
const idParam = z.object({ id: z.string().max(100) });
const REACTION_KINDS = ['thanks', 'helpful', 'me_too'] as const;

export async function boardRoutes(app: FastifyInstance) {
  const db = getDb();

  async function names(ids: (string | null)[]) {
    const wanted = [...new Set(ids.filter((x): x is string => !!x))];
    if (!wanted.length) return new Map<string, string>();
    const rows = await db.select({ id: users.id, name: users.displayName }).from(users).where(inArray(users.id, wanted));
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  async function businessNames(ids: string[]) {
    if (!ids.length) return new Map<string, string>();
    const rows = await db.select({ id: businesses.id, name: businesses.name }).from(businesses).where(inArray(businesses.id, ids));
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  async function reactionCounts(targetKind: 'post' | 'reply', ids: string[], me: string | null) {
    const out = new Map<string, { counts: Record<string, number>; mine: string[] }>();
    if (!ids.length) return out;
    const rows = await db
      .select({ id: boardReactions.targetId, kind: boardReactions.kind, n: count(), mine: sql<number>`count(*) filter (where ${boardReactions.userId} = ${me ?? '00000000-0000-0000-0000-000000000000'})::int` })
      .from(boardReactions)
      .where(and(eq(boardReactions.targetKind, targetKind), inArray(boardReactions.targetId, ids)))
      .groupBy(boardReactions.targetId, boardReactions.kind);
    for (const r of rows) {
      const e = out.get(r.id) ?? { counts: {}, mine: [] };
      e.counts[r.kind] = r.n;
      if (r.mine > 0) e.mine.push(r.kind);
      out.set(r.id, e);
    }
    return out;
  }

  // The board is public: anyone can read approved posts, newest first. Only signed-in residents can post, reply or react.
  app.get('/api/board', async (req) => {
    const { kind, neighbourhood, q, limit, offset } = z
      .object({
        kind: z.enum(POST_KINDS).optional(),
        neighbourhood: z.string().max(40).optional(),
        q: z.string().trim().max(80).optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
        offset: z.coerce.number().int().min(0).default(0),
      })
      .parse(req.query);
    const where = and(
      eq(boardPosts.status, 'approved'),
      isNull(boardPosts.deletedAt),
      kind ? eq(boardPosts.kind, kind) : undefined,
      neighbourhood ? eq(boardPosts.neighbourhood, neighbourhood) : undefined,
      q ? sql`(${boardPosts.data}->>'title' ilike ${'%' + q.replace(/[\\%_]/g, (c) => `\\${c}`) + '%'} or ${boardPosts.data}->>'body' ilike ${'%' + q.replace(/[\\%_]/g, (c) => `\\${c}`) + '%'})` : undefined,
    );
    const rows = await db.select().from(boardPosts).where(where).orderBy(desc(boardPosts.createdAt)).limit(limit).offset(offset);
    const [{ total }] = await db.select({ total: count() }).from(boardPosts).where(where);
    const ids = rows.map((r) => r.id);
    const replyRows = ids.length
      ? await db.select({ postId: boardReplies.postId, n: count() }).from(boardReplies).where(and(inArray(boardReplies.postId, ids), eq(boardReplies.status, 'visible'))).groupBy(boardReplies.postId)
      : [];
    const replyCount = new Map(replyRows.map((r) => [r.postId, r.n]));
    const who = await names(rows.map((r) => r.authorId));
    const reacts = await reactionCounts('post', ids, req.user?.id ?? null);
    const bizNames = await businessNames(rows.flatMap((r) => ((r.data as PostRecord).postingAs?.kind === 'business' ? [(r.data as PostRecord).postingAs!.id] : [])));

    return {
      total,
      posts: rows.map((r) => {
        const p = r.data as PostRecord;
        return {
          id: r.id,
          kind: p.kind,
          title: p.title,
          body: p.body,
          neighbourhood: p.neighbourhood,
          created: p.created,
          storyUrl: p.storyUrl ?? null,
          author: p.postingAs?.kind === 'business' ? bizNames.get(p.postingAs.id) ?? 'A local business' : (r.authorId && who.get(r.authorId)) || 'A neighbour',
          postedAsBusiness: p.postingAs?.kind === 'business' ? p.postingAs.id : null,
          replies: replyCount.get(r.id) ?? 0,
          reactions: reacts.get(r.id)?.counts ?? {},
        };
      }),
    };
  });

  // Posts an admin has not checked yet. Only signed-in residents see these, and they are marked as unchecked.
  // Posts the admin rejected are never shown here. Your own waiting posts are listed under "mine" instead.
  app.get('/api/board/unchecked', { preHandler: requireSignedIn }, async (req) => {
    const rows = await db
      .select()
      .from(boardPosts)
      .where(and(eq(boardPosts.status, 'pending'), isNull(boardPosts.deletedAt), sql`${boardPosts.authorId} is distinct from ${req.user!.id}`))
      .orderBy(desc(boardPosts.createdAt))
      .limit(20);
    const who = await names(rows.map((r) => r.authorId));
    return {
      posts: rows.map((r) => {
        const p = r.data as PostRecord;
        return { id: r.id, kind: p.kind, title: p.title, body: p.body, neighbourhood: p.neighbourhood, created: p.created, author: (r.authorId && who.get(r.authorId)) || 'A neighbour' };
      }),
    };
  });

  // Your own posts, including ones still waiting or turned down, so you know where they stand.
  app.get('/api/board/mine', { preHandler: requireSignedIn }, async (req) => {
    const rows = await db.select().from(boardPosts).where(and(eq(boardPosts.authorId, req.user!.id), isNull(boardPosts.deletedAt))).orderBy(desc(boardPosts.createdAt)).limit(30);
    return {
      posts: rows.map((r) => {
        const p = r.data as PostRecord;
        return { id: r.id, kind: p.kind, title: p.title, status: p.status, rejectionReason: p.status === 'rejected' ? p.rejectionReason : null, created: p.created };
      }),
    };
  });

  app.get('/api/board/:id', async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const [row] = await db.select().from(boardPosts).where(and(eq(boardPosts.id, id), isNull(boardPosts.deletedAt)));
    if (!row) return reply.code(404).send({ error: 'Post not found' });
    const p = row.data as PostRecord;
    // Approved posts are public. Waiting posts are shown to signed-in residents (marked unchecked). Rejected posts only to their author and admins.
    const mayView = p.status === 'approved' || req.user?.role === 'admin' || (req.user && row.authorId === req.user.id) || (p.status === 'pending' && !!req.user);
    if (!mayView) return reply.code(404).send({ error: 'Post not found' });

    const replyRows = await db.select().from(boardReplies).where(eq(boardReplies.postId, id)).orderBy(boardReplies.createdAt);
    const shown = replyRows.filter((r) => r.status !== 'deleted');
    const who = await names([row.authorId, ...shown.map((r) => r.authorId)]);
    const postReacts = await reactionCounts('post', [id], req.user?.id ?? null);
    const replyReacts = await reactionCounts('reply', shown.map((r) => r.id), req.user?.id ?? null);
    const bizIds = [...(p.postingAs?.kind === 'business' ? [p.postingAs.id] : []), ...shown.flatMap((r) => ((r.data as ReplyRecord).postingAs?.kind === 'business' ? [(r.data as ReplyRecord).postingAs!.id] : []))];
    const biz = await businessNames(bizIds);

    const label = (as: { kind: string; id: string } | null, authorId: string | null) =>
      as?.kind === 'business' ? biz.get(as.id) ?? 'A local business' : (authorId && who.get(authorId)) || 'A neighbour';

    return {
      post: {
        id,
        kind: p.kind,
        title: p.title,
        body: p.body,
        neighbourhood: p.neighbourhood,
        created: p.created,
        storyUrl: p.storyUrl ?? null,
        status: p.status,
        rejectionReason: p.status === 'rejected' ? p.rejectionReason : null,
        author: label(p.postingAs, row.authorId),
        postedAsBusiness: p.postingAs?.kind === 'business' ? p.postingAs.id : null,
        mine: !!req.user && row.authorId === req.user.id,
        reactions: postReacts.get(id) ?? { counts: {}, mine: [] },
      },
      replies: shown.map((r) => {
        const d = r.data as ReplyRecord;
        const hidden = d.status === 'hidden_pending_review';
        const removed = d.status === 'removed';
        return {
          id: r.id,
          parentReplyId: d.parentReplyId,
          depth: d.depth,
          created: d.created,
          author: label(d.postingAs, r.authorId),
          // Hidden and removed replies keep their place in the thread but not their words.
          text: removed ? `[Removed by a moderator${d.removalReason ? `: ${d.removalReason.replace(/_/g, ' ')}` : ''}]` : hidden ? '[Hidden while a moderator looks at it]' : d.text,
          status: d.status,
          mine: !!req.user && r.authorId === req.user.id,
          reactions: replyReacts.get(r.id) ?? { counts: {}, mine: [] },
        };
      }),
    };
  });

  // A post waits in the review queue. It only appears on the board once an admin approves it.
  const newPost = z.object({
    kind: z.enum(POST_KINDS),
    title: z.string().trim().min(3, 'Give your post a short title').max(120),
    body: z.string().trim().min(3, 'Say a little more').max(2000),
    neighbourhood: z.string().regex(/^[a-z-]+$/).max(40).nullish(),
    postAsBusiness: z.string().max(100).nullish(),
    // Only for Local news. Only http(s), so a link can never run code in someone's browser.
    storyUrl: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
      z
        .string()
        .trim()
        .max(500)
        .url('Enter the full web address, starting with https://')
        .refine((u) => /^https?:\/\//i.test(u), 'Only web links (https://) are allowed')
        .nullish(),
    ),
  });
  app.post('/api/board', { preHandler: requireResident }, async (req) => {
    const input = newPost.parse(req.body);
    const [{ n }] = await db.select({ n: count() }).from(boardPosts).where(and(eq(boardPosts.authorId, req.user!.id), eq(boardPosts.status, 'pending'), isNull(boardPosts.deletedAt)));
    if (n >= 3) throw fail('You already have 3 posts waiting for review. Please wait for an admin.', 429);

    let postingAs: PostRecord['postingAs'] = null;
    if (input.postAsBusiness) {
      if (!(await managerRole(req.user, input.postAsBusiness))) throw fail('You can only post as a business you run', 403);
      postingAs = { kind: 'business', id: input.postAsBusiness };
    }
    const id = `post_${randomUUID().slice(0, 8)}`;
    const record: PostRecord = {
      id,
      kind: input.kind,
      title: input.title,
      body: input.body,
      neighbourhood: input.neighbourhood ?? null,
      authorId: req.user!.id,
      postingAs,
      links: [],
      storyUrl: input.kind === 'local_news' ? input.storyUrl ?? null : null,
      created: new Date().toISOString(),
      status: 'pending',
      holdReason: 'new_post',
      rejectionReason: null,
    };
    // An admin's post goes up straight away: admins are the ones who approve posts, so it doesn't wait in the queue.
    // It is still logged in the change history and can be rolled back.
    if (req.user!.role === 'admin') {
      await applyChange({
        entityType: 'board_post', entityId: id, actor: { id: req.user!.id, role: 'admin' }, source: 'admin_post', reason: 'Posted by an admin',
        change: () => ({ ...record, status: 'approved', holdReason: null }) as never,
      });
      return { id, status: 'approved' };
    }
    await db.transaction(async (tx) => {
      const [item] = await tx
        .insert(reviewQueue)
        .values({
          itemType: 'board_post',
          entityType: 'board_post',
          entityId: id,
          payload: { kind: 'board_post', details: `${input.title}: ${input.body.slice(0, 300)}${record.storyUrl ? ` (link: ${record.storyUrl})` : ''}`, post_id: id, submitted: record.created, status: 'pending' },
          submittedBy: req.user!.id,
        })
        .returning();
      await applyChange(
        { entityType: 'board_post', entityId: id, actor: { id: req.user!.id, role: req.user!.role }, source: 'resident_post', queueItemId: item.id, reason: 'New post, waiting for review', change: () => record as never },
        tx,
      );
    });
    return { id, status: 'pending' };
  });

  // Replies show straight away and are moderated afterwards: anyone can report one, and three
  // reports hide it until an admin decides. Posts, which reach the whole town, are checked first.
  const newReply = z.object({ text: z.string().trim().min(1).max(1000), parentReplyId: z.string().max(100).nullish() });
  app.post('/api/board/:id/replies', { preHandler: requireResident }, async (req) => {
    const { id } = idParam.parse(req.params);
    const input = newReply.parse(req.body);
    const [post] = await db.select().from(boardPosts).where(and(eq(boardPosts.id, id), eq(boardPosts.status, 'approved'), isNull(boardPosts.deletedAt)));
    if (!post) throw fail('Post not found', 404);

    const [{ recent }] = await db
      .select({ recent: count() })
      .from(boardReplies)
      .where(and(eq(boardReplies.authorId, req.user!.id), gte(boardReplies.createdAt, new Date(Date.now() - 10 * 60 * 1000))));
    if (recent >= 5) throw fail('You are replying very quickly. Please wait a few minutes.', 429);

    let depth: 1 | 2 = 1;
    if (input.parentReplyId) {
      const [parent] = await db.select().from(boardReplies).where(and(eq(boardReplies.id, input.parentReplyId), eq(boardReplies.postId, id)));
      if (!parent) throw fail('The reply you are answering was not found', 404);
      if ((parent.data as ReplyRecord).depth >= 2) throw fail('Replies go two levels deep. Reply to the first comment instead.', 400);
      depth = 2;
    }
    const replyId = `rep_${randomUUID().slice(0, 8)}`;
    const record: ReplyRecord = {
      id: replyId,
      postId: id,
      parentReplyId: input.parentReplyId ?? null,
      depth,
      authorId: req.user!.id,
      postingAs: null,
      created: new Date().toISOString(),
      text: input.text,
      links: [],
      status: 'visible',
      removalReason: null,
    };
    await applyChange({ entityType: 'board_reply', entityId: replyId, actor: { id: req.user!.id, role: req.user!.role }, source: 'resident_post', reason: 'New reply', change: () => record as never });
    return { id: replyId };
  });

  // Thanks, helpful, me too. Press again to take it back. No dislikes, no reacting to your own words.
  app.post('/api/board/react', { preHandler: requireResident }, async (req) => {
    const { targetKind, targetId, kind } = z
      .object({ targetKind: z.enum(['post', 'reply']), targetId: z.string().max(100), kind: z.enum(REACTION_KINDS) })
      .parse(req.body);
    let authorId: string | null = null;
    if (targetKind === 'post') {
      const [p] = await db.select().from(boardPosts).where(and(eq(boardPosts.id, targetId), eq(boardPosts.status, 'approved')));
      if (!p) throw fail('Post not found', 404);
      if (kind === 'me_too' && p.kind !== 'looking_for') throw fail('"Me too" is only for "looking for" posts', 400);
      authorId = p.authorId;
    } else {
      if (kind === 'me_too') throw fail('"Me too" is only for posts', 400);
      const [r] = await db.select().from(boardReplies).where(and(eq(boardReplies.id, targetId), eq(boardReplies.status, 'visible')));
      if (!r) throw fail('Reply not found', 404);
      authorId = r.authorId;
    }
    if (authorId === req.user!.id) throw fail('You cannot react to your own words', 400);

    const where = and(eq(boardReactions.userId, req.user!.id), eq(boardReactions.targetKind, targetKind), eq(boardReactions.targetId, targetId), eq(boardReactions.kind, kind));
    const [existing] = await db.select({ k: boardReactions.kind }).from(boardReactions).where(where);
    if (existing) await db.delete(boardReactions).where(where);
    else await db.insert(boardReactions).values({ userId: req.user!.id, targetKind, targetId, kind });
    return { on: !existing };
  });

  // Report a reply. One report per person per reply. Three hide it until an admin decides.
  app.post('/api/board/replies/:id/report', { preHandler: requireResident }, async (req) => {
    const { id } = idParam.parse(req.params);
    const { reason } = z.object({ reason: z.enum(['spam', 'off_topic', 'unkind', 'personal_info', 'wrong_info']) }).parse(req.body);
    const [reply] = await db.select().from(boardReplies).where(eq(boardReplies.id, id));
    if (!reply || reply.status === 'deleted') throw fail('Reply not found', 404);
    if (reply.authorId === req.user!.id) throw fail('You cannot report your own reply', 400);

    await db.transaction(async (tx) => {
      const added = await tx.insert(boardReports).values({ replyId: id, reporterId: req.user!.id, reason }).onConflictDoNothing().returning({ id: boardReports.id });
      if (!added.length) throw fail('You already reported this reply', 409);

      const all = await tx.select({ reason: boardReports.reason }).from(boardReports).where(eq(boardReports.replyId, id));
      const reasons: Record<string, number> = {};
      for (const r of all) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
      const d = reply.data as ReplyRecord;
      const payload = { kind: 'reported_reply', reply_id: id, post_id: reply.postId, report_count: all.length, reasons, snapshot: d.text, details: `${all.length} report${all.length === 1 ? '' : 's'}.`, status: 'pending' };

      const [open] = await tx.select().from(reviewQueue).where(and(eq(reviewQueue.itemType, 'reported_reply'), eq(reviewQueue.entityId, id), eq(reviewQueue.status, 'pending')));
      let queueItemId = open?.id;
      if (open) await tx.update(reviewQueue).set({ payload }).where(eq(reviewQueue.id, open.id));
      else {
        const [item] = await tx.insert(reviewQueue).values({ itemType: 'reported_reply', entityType: 'reply', entityId: id, payload, submittedBy: req.user!.id }).returning();
        queueItemId = item.id;
      }
      if (all.length >= 3 && d.status === 'visible')
        await applyChange(
          { entityType: 'board_reply', entityId: id, actor: { id: null, role: 'system' }, source: 'auto_hold', queueItemId, reason: 'Three reports', change: (b) => ({ ...(b as object), status: 'hidden_pending_review' }) as never },
          tx,
        );
    });
    return { ok: true };
  });
  registerSitemap(async () => {
    const rows = await db.select({ id: boardPosts.id }).from(boardPosts).where(and(eq(boardPosts.status, 'approved'), isNull(boardPosts.deletedAt))).orderBy(desc(boardPosts.createdAt)).limit(500);
    return rows.map((r) => `/board/${r.id}`);
  });

  // Link previews and structured data for a post, written into the page by the server.
  registerMeta('/board/:id', async ({ id }) => {
    const [row] = await db.select().from(boardPosts).where(and(eq(boardPosts.id, id), eq(boardPosts.status, 'approved'), isNull(boardPosts.deletedAt)));
    if (!row) return null;
    const p = row.data as PostRecord;
    const url = `${publicBase()}/board/${id}`;
    return {
      title: `${p.title} | Fergie community board`,
      description: p.body.slice(0, 200),
      canonicalUrl: url,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'DiscussionForumPosting',
        '@id': url,
        headline: p.title,
        text: p.body,
        datePublished: p.created,
        url,
      },
      bodyHtml: `<main><article><h1>${escapeHtml(p.title)}</h1><p>${escapeHtml(p.body)}</p><p>Posted ${escapeHtml(p.created.slice(0, 10))}</p></article><p><a href="${escapeHtml(`${publicBase()}/board`)}">Back to the community board</a></p></main>`,
    };
  });

  // The board page: the newest approved posts as plain HTML, so a crawler or AI assistant that runs
  // no JavaScript can read them. No author names are included.
  registerMeta('/board', async () => {
    const rows = await db.select().from(boardPosts).where(and(eq(boardPosts.status, 'approved'), isNull(boardPosts.deletedAt))).orderBy(desc(boardPosts.createdAt)).limit(20);
    const items = rows.map((r) => {
      const p = r.data as PostRecord;
      return `<li><h2><a href="${escapeHtml(`${publicBase()}/board/${r.id}`)}">${escapeHtml(p.title)}</a></h2><p>${escapeHtml(p.body.slice(0, 400))}</p><p>${escapeHtml(String(p.kind))}, ${escapeHtml(p.created.slice(0, 10))}</p></li>`;
    });
    return {
      title: 'Community board | Fergie',
      description: 'Notices from Fergie residents: lost and found, borrowing, events and local help. Every post is checked by an admin.',
      canonicalUrl: `${publicBase()}/board`,
      bodyHtml: `<main><h1>Fergie community board</h1><p>The newest ${rows.length} approved posts.</p><ul>${items.join('')}</ul></main>`,
    };
  });
}
