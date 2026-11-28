import { Link } from 'react-router-dom';
import type { BusinessSummary, OpenStatus } from './types';

/** The hanging sign in a shop door. Colour plus words, never colour alone. */
export function DoorSign({ status, large = false }: { status: OpenStatus; large?: boolean }) {
  const state = status.open === true ? 'open' : status.open === false ? 'closed' : 'unknown';
  const word = state === 'open' ? 'Open' : state === 'closed' ? 'Closed' : 'Ask first';
  return (
    <div className={`door-sign ${state}${large ? ' large' : ''}`} role="status">
      <span className="door-word">{word}</span>
      {status.label !== `${word} now` && <span className="door-note">{status.label}</span>}
    </div>
  );
}

// A carved-stone tile with initials, used where a business has no photo.
const TINTS = ['#0F5C6B', '#7A4E8C', '#556B2F', '#8A5A2B', '#3C5A78', '#6B4A4A'];
function tintFor(key: string) {
  let n = 0;
  for (const ch of key) n = (n * 31 + ch.charCodeAt(0)) % TINTS.length;
  return TINTS[n];
}
export function StoneTile({ name, category, size = 'md' }: { name: string; category: string; size?: 'md' | 'lg' }) {
  const initials = name
    .replace(/^the\s+/i, '')
    .split(/\s+/)
    .filter((w) => /[a-z0-9]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return (
    <div className={`stone-tile ${size}`} style={{ ['--tint' as string]: tintFor(category) }} aria-hidden="true">
      {initials}
    </div>
  );
}

export function BusinessRow({ b, categoryName }: { b: BusinessSummary; categoryName?: string }) {
  return (
    <li className="business-row">
      <StoneTile name={b.name} category={b.category} />
      <div className="business-main">
        <h3>
          <Link to={`/business/${b.id}`}>{b.name}</Link>
        </h3>
        <p className="business-kind">
          {b.subcategory ?? categoryName}
          {b.neighbourhood ? `, ${prettyPlace(b.neighbourhood)}` : ''}
        </p>
        {b.description && <p className="business-blurb">{b.description}</p>}
      </div>
      <DoorSign status={b.now} />
    </li>
  );
}

export function prettyPlace(slug: string) {
  return slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

export function prettyDate(iso: string) {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
}
