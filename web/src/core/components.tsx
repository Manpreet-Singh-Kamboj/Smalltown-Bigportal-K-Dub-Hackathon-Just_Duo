import { Link } from 'react-router-dom';
import type { BusinessSummary, OpenStatus } from './types';

/** Open/closed badge. Colour plus words, never colour alone. */
export function DoorSign({ status, large = false }: { status: OpenStatus; large?: boolean }) {
  const state = status.open === true ? 'open' : status.open === false ? 'closed' : 'unknown';
  const word = state === 'open' ? 'Open' : state === 'closed' ? 'Closed' : 'Ask first';
  const note = status.label !== `${word} now` && status.label !== word ? status.label : '';
  return (
    <div className={`status-pill ${state}${large ? ' large' : ''}`} role="status">
      <span className="dot" aria-hidden="true" />
      {!note.toLowerCase().startsWith(word.toLowerCase()) && <span className="status-word">{word}</span>}
      {note && <span className="status-note">{note}</span>}
    </div>
  );
}

const GRADIENTS = [
  ['#1f5a43', '#3f8a65'],
  ['#a6382b', '#d4694f'],
  ['#2b6f8f', '#5aa0bf'],
  ['#7b3f6e', '#a8689a'],
  ['#8a5a14', '#c08a2e'],
  ['#3d5a2a', '#6f9150'],
];
function gradientFor(key: string) {
  let n = 0;
  for (const ch of key) n = (n * 31 + ch.charCodeAt(0)) % GRADIENTS.length;
  return GRADIENTS[n];
}

/** Placeholder where a business has no photo: initials on a colour gradient. */
export function StoneTile({ name, category, size = 'md' }: { name: string; category: string; size?: 'md' | 'lg' }) {
  const initials = name
    .replace(/^the\s+/i, '')
    .split(/\s+/)
    .filter((w) => /[a-z0-9]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  const [a, b] = gradientFor(category + name.length);
  return (
    <div className={`avatar ${size}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} aria-hidden="true">
      {initials}
    </div>
  );
}

export function BusinessCard({ b, categoryName }: { b: BusinessSummary; categoryName?: string }) {
  return (
    <li className="card business-card">
      <div className="card-top">
        <StoneTile name={b.name} category={b.category} />
        <DoorSign status={b.now} />
      </div>
      <h3>
        <Link to={`/business/${b.id}`} className="stretched">{b.name}</Link>
      </h3>
      <p className="muted">
        {b.subcategory ?? categoryName}
        {b.neighbourhood ? `, ${prettyPlace(b.neighbourhood)}` : ''}
      </p>
      {b.description && <p className="clamp">{b.description}</p>}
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

export function prettyDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Toronto' });
}
