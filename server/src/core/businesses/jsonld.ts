import type { BusinessRecord } from './store';
import type { Interval } from './hours';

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
    sameAs: Object.values(social).filter(Boolean).length ? Object.values(social).filter(Boolean) : undefined,
  };
  // Drop undefined values so the output stays clean.
  return JSON.parse(JSON.stringify(ld));
}
