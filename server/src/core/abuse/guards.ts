import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { and, count, eq, gt } from 'drizzle-orm';
import { getDb } from '../../platform/database';
import { reviewQueue } from '../db/schema';
import { blockForSpam } from './block';

/**
 * Two guards against abuse, both checked on the server for every request.
 *
 * 1. Rate limit per IP address (in memory). It stops one machine from flooding the API or
 *    hammering sign-in and sign-up. It does NOT stop a large DDoS: that has to be absorbed in front
 *    of the app (Cloudflare or the host's proxy). See submission/SUBMISSION.md.
 *
 * 2. Spam block per account. Someone who sends more than SPAM_LIMIT review requests in an hour is
 *    blocked: their waiting requests are removed and they can't send anything else until an admin
 *    unblocks them.
 */

const MINUTE = 60 * 1000;
const RULES: { name: string; match: (req: FastifyRequest) => boolean; max: number; windowMs: number }[] = [
  // Generous, because many people in a library or at an event can share one IP address.
  { name: 'api', match: (r) => r.url.startsWith('/api/'), max: 600, windowMs: MINUTE },
  { name: 'write', match: (r) => r.url.startsWith('/api/') && r.url !== '/api/track' && r.method !== 'GET' && r.method !== 'HEAD', max: 120, windowMs: MINUTE },
  { name: 'login', match: (r) => r.method === 'POST' && (r.url === '/api/auth/login' || r.url === '/api/auth/demo'), max: 60, windowMs: 10 * MINUTE },
  { name: 'signup', match: (r) => r.method === 'POST' && r.url === '/api/auth/register', max: 20, windowMs: 60 * MINUTE },
];

const hits = new Map<string, { n: number; resetAt: number }>();

/** True if this request goes over the limit. Fixed window: simple and good enough for one server. */
export function overLimit(key: string, max: number, windowMs: number, now = Date.now()) {
  const h = hits.get(key);
  if (!h || h.resetAt <= now) {
    hits.set(key, { n: 1, resetAt: now + windowMs });
    return 0;
  }
  h.n++;
  return h.n > max ? Math.ceil((h.resetAt - now) / 1000) : 0;
}

// Forget old windows so the map doesn't grow forever.
setInterval(() => {
  const now = Date.now();
  for (const [k, h] of hits) if (h.resetAt <= now) hits.delete(k);
}, MINUTE).unref();

export const SPAM_LIMIT = 35;
const BLOCKED_MESSAGE = 'Your account has been blocked from sending requests because too many were sent. You can still read the site. Please contact the town office if this is a mistake.';

const isWrite = (req: FastifyRequest) => req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
// A blocked person can still sign in, sign out and reset their password. Page-view tracking isn't a
// request to anyone, and skipping it here saves a database query on every page view.
const alwaysAllowed = (url: string) => url.startsWith('/api/auth/') || url === '/api/track';

/** Call on the root app, before installAuth, so a flood is refused before any database work. */
export function installRateLimit(app: FastifyInstance) {
  app.addHook('onRequest', async (req: FastifyRequest, reply: FastifyReply) => {
    for (const rule of RULES) {
      if (!rule.match(req)) continue;
      const wait = overLimit(`${rule.name}:${req.ip}`, rule.max, rule.windowMs);
      if (wait) return reply.code(429).header('retry-after', String(wait)).send({ error: `Too many requests. Please wait ${wait > 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`} and try again.` });
    }
  });
}

/** Call on the root app, after installAuth, so req.user is known. */
export function installSpamGuard(app: FastifyInstance) {
  app.addHook('preHandler', async (req: FastifyRequest, reply: FastifyReply) => {
    const user = req.user;
    if (!user || user.role === 'admin' || !isWrite(req) || !req.url.startsWith('/api/') || alwaysAllowed(req.url)) return;
    if (user.blocked) return reply.code(403).send({ error: BLOCKED_MESSAGE });

    const hourAgo = new Date(Date.now() - 60 * MINUTE);
    const [{ n }] = await getDb()
      .select({ n: count() })
      .from(reviewQueue)
      .where(and(eq(reviewQueue.submittedBy, user.id), gt(reviewQueue.createdAt, hourAgo)));
    if (n >= SPAM_LIMIT) {
      await blockForSpam(user.id, { id: null, role: 'system' }, `Sent ${n} review requests in one hour (the limit is ${SPAM_LIMIT})`);
      req.log.warn({ userId: user.id, requests: n }, 'account blocked for spam');
      return reply.code(403).send({ error: BLOCKED_MESSAGE });
    }
  });
}
