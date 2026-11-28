import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { currentUser } from './auth/auth';
import type { AuthedUser } from './auth/types';

declare module 'fastify' {
  interface FastifyRequest {
    user: AuthedUser | null;
  }
}

export const SESSION_COOKIE = 'fergie_session';

/** Call once on the root app (not via register) so every route and module sees req.user. */
export function installAuth(app: FastifyInstance) {
  app.decorateRequest('user', null);
  app.addHook('onRequest', async (req) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) return;
    try {
      req.user = await currentUser(token);
    } catch (err) {
      req.log.error({ err }, 'could not resolve session');
      req.user = null;
    }
  });
}

/** Route guard, checked on the server. Use as { preHandler: requireRole('admin') }. */
export function requireRole(...roles: AuthedUser['role'][]) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    if (!req.user) return reply.code(401).send({ error: 'Sign in required' });
    if (!roles.includes(req.user.role)) return reply.code(403).send({ error: 'Not allowed' });
  };
}

export const requireSignedIn = async (req: FastifyRequest, reply: FastifyReply) => {
  if (!req.user) return reply.code(401).send({ error: 'Sign in required' });
};

/**
 * Posting to the community board is for people who live in or near town.
 * Someone who said "I'm just visiting" on their profile can read but not post.
 * (It is their own word: we do not check where anyone lives.)
 */
export async function requireResident(req: FastifyRequest, reply: FastifyReply) {
  if (!req.user) return reply.code(401).send({ error: 'Please sign in' });
  if (req.user.residentType === 'visitor')
    return reply.code(403).send({ error: "Your profile says you're visiting. Posting is for people who live in or near Fergie. You can change this on your profile." });
}
