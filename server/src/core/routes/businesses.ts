import type { FastifyInstance } from 'fastify';
import { and, asc, eq, ilike, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../../platform/database';
import { escapeHtml, registerMeta, registerSitemap } from '../../platform/meta';
import { optional } from '../../config';
import { businessRoles, businesses, categories, users } from '../db/schema';
import { openStatus } from '../businesses/hours';
import { managerRole } from '../businesses/access';
import { businessBodyHtml, businessJsonLd } from '../businesses/jsonld';
import type { BusinessRecord } from '../businesses/store';

/** Pages the owner took down are left out of every public list. */
const shown = sql`(${businesses.data}->>'taken_down') is distinct from 'true'`;
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const publicBase = () => optional('PUBLIC_BASE_URL', 'http://localhost:5173').replace(/\/$/, '');

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(50).optional(),
  open: z.enum(['1']).optional(),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  offset: z.coerce.number().int().min(0).default(0),
});

/** What the list view needs; the whole record is only sent for a single business. */
function summary(b: BusinessRecord) {
  const address = b.address as { street?: string; neighbourhood?: string } | undefined;
  return {
    id: b.id,
    name: b.name,
    category: b.category,
    subcategory: b.subcategory ?? null,
    description: b.description ?? null,
    neighbourhood: address?.neighbourhood ?? null,
    street: address?.street ?? null,
    phone: (b.phone as string | null) ?? null,
    logo: (b.logo as { url?: string } | null)?.url ?? null,
    claimStatus: b.claim?.status ?? 'unclaimed',
    lastUpdated: (b.last_updated as string | null) ?? null,
    now: openStatus(b as never),
  };
}

export async function businessRoutes(app: FastifyInstance) {
  const db = getDb();

  // sitemap.xml: every public business page.
  registerSitemap(async () => {
    const rows = await db.select({ id: businesses.id }).from(businesses).where(and(isNull(businesses.deletedAt), shown));
    return rows.map((r) => `/business/${r.id}`);
  });

  app.get('/api/categories', async () => {
    const rows = await db
      .select({ id: categories.id, name: categories.name, count: sql<number>`count(${businesses.id})::int` })
      .from(categories)
      .leftJoin(businesses, and(eq(businesses.category, categories.id), isNull(businesses.deletedAt), shown))
      .groupBy(categories.id, categories.name)
      .orderBy(asc(categories.name));
    return { categories: rows };
  });

  // Public: anyone can search and browse. Results are alphabetical, so no business is placed
  // above another because of who it is or what it pays (there is no paid placement).
  // Matching businesses are loaded and filtered in memory because "open now" depends on the
  // clock and the town's time zone. That is fine for a town (hundreds of listings); a much
  // larger directory would need this moved into SQL.
  app.get('/api/businesses', async (req) => {
    const { q, category, open, limit, offset } = listQuery.parse(req.query);
    const terms = (q ?? '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
    const where = and(
      isNull(businesses.deletedAt),
      shown,
      category ? eq(businesses.category, category) : undefined,
      ...terms.map((t) => ilike(businesses.searchText, `%${escapeLike(t)}%`)),
    );
    const rows = await db.select({ data: businesses.data }).from(businesses).where(where).orderBy(asc(businesses.name));
    const all = rows.map((r) => summary(r.data as BusinessRecord));
    const matching = open ? all.filter((b) => b.now.open === true) : all;
    return {
      total: matching.length,
      openCount: all.filter((b) => b.now.open === true).length,
      businesses: matching.slice(offset, offset + limit),
    };
  });

  app.get('/api/town/summary', async () => {
    const rows = await db.select({ data: businesses.data }).from(businesses).where(and(isNull(businesses.deletedAt), shown));
    const now = new Date();
    return {
      total: rows.length,
      openNow: rows.filter((r) => openStatus(r.data as never, now).open === true).length,
    };
  });

  app.get('/api/businesses/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string().max(100) }).parse(req.params);
    const [row] = await db.select().from(businesses).where(and(eq(businesses.id, id), isNull(businesses.deletedAt)));
    if (!row) return reply.code(404).send({ error: 'Business not found' });
    // A page the owner took down is only visible to the people who run it.
    if ((row.data as BusinessRecord).taken_down === true && !(await managerRole(req.user, id))) return reply.code(404).send({ error: 'Business not found' });

    const record = row.data as BusinessRecord;
    // Internal ids stay on the server.
    const { claim, ...rest } = record;
    // Visitors only get flyers that are running today; the people who run the page get all of them.
    if (Array.isArray(rest.flyers) && !(await managerRole(req.user, id))) {
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });
      rest.flyers = (rest.flyers as { starts?: string | null; ends?: string | null }[]).filter((f) => (!f.starts || f.starts <= today) && (!f.ends || f.ends >= today));
    }

    // Only people who chose to be listed (public = true) are shown, and only by display name.
    const people = await db
      .select({ name: users.displayName, role: businessRoles.role })
      .from(businessRoles)
      .innerJoin(users, eq(users.id, businessRoles.userId))
      .where(and(eq(businessRoles.businessId, id), eq(businessRoles.public, true)));

    return {
      business: { ...rest, claimStatus: claim?.status ?? 'unclaimed' },
      now: openStatus(record as never),
      people,
    };
  });

  // The directory page: a plain list of every business, so a crawler or AI assistant that runs no
  // JavaScript can still answer "who does this, where". Hours are on each business's own page.
  registerMeta('/directory', async () => {
    const rows = await db.select({ data: businesses.data }).from(businesses).where(and(isNull(businesses.deletedAt), shown)).orderBy(asc(businesses.name));
    const items = rows.map((r) => {
      const b = r.data as BusinessRecord;
      const a = b.address as { street?: string; town?: string } | undefined;
      return `<li><a href="${escapeHtml(`${publicBase()}/business/${b.id}`)}">${escapeHtml(b.name)}</a> (${escapeHtml(String(b.category))})${a?.street ? `, ${escapeHtml(a.street)}, ${escapeHtml(a.town ?? '')}` : ''}${b.phone ? `, ${escapeHtml(String(b.phone))}` : ''}</li>`;
    });
    return {
      title: 'Shops and services | Fergie',
      description: `Every local business in Fergie, Ontario (a fictional town): ${rows.length} listings with address, phone and opening hours.`,
      canonicalUrl: `${publicBase()}/directory`,
      bodyHtml: `<main><h1>Shops and services in Fergie</h1><p>Open a business page for its opening hours and deals.</p><ul>${items.join('')}</ul></main>`,
    };
  });

  // Link previews and structured data are written into the page by the server.
  registerMeta('/business/:id', async ({ id }) => {
    const [row] = await db.select().from(businesses).where(and(eq(businesses.id, id), isNull(businesses.deletedAt)));
    if (!row || (row.data as BusinessRecord).taken_down === true) return null;
    const b = row.data as BusinessRecord;
    const address = b.address as { street?: string; town?: string } | undefined;
    return {
      title: `${b.name} | Fergie`,
      description: [b.description, address?.street && `${address.street}, ${address.town}`].filter(Boolean).join(' '),
      canonicalUrl: `${publicBase()}/business/${b.id}`,
      jsonLd: businessJsonLd(b, publicBase()),
      bodyHtml: businessBodyHtml(b, publicBase()),
    };
  });
}
