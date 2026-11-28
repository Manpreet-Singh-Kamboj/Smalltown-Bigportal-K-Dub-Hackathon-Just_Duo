import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import { AuthError } from '../../platform/auth/types';
import { login, logout, register } from '../../platform/auth/auth';
import { SESSION_COOKIE } from '../../platform/http';
import { isProd, optional } from '../../config';

const credentials = z.object({
  email: z.string().email().max(200).transform((e) => e.toLowerCase()),
  password: z.string().min(8).max(200),
});
export const RESIDENT_TYPES = ['year_round', 'seasonal', 'nearby', 'visitor'] as const;
const registration = credentials.extend({ displayName: z.string().trim().min(1).max(80), residentType: z.enum(RESIDENT_TYPES).optional() });

// One-click demo accounts from data/seed/users.json. They are created by the seed script.
const DEMO: Record<string, string> = {
  admin: 'demo.admin@example.com',
  resident: 'demo.resident@example.com',
  owner: 'demo.owner@example.com',
};

function setSession(reply: FastifyReply, token: string, expiresIn: number) {
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd(),
    path: '/',
    maxAge: expiresIn,
  });
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/api/auth/register', async (req, reply) => {
    const body = registration.parse(req.body);
    await register(body.email, body.password, body.displayName, body.residentType ?? null);
    const session = await login(body.email, body.password);
    setSession(reply, session.token, session.expiresIn);
    return { user: session.user };
  });

  app.post('/api/auth/login', async (req, reply) => {
    const body = credentials.parse(req.body);
    const session = await login(body.email, body.password);
    setSession(reply, session.token, session.expiresIn);
    return { user: session.user };
  });

  // The login page's one-click buttons. Same path as a normal login, with the demo password.
  app.post('/api/auth/demo', async (req, reply) => {
    const { role } = z.object({ role: z.enum(['admin', 'resident', 'owner']) }).parse(req.body);
    const password = optional('DEMO_PASSWORD');
    if (!password) throw new AuthError('Demo logins are not configured', 503);
    const session = await login(DEMO[role], password);
    setSession(reply, session.token, session.expiresIn);
    return { user: session.user };
  });

  app.get('/api/auth/session', async (req) => ({ user: req.user }));

  app.post('/api/auth/logout', async (req, reply) => {
    await logout(req.cookies[SESSION_COOKIE]);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });
}
