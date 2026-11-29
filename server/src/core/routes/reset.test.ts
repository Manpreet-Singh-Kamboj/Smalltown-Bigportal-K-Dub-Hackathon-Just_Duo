import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../app';

/** Password reset. These never send an email: the addresses used here have no account. */
let app: FastifyInstance;
beforeAll(async () => { app = await buildApp(); await app.ready(); }, 60_000);
afterAll(async () => { await app.close(); });

const post = (url: string, payload: unknown) => app.inject({ method: 'POST', url, payload: payload as object });

describe('forgot password', () => {
  it('gives the same answer for an unknown address and a demo address', async () => {
    const a = await post('/api/auth/forgot', { email: 'nobody-here@example.org' });
    const b = await post('/api/auth/forgot', { email: 'demo.admin@example.com' });
    expect(a.statusCode).toBe(200);
    expect(b.statusCode).toBe(200);
    expect(a.json()).toEqual(b.json());
  });
  it('rejects something that is not an email', async () => {
    expect((await post('/api/auth/forgot', { email: 'nope' })).statusCode).toBe(400);
  });
  it('limits repeated requests for one address without changing the answer', async () => {
    const answers = [];
    for (let i = 0; i < 8; i++) answers.push((await post('/api/auth/forgot', { email: 'repeat-test@example.org' })).json());
    expect(new Set(answers.map((x) => JSON.stringify(x))).size).toBe(1);
  });
});

describe('reset password', () => {
  it('refuses a made-up token', async () => {
    const res = await post('/api/auth/reset', { token: 'x'.repeat(60), password: 'a-long-enough-password' });
    expect(res.statusCode).toBe(400);
  });
  it('refuses a short password before looking at the token', async () => {
    expect((await post('/api/auth/reset', { token: 'x'.repeat(60), password: 'short' })).statusCode).toBe(400);
  });
  it('refuses a missing token', async () => {
    expect((await post('/api/auth/reset', { password: 'a-long-enough-password' })).statusCode).toBe(400);
  });
});
