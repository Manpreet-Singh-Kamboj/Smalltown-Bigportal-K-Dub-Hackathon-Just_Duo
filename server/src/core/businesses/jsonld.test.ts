import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { businessBodyHtml, businessJsonLd } from './jsonld';
import type { BusinessRecord } from './store';

const seed = JSON.parse(fs.readFileSync(new URL('../../../../data/seed/businesses.json', import.meta.url), 'utf8')) as BusinessRecord[];

/** The facts an AI assistant needs to answer "who, where, when open?" must reach the page, for every business. */
describe('business structured data', () => {
  it('every seed business has a name, a type, an address and a web address', () => {
    for (const b of seed) {
      const ld = businessJsonLd(b, 'https://example.test');
      expect(ld['@context'], b.id).toBe('https://schema.org');
      expect(['string', 'object'], b.id).toContain(typeof ld['@type']); // a list of types is valid JSON-LD
      expect(ld.name, b.id).toBeTruthy();
      expect(ld.address?.streetAddress, b.id).toBeTruthy();
      expect(ld.address?.addressLocality, b.id).toBeTruthy();
      expect(ld['@id'], b.id).toBe(`https://example.test/business/${b.id}`);
    }
  });

  it('opening hours become OpeningHoursSpecification with real day names and times', () => {
    const withHours = seed.filter((b) => b.hours && Object.values(b.hours as object).some((d) => (d as unknown[]).length));
    expect(withHours.length).toBeGreaterThan(0);
    for (const b of withHours) {
      const spec = businessJsonLd(b, 'https://example.test').openingHoursSpecification as { dayOfWeek: string; opens: string; closes: string }[];
      expect(spec.length, b.id).toBeGreaterThan(0);
      for (const s of spec) {
        expect(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']).toContain(s.dayOfWeek);
        expect(s.opens).toMatch(/^\d{2}:\d{2}$/);
        expect(s.closes).toMatch(/^\d{2}:\d{2}$/);
      }
    }
  });

  it('the plain-text body repeats the same facts and escapes markup', () => {
    const b = { ...seed[0], name: 'A <b>Bold</b> Shop' } as BusinessRecord;
    const html = businessBodyHtml(b, 'https://example.test');
    expect(html).toContain('A &lt;b&gt;Bold&lt;/b&gt; Shop');
    expect(html).not.toContain('<b>Bold</b>');
    expect(html).toContain(String((seed[0].address as { street?: string }).street));
  });
});
