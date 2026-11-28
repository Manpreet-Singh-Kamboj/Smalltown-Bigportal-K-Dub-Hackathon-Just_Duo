import type { BusinessRecord } from './store';
import type { Interval } from './hours';
import { escapeHtml as esc } from '../../platform/meta';

/** schema.org structured data for a business page, for search engines and AI assistants. */
const DAY_NAMES: Record<string, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
};

export function businessJsonLd(b: BusinessRecord, baseUrl: string) {
  const address = b.address as { street?: string; town?: string; province?: string } | undefined;
  const geo = b.geo as { lat: number; lon: number } | undefined;
  const hours = b.hours as Record<string, Interval[]> | null | undefined;
  const social = (b.social ?? {}) as Record<string, string>;

  const opening = hours
    ? Object.entries(hours).flatMap(([day, intervals]) =>
        intervals.map(([opens, closes]) => ({
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: DAY_NAMES[day],
          opens,
          closes,
        })),
      )
    : undefined;

  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': b.schema_type ?? 'LocalBusiness',
    '@id': `${baseUrl}/business/${b.id}`,
    name: b.name,
    description: b.description ?? undefined,
    url: (b.website as string | null) ?? `${baseUrl}/business/${b.id}`,
    telephone: (b.phone as string | null) ?? undefined,
    logo: (b.logo as { url?: string } | null)?.url ?? undefined,
    image: ((b.gallery as { url: string }[] | undefined) ?? []).map((g) => g.url).slice(0, 6).filter(Boolean).length
      ? (b.gallery as { url: string }[]).map((g) => g.url).slice(0, 6)
      : undefined,
    priceRange: (b.price_level as string | null) ?? undefined,
    address: address && {
      '@type': 'PostalAddress',
      streetAddress: address.street,
      addressLocality: address.town,
      addressRegion: address.province,
      addressCountry: 'CA',
    },
    geo: geo && { '@type': 'GeoCoordinates', latitude: geo.lat, longitude: geo.lon },
    openingHoursSpecification: opening?.length ? opening : undefined,
    dateModified: (b.last_updated as string | null) ?? undefined,
    areaServed: address?.town ? { '@type': 'City', name: address.town } : undefined,
    sameAs: Object.values(social).filter(Boolean).length ? Object.values(social).filter(Boolean) : undefined,
  };
  // Drop undefined values so the output stays clean.
  return JSON.parse(JSON.stringify(ld));
}

/**
 * The same facts as plain HTML, for readers that do not run JavaScript (search crawlers and AI
 * assistants). Answers "who is it, where, how do I reach them, and when are they open?".
 */
export function businessBodyHtml(b: BusinessRecord, baseUrl: string) {
  const address = b.address as { street?: string; town?: string; province?: string; postal_code?: string } | undefined;
  const hours = b.hours as Record<string, Interval[]> | null | undefined;
  const order = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const lines = order.map((d) => {
    const spans = hours?.[d];
    return `<li>${DAY_NAMES[d]}: ${spans?.length ? spans.map(([o, c]) => `${o} to ${c}`).join(', ') : 'closed'}</li>`;
  });
  const where = [address?.street, address?.town, address?.province, address?.postal_code].filter(Boolean).join(', ');
  return [
    '<main>',
    `<h1>${esc(b.name)}</h1>`,
    b.description ? `<p>${esc(b.description)}</p>` : '',
    where ? `<p>Address: ${esc(where)}</p>` : '',
    b.phone ? `<p>Phone: ${esc(String(b.phone))}</p>` : '',
    b.website ? `<p>Website: <a href="${esc(String(b.website))}">${esc(String(b.website))}</a></p>` : '',
    hours ? `<h2>Opening hours</h2><ul>${lines.join('')}</ul>` : '',
    b.hours_note ? `<p>${esc(String(b.hours_note))}</p>` : '',
    `<p><a href="${esc(baseUrl)}/business/${esc(b.id)}">${esc(b.name)} on the Fergie portal</a></p>`,
    '</main>',
  ].join('');
}
