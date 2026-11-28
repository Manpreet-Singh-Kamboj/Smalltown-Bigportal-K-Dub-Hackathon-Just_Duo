import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../app';

/** Checks for the three bounty features. These read the real database, read-only. */
let app: FastifyInstance;
beforeAll(async () => { app = await buildApp(); await app.ready(); }, 60_000);
afterAll(async () => { await app.close(); });

const mcp = async (method: string, params?: unknown) => {
  const res = await app.inject({
    method: 'POST', url: '/mcp',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    payload: { jsonrpc: '2.0', id: 1, method, params },
  });
  return JSON.parse(res.body);
};
const call = async (name: string, args: Record<string, unknown> = {}) => (await mcp('tools/call', { name, arguments: args })).result.content[0].text as string;

// Business-page JSON-LD and HTML are tested in core/businesses/jsonld.test.ts.
describe('Lighthouse Keeper: pages machines can read', () => {
  it('robots.txt points at the sitemap and hides the API', async () => {
    const body = (await app.inject({ url: '/robots.txt' })).body;
    expect(body).toContain('Sitemap:');
    expect(body).toContain('Disallow: /api/');
  });
  it('sitemap lists business pages', async () => {
    const body = (await app.inject({ url: '/sitemap.xml' })).body;
    expect(body).toContain('/business/bannock-bakehouse');
  });
  it('llms.txt mentions the MCP address', async () => {
    expect((await app.inject({ url: '/llms.txt' })).body).toContain('/mcp');
  });
});

describe('Teach the Town to Fish: the MCP server', () => {
  it('offers only read-only lookups', async () => {
    const names = (await mcp('tools/list')).result.tools.map((t: { name: string }) => t.name).sort();
    expect(names).toEqual(['community_board', 'get_business', 'list_categories', 'search_businesses', 'whats_on']);
  });
  it('finds a business by name', async () => {
    expect(await call('search_businesses', { query: 'bannock' })).toContain('Bannock Bakehouse');
  });
  it('does not leak owner or claim details', async () => {
    const text = await call('get_business', { id: 'bannock-bakehouse' });
    expect(text).not.toMatch(/owner_user_id|u_demo|claim|registration/i);
  });
  it('says so for an unknown business', async () => {
    expect(await call('get_business', { id: 'no-such-place' })).toContain('No business');
  });
  it('rejects GET (no sessions are kept)', async () => {
    expect((await app.inject({ method: 'GET', url: '/mcp' })).statusCode).toBe(405);
  });
});

describe('Corkboard: QR codes', () => {
  it('makes an SVG for one of our own pages', async () => {
    const res = await app.inject({ url: '/api/qr.svg?path=/business/bannock-bakehouse' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('image/svg+xml');
    expect(res.body).toContain('<svg');
  });
  it.each(['/evil', '/business/../admin', 'https://example.com', '/business/a/b', '/admin'])('refuses %s', async (path) => {
    expect((await app.inject({ url: `/api/qr.svg?path=${encodeURIComponent(path)}` })).statusCode).toBe(400);
  });
});
