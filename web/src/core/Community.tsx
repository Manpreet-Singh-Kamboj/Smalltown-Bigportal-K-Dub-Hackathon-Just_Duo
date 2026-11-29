import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, SkeletonCards } from '@web-platform';
import { prettyDate, prettyPlace } from './components';

interface Group {
  id: string;
  name: string;
  description: string;
  kind: string;
  verified: boolean;
  joinBy: string;
  schedule: string | null;
  venue: { name: string | null; businessId: string | null } | null;
  website: string | null;
  members: number | null;
  followers: number | null;
}

const KIND: Record<string, string> = { club: 'Club', sports: 'Sports', arts: 'Arts', service: 'Service', faith: 'Faith', heritage: 'Heritage', parents: 'Parents' };

/** Clubs, teams and societies: when they meet, where, and how to join. */
export function Groups() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [kind, setKind] = useState('');
  useEffect(() => {
    document.title = 'Groups and clubs | Fergie';
    api<{ groups: Group[] }>('/api/groups').then((d) => setGroups(d.groups));
  }, []);
  const kinds = [...new Set((groups ?? []).map((g) => g.kind))];
  const shown = (groups ?? []).filter((g) => !kind || g.kind === kind);

  return (
    <main>
      <div className="page-head">
        <h1>Groups and clubs</h1>
        <p>Teams, clubs and societies that keep Fergie going. Most welcome new people.</p>
      </div>
      <ul className="chips" aria-label="Kind of group">
        <li><button type="button" className="chip" aria-pressed={!kind} onClick={() => setKind('')}>All</button></li>
        {kinds.map((k) => <li key={k}><button type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{KIND[k] ?? prettyPlace(k)}</button></li>)}
      </ul>
      {!groups ? <SkeletonCards count={4} kind="group" /> : (
        <ul className="card-grid">
          {shown.map((g) => (
            <li key={g.id} className="card">
              <h2>{g.name}</h2>
              <p className="muted">{KIND[g.kind] ?? g.kind}{g.verified ? ' · Checked by the town' : ''}</p>
              <p>{g.description}</p>
              {g.schedule ? <p><strong>Meets:</strong> {g.schedule}{g.venue?.name ? <> at {g.venue.businessId ? <Link to={`/business/${g.venue.businessId}`}>{g.venue.name}</Link> : g.venue.name}</> : null}</p> : null}
              <p className="muted">{g.joinBy === 'open' ? 'Anyone can come along.' : 'Ask to join.'}{g.members ? ` ${g.members} members.` : ''}</p>
              {g.website ? <p><a href={g.website} target="_blank" rel="noopener noreferrer">Their website</a></p> : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

interface Maker {
  id: string;
  name: string;
  discipline: string;
  bio: string;
  website: string | null;
  works: { id: string; title: string; medium: string; series: string | null; year: number | null }[];
  followers: number | null;
}
interface Example { id: string; title: string; maker: string | null; date: string | null; medium: string | null; credit: string | null; image: string | null; url: string; license: string }

const initials = (name: string) => name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const TINTS = ['var(--tint)', '#f7e7bd', '#dcebdd', '#efe1ec', '#d9e8f0'];

/** Fergie's artists and makers (shown inside the Shops and services page). Pictures are placeholders; no work is sold here. */
export function MakersView({ q = '' }: { q?: string }) {
  const [d, setD] = useState<{ makers: Maker[]; examples: Example[] } | null>(null);
  useEffect(() => {
    api<typeof d>('/api/makers').then(setD);
  }, []);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = d?.makers.filter((m) => {
    const hay = [m.name, m.discipline, m.bio, ...m.works.map((w) => `${w.title} ${w.medium}`)].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  return (
    <>
      {!d || !shown ? <SkeletonCards count={4} kind="maker" /> : (
        <>
          <h2 className="result-count">{shown.length === 0 ? 'Nobody matched' : `${shown.length} ${shown.length === 1 ? 'maker' : 'makers'}`}{q ? ' for your search' : ''}</h2>
          <ul className="card-grid">
            {shown.map((m, i) => (
              <li key={m.id} className="card">
                <div className="maker-mark" style={{ background: TINTS[i % TINTS.length] }} aria-hidden="true">{initials(m.name)}</div>
                <h2>{m.name}</h2>
                <p className="muted">{m.discipline}</p>
                <p>{m.bio}</p>
                {m.works.length ? <ul className="plain">{m.works.slice(0, 4).map((w) => <li key={w.id}>{w.title}{w.year ? ` (${w.year})` : ''}, {w.medium}</li>)}</ul> : null}
                {m.website ? <p><a href={m.website} target="_blank" rel="noopener noreferrer">Their website</a></p> : null}
              </li>
            ))}
          </ul>
          {!q && <section aria-labelledby="met-h">
            <h2 id="met-h">Ten works from The Met's open collection</h2>
            <p className="muted">These are real public-domain pieces, shown as examples of what a local gallery could hold. They are not by Fergie's makers.</p>
            <ul className="met-strip">
              {d.examples.map((w) => (
                <li key={w.id} className="card">
                  {w.image ? <img src={w.image} alt={w.title} loading="lazy" /> : null}
                  <p><a href={w.url} target="_blank" rel="noopener noreferrer">{w.title}</a></p>
                  <p className="muted">{[w.maker, w.date].filter(Boolean).join(', ')}</p>
                  <p className="source">{w.credit} · {w.license}</p>
                </li>
              ))}
            </ul>
          </section>}
        </>
      )}
    </>
  );
}

interface Community {
  updates: { id: string; kind: string; created: string; text: string; url: string | null; reactions: number | null }[];
  shoutouts: { total: number; items: { id: string; name: string; text: string; created: string; reactions: number | null }[] };
  followers: number | null;
}
const UPDATE_KIND: Record<string, string> = { announcement: 'News', new_in: 'New in', hours_change: 'Hours', hiring: 'Hiring', event: 'Event' };

/** On a business page: what the owner posted, and what neighbours say. */
export function BusinessCommunity({ businessId }: { businessId: string }) {
  const [c, setC] = useState<Community | null>(null);
  useEffect(() => { api<Community>(`/api/businesses/${businessId}/community`).then(setC).catch(() => setC(null)); }, [businessId]);
  if (!c || (!c.updates.length && !c.shoutouts.total)) return null;
  return (
    <>
      {c.updates.length > 0 && (
        <section aria-labelledby="updates-h">
          <h2 id="updates-h">Latest from the owner</h2>
          <ul className="plain">
            {c.updates.map((u) => (
              <li key={u.id}><strong>{UPDATE_KIND[u.kind] ?? u.kind}.</strong> {u.url ? <a href={u.url} target="_blank" rel="noopener noreferrer">{u.text}</a> : u.text} <span className="source">{prettyDate(u.created.slice(0, 10))}</span></li>
            ))}
          </ul>
        </section>
      )}
      {c.shoutouts.total > 0 && (
        <section aria-labelledby="shout-h">
          <h2 id="shout-h">Neighbours say</h2>
          <p className="muted">{c.shoutouts.total} {c.shoutouts.total === 1 ? 'neighbour recommends' : 'neighbours recommend'} this place{c.followers ? `, and ${c.followers} follow it` : ''}.</p>
          <ul className="plain shoutouts">
            {c.shoutouts.items.map((s) => (
              <li key={s.id}>&ldquo;{s.text}&rdquo; <span className="source">{s.name}, {prettyDate(s.created)}</span></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
