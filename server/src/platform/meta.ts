/**
 * Page metadata the server writes into the HTML head: Open Graph tags (link previews) and
 * JSON-LD (search engines and AI assistants). Crawlers don't run JavaScript, so this must
 * be server-side. Core and modules register a resolver per URL pattern.
 */
export interface PageMeta {
  title: string;
  description?: string;
  image?: string;
  canonicalUrl?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  /** Plain HTML placed inside the page for readers that do not run JavaScript. React replaces it when the app loads. */
  bodyHtml?: string;
}

// Pages that belong in sitemap.xml. Core and modules each add their own list of paths.
const sitemapSources: (() => Promise<string[]>)[] = [];
export function registerSitemap(loader: () => Promise<string[]>) {
  sitemapSources.push(loader);
}
export async function sitemapPaths(): Promise<string[]> {
  const lists = await Promise.all(sitemapSources.map((load) => load().catch(() => [])));
  return [...new Set(lists.flat())];
}

type Resolver = (params: Record<string, string>) => Promise<PageMeta | null>;

const routes: { parts: string[]; resolve: Resolver }[] = [];

/** Pattern like "/business/:id". */
export function registerMeta(pattern: string, resolve: Resolver) {
  routes.push({ parts: pattern.split('/').filter(Boolean), resolve });
}

export async function resolveMeta(urlPath: string): Promise<PageMeta | null> {
  const parts = urlPath.split('?')[0].split('/').filter(Boolean);
  for (const route of routes) {
    if (route.parts.length !== parts.length) continue;
    const params: Record<string, string> = {};
    const ok = route.parts.every((p, i) => {
      if (p.startsWith(':')) {
        params[p.slice(1)] = decodeURIComponent(parts[i]);
        return true;
      }
      return p === parts[i];
    });
    if (ok) return route.resolve(params);
  }
  return null;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function metaToHtml(meta: PageMeta): string {
  const tags = [
    `<title>${esc(meta.title)}</title>`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta name="twitter:card" content="${meta.image ? 'summary_large_image' : 'summary'}" />`,
  ];
  if (meta.description) {
    tags.push(`<meta name="description" content="${esc(meta.description)}" />`);
    tags.push(`<meta property="og:description" content="${esc(meta.description)}" />`);
  }
  if (meta.image) tags.push(`<meta property="og:image" content="${esc(meta.image)}" />`);
  if (meta.canonicalUrl) {
    tags.push(`<link rel="canonical" href="${esc(meta.canonicalUrl)}" />`);
    tags.push(`<meta property="og:url" content="${esc(meta.canonicalUrl)}" />`);
  }
  if (meta.jsonLd) {
    // "<" is escaped so the JSON can never close the script tag.
    const json = JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c');
    tags.push(`<script type="application/ld+json">${json}</script>`);
  }
  return tags.join('\n    ');
}
