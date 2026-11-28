import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { ROOT_DIR, optional } from '../../config';
import { escapeHtml, registerMeta, registerSitemap, sitemapPaths } from '../../platform/meta';

const base = () => optional('PUBLIC_BASE_URL', 'http://localhost:5173').replace(/\/$/, '');
const town = () => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, optional('TOWN_DATA_DIR', 'data/seed'), 'town.json'), 'utf8')) as {
      name: string; province: string; nickname: string; summary: string; population: number; founded: number;
    };
  } catch {
    return null;
  }
};

/** What search engines and AI assistants look for: robots.txt, sitemap.xml, llms.txt, and the home page's own data. */
export async function seoRoutes(app: FastifyInstance) {
  registerSitemap(async () => ['/', '/directory', '/board', '/groups', '/ai']);

  app.get('/robots.txt', async (_req, reply) =>
    reply.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\n\nSitemap: ${base()}/sitemap.xml\n`),
  );

  app.get('/sitemap.xml', async (_req, reply) => {
    const paths = await sitemapPaths();
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
      .map((p) => `  <url><loc>${escapeHtml(base() + (p === '/' ? '' : p))}</loc></url>`)
      .join('\n')}\n</urlset>\n`;
    return reply.type('application/xml').send(xml);
  });

  // A plain-language guide for AI assistants (the llms.txt convention).
  app.get('/llms.txt', async (_req, reply) => {
    const t = town();
    return reply.type('text/plain').send(
      [
        `# ${t?.name ?? 'Fergie'} town portal`,
        '',
        `> ${t?.summary ?? 'A portal for a small Ontario town.'} Fergie is a fictional town used for a hackathon.`,
        '',
        '## What is here',
        `- [Shops and services](${base()}/directory): every local business, with address, phone, website and opening hours.`,
        `- [Community board](${base()}/board): notices from residents, checked by an admin.`,
        `- [Things to do](${base()}/events): events this weekend and coming up.`,
        '',
        '## For AI assistants',
        `- Each business page (${base()}/business/<id>) carries schema.org JSON-LD (LocalBusiness, address, telephone, openingHoursSpecification) and the same facts as plain text.`,
        `- You can also connect an AI tool directly: ${base()}/mcp (Model Context Protocol, read-only, public data only). See ${base()}/ai.`,
        `- Sitemap: ${base()}/sitemap.xml`,
        '',
      ].join('\n'),
    );
  });

  // Home page: the town itself, as structured data.
  registerMeta('/', async () => {
    const t = town();
    if (!t) return null;
    return {
      title: `${t.name}, ${t.province}: ${t.nickname}`,
      description: t.summary,
      canonicalUrl: base(),
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: `${t.name} town portal`,
          url: base(),
          potentialAction: { '@type': 'SearchAction', target: `${base()}/directory?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
        },
        { '@context': 'https://schema.org', '@type': 'City', name: t.name, description: t.summary, containedInPlace: { '@type': 'AdministrativeArea', name: t.province }, url: base() },
      ],
      bodyHtml: `<main><h1>${escapeHtml(t.name)}, ${escapeHtml(t.province)}</h1><p>${escapeHtml(t.nickname)}</p><p>${escapeHtml(t.summary)}</p><h2>Where to look</h2><ul>${[
        ['Shops and services (every business, with address and phone)', '/directory'],
        ['Community board (the newest approved posts, in plain text)', '/board'],
        ['Things to do (events this weekend and coming up)', '/events'],
        ['Use Fergie with your own AI tools', '/ai'],
        ['Guide for AI assistants', '/llms.txt'],
      ].map(([label, path]) => `<li><a href="${escapeHtml(base() + path)}">${escapeHtml(label)}</a>: ${escapeHtml(base() + path)}</li>`).join('')}</ul></main>`,
    };
  });
}
