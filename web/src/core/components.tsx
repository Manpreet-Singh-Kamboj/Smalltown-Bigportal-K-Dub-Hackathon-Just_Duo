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

// Each category gets a palette colour and a small pattern, so cards say what kind of place
// they are even without photos. These are generated shapes, not images.
const shape = (inner: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28' fill='none' stroke='white' stroke-opacity='.16' stroke-width='2'>${inner}</svg>`)}")`;

const CATEGORY_LOOK: Record<string, { color: string; pattern: string }> = {
  'food-drink': { color: '#a6382b', pattern: shape("<circle cx='14' cy='14' r='6'/><circle cx='14' cy='14' r='2'/>") },
  shopping: { color: '#7b3f6e', pattern: shape("<path d='M-2 30 30 -2M-2 16 16 -2M12 30 30 12'/>") },
  'home-trades': { color: '#8a5a14', pattern: shape("<path d='M0 14h28M14 0v28'/>") },
  health: { color: '#2b6f8f', pattern: shape("<path d='M14 8v12M8 14h12'/>") },
  'personal-care': { color: '#8a4a5f', pattern: shape("<circle cx='7' cy='7' r='3'/><circle cx='21' cy='21' r='3'/>") },
  professional: { color: '#27475f', pattern: shape("<path d='M0 7h28M0 21h28'/>") },
  'arts-culture': { color: '#5e3a7a', pattern: shape("<path d='M14 4l4 10-4 10-4-10z'/>") },
  'farms-markets': { color: '#3d5a2a', pattern: shape("<path d='M4 20l10-8 10 8M4 10l10-8 10 8'/>") },
  'lodging-tourism': { color: '#1f5a43', pattern: shape("<path d='M3 22l11-16 11 16z'/>") },
  'auto-transport': { color: '#44525a', pattern: shape("<path d='M2 14h8M18 14h8'/>") },
  community: { color: '#a8691b', pattern: shape("<path d='M0 14a7 7 0 0 1 14 0 7 7 0 0 1 14 0'/>") },
  pets: { color: '#6b4a2a', pattern: shape("<circle cx='9' cy='9' r='2.5'/><circle cx='19' cy='9' r='2.5'/><circle cx='14' cy='18' r='4'/>") },
};
const FALLBACK_LOOK = { color: '#1f5a43', pattern: shape("<circle cx='14' cy='14' r='3'/>") };

export function categoryLook(category: string) {
  const look = CATEGORY_LOOK[category] ?? FALLBACK_LOOK;
  return { backgroundColor: look.color, backgroundImage: look.pattern } as const;
}

/** The business's logo if it has one, otherwise its name written out as a text logo. */
export function LogoPlate({ name, logo, size = 'md' }: { name: string; logo?: string | null; size?: 'md' | 'lg' }) {
  return (
    <div className={`logo-plate ${size}${logo ? ' has-logo' : ''}`}>
      {logo ? <img src={logo} alt={`${name} logo`} /> : <span className="wordmark">{name}</span>}
    </div>
  );
}

export function BusinessCard({ b, categoryName }: { b: BusinessSummary; categoryName?: string }) {
  return (
    <li className="card business-card">
      <div className="card-banner" style={categoryLook(b.category)}>
        <LogoPlate name={b.name} logo={b.logo} />
      </div>
      <h3>
        <Link to={`/business/${b.id}`} className="stretched">{b.name}</Link>
      </h3>
      <p className="muted">
        {b.subcategory ?? categoryName}
        {b.neighbourhood ? `, ${prettyPlace(b.neighbourhood)}` : ''}
      </p>
      <div className="card-status"><DoorSign status={b.now} /></div>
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
