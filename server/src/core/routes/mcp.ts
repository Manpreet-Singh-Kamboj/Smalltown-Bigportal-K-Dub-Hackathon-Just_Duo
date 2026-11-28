import type { FastifyInstance } from 'fastify';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { optional } from '../../config';

/**
 * Fergie as an MCP server, so people can ask their own AI tools about the town.
 *
 * Read-only and public-only. Every tool calls the same public API the website uses, with no
 * login, so an AI tool sees exactly what an anonymous visitor sees: no private details, no
 * pending posts, no taken-down pages, and nothing it could use to change anything.
 */
export async function mcpRoutes(app: FastifyInstance) {
  const base = () => optional('PUBLIC_BASE_URL', 'http://localhost:5173').replace(/\/$/, '');

  /** Calls our own public API with no cookies. */
  async function pub(url: string) {
    const res = await app.inject({ method: 'GET', url });
    if (res.statusCode >= 400) return null;
    return res.json() as Record<string, any>;
  }
  const text = (data: unknown) => ({ content: [{ type: 'text' as const, text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }] });

  function buildServer() {
    const server = new McpServer({ name: 'fergie-town-portal', version: '1.0.0' });

    server.tool(
      'search_businesses',
      'Search the shops, services and makers of Fergie. Use open_now to see only places open right now.',
      { query: z.string().max(100).optional(), category: z.string().max(50).optional(), open_now: z.boolean().optional(), limit: z.number().int().min(1).max(20).default(10) },
      async ({ query, category, open_now, limit }) => {
        const p = new URLSearchParams({ limit: String(limit) });
        if (query) p.set('q', query);
        if (category) p.set('category', category);
        if (open_now) p.set('open', '1');
        const d = await pub(`/api/businesses?${p}`);
        if (!d) return text('Search is not available right now.');
        return text({
          total: d.total,
          businesses: d.businesses.map((b: any) => ({ id: b.id, name: b.name, category: b.category, description: b.description, street: b.street, phone: b.phone, open_now: b.now?.open ?? null, status: b.now?.label ?? null, page: `${base()}/business/${b.id}` })),
        });
      },
    );

    server.tool(
      'get_business',
      'Everything public about one business: what it does, where it is, when it is open, and its deals. Use an id from search_businesses.',
      { id: z.string().max(100) },
      async ({ id }) => {
        const d = await pub(`/api/businesses/${encodeURIComponent(id)}`);
        if (!d) return text('No business with that id.');
        const { business: b } = d;
        return text({
          name: b.name, category: b.category, description: b.description, address: b.address, phone: b.phone, website: b.website,
          hours: b.hours, open_now: d.now, deals: b.deals, last_updated: b.last_updated, page: `${base()}/business/${b.id}`,
        });
      },
    );

    server.tool('list_categories', 'The kinds of business in Fergie, with how many of each.', {}, async () => {
      const d = await pub('/api/categories');
      return text(d?.categories ?? []);
    });

    server.tool(
      'whats_on',
      'Events and community experiences coming up in Fergie, soonest first.',
      { this_weekend_only: z.boolean().default(false), limit: z.number().int().min(1).max(30).default(10) },
      async ({ this_weekend_only, limit }) => {
        const d = await pub(`/api/m/weekend-events/events?scope=${this_weekend_only ? 'weekend' : 'upcoming'}&limit=${limit}`);
        if (!d) return text('The events list is not switched on for this town.');
        const all = [...d.events, ...d.elsewhere].sort((a: any, b: any) => a.startsAt.localeCompare(b.startsAt)).slice(0, limit);
        return text(all.map((e: any) => ({ title: e.title, kind: e.type ?? e.kind, starts: e.startsAt, ends: e.endsAt, where: e.where, free: e.free ?? e.is_free ?? null, summary: e.summary, page: `${base()}${e.link ?? `/events/${e.id}`}` })));
      },
    );

    server.tool(
      'community_board',
      'Recent posts on the Fergie community board that an admin has approved. Posts are shown without author names.',
      { limit: z.number().int().min(1).max(20).default(10) },
      async ({ limit }) => {
        const d = await pub(`/api/board?limit=${limit}`);
        const posts = (d?.posts ?? d?.items ?? []).slice(0, limit) // signed-out, so the board only returns approved posts;
        return text(posts.map((p: any) => ({ kind: p.kind, title: p.title, body: p.body, posted: p.created, page: `${base()}/board/${p.id}` })));
      },
    );

    return server;
  }

  // Stateless: a fresh server for every request, nothing is remembered between calls.
  app.post('/mcp', async (req, reply) => {
    const server = buildServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    reply.hijack();
    reply.raw.on('close', () => { void transport.close(); void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req.raw, reply.raw, req.body);
  });

  const notAllowed = async (_req: unknown, reply: { code: (n: number) => { send: (b: unknown) => unknown } }) =>
    reply.code(405).send({ jsonrpc: '2.0', error: { code: -32000, message: 'Use POST. This server keeps no sessions.' }, id: null });
  app.get('/mcp', notAllowed);
  app.delete('/mcp', notAllowed);
}
