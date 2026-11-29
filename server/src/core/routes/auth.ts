import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import { AuthError } from '../../platform/auth/types';
import { login, logout, register, requestPasswordReset, resetPassword } from '../../platform/auth/auth';
import { SESSION_COOKIE } from '../../platform/http';
import { captchaConfig, verifyHuman } from '../../platform/captcha/captcha';
import { isProd, optional } from '../../config';

const credentials = z.object({
  email: z.string().email().max(200).transform((e) => e.toLowerCase()),
  password: z.string().min(8).max(200),
});
export const RESIDENT_TYPES = ['year_round', 'seasonal', 'nearby', 'visitor'] as const;
const registration = credentials.extend({
  displayName: z.string().trim().min(1).max(80),
  residentType: z.enum(RESIDENT_TYPES).optional(),
  // A checkbox sends "on". The policy text itself is still to be written (see /privacy).
  acceptPrivacy: z.union([z.literal(true), z.literal('on')], { errorMap: () => ({ message: 'Please accept the privacy policy to create an account' }) }),
  captchaToken: z.string().max(4000).optional(),
});

// One-click demo accounts from data/seed/users.json. They are created by the seed script.
const DEMO: Record<string, string> = {
  admin: 'demo.admin@example.com',
  resident: 'demo.resident@example.com',
  owner: 'demo.owner@example.com',
};
const DEMO_EMAILS = new Set(Object.values(DEMO));

// A small limit on reset requests (per address and per visitor), so the form cannot be used to flood someone's inbox.
const asked = new Map<string, number[]>();
function tooMany(key: string, max: number) {
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const recent = (asked.get(key) ?? []).filter((t) => t > hourAgo);
  recent.push(Date.now());
  asked.set(key, recent);
  return recent.length > max;
}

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
  // What the sign-up page needs to show the "verify you are human" widget (null when it is off).
  app.get('/api/auth/config', async () => ({ captcha: captchaConfig() }));

  app.post('/api/auth/register', async (req, reply) => {
    const body = registration.parse(req.body);
    if (!(await verifyHuman(body.captchaToken, req.ip))) throw new AuthError('Please complete the "verify you are human" check and try again', 400);
    const profile: Record<string, unknown> = { privacy_accepted_at: new Date().toISOString() };
    if (body.residentType) profile.resident_type = body.residentType;
    await register(body.email, body.password, body.displayName, profile);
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

  // Forgot password. The answer is always the same, whether or not the email has an account.
  app.post('/api/auth/forgot', async (req) => {
    const { email } = z.object({ email: z.string().email().max(200).transform((e) => e.toLowerCase()) }).parse(req.body);
    const sameAnswer = { ok: true, message: 'If that email has an account here, we have sent it a link to choose a new password. It can take a few minutes. Check your spam folder too.' };
    // The demo accounts have fixed passwords for the one-click buttons, so they cannot be reset.
    if (DEMO_EMAILS.has(email) || tooMany(`email:${email}`, 5) || tooMany(`ip:${req.ip}`, 10)) return sameAnswer;
    await requestPasswordReset(email, `${optional('PUBLIC_BASE_URL', 'http://localhost:5173').replace(/\/$/, '')}/reset-password`).catch(() => {});
    return sameAnswer;
  });

  // The page behind the emailed link sends the token it was given and a new password.
  app.post('/api/auth/reset', async (req) => {
    const { token, password } = z.object({ token: z.string().min(20).max(4000), password: z.string().min(8).max(200) }).parse(req.body);
    await resetPassword(token, password);
    return { ok: true };
  });

  app.get('/api/auth/session', async (req) => ({ user: req.user }));

  app.post('/api/auth/logout', async (req, reply) => {
    await logout(req.cookies[SESSION_COOKIE]);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });
}
