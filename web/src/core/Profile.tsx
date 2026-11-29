import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, useSession, SignInLink } from '@web-platform';
import { prettyDate, prettyPlace } from './components';

export const RESIDENT_TYPES: Record<string, string> = {
  year_round: 'I live in Fergie all year',
  seasonal: 'I live in Fergie part of the year',
  nearby: 'I live nearby',
  visitor: "I'm just visiting",
};
const NEIGHBOURHOODS = ['downtown', 'mill-flats', 'north-ward', 'bardsley-corners', 'orchard-hill', 'rural'];

interface Profile {
  displayName: string;
  email: string | null;
  role: string;
  memberSince: string;
  bio: string | null;
  residentType: string | null;
  neighbourhood: string | null;
}

/** My profile: who I am to the town. Private, except the name shown on my posts. */
export function ProfilePage() {
  const { user, loading, refresh } = useSession();
  const [p, setP] = useState<Profile | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<{ businesses: { id: string; name: string }[]; claims: unknown[] } | null>(null);

  useEffect(() => {
    document.title = 'My profile | Fergie';
    if (!user) return;
    api<Profile>('/api/me/profile').then(setP);
    api<NonNullable<typeof mine>>('/api/me/businesses').then(setMine).catch(() => undefined);
  }, [user]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg('');
    try {
      const next = await api<Profile>('/api/me/profile', {
        method: 'PUT',
        body: {
          displayName: String(f.get('displayName') ?? ''),
          bio: String(f.get('bio') ?? '').trim() || null,
          residentType: String(f.get('residentType') ?? '') || null,
          neighbourhood: String(f.get('neighbourhood') ?? '') || null,
        },
      });
      setP(next);
      await refresh();
      setMsg('Saved.');
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'That did not save. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main aria-busy="true"><p>Loading...</p></main>;
  if (!user)
    return (
      <main>
        <h1>My profile</h1>
        <p><SignInLink>Sign in</SignInLink> to see your profile.</p>
      </main>
    );
  if (!p) return <main aria-busy="true"><p>Loading...</p></main>;

  return (
    <main>
      <h1>My profile</h1>
      <p className="lead">
        {p.role === 'admin' ? 'Town admin' : p.residentType ? RESIDENT_TYPES[p.residentType] : 'Neighbour'}
        {p.email ? `, ${p.email}` : ''}. Member since {prettyDate(p.memberSince.slice(0, 10))}.
      </p>

      <form onSubmit={save} className="stack" key={p.displayName + (p.residentType ?? '')}>
        <label>
          Your name
          <input name="displayName" required maxLength={80} defaultValue={p.displayName} autoComplete="name" />
        </label>
        <p className="muted">This is the only part of your profile other people see. It shows on your board posts and replies.</p>

        <fieldset>
          <legend>Do you live in Fergie?</legend>
          {Object.entries(RESIDENT_TYPES).map(([k, v]) => (
            <label key={k} className="check">
              <input type="radio" name="residentType" value={k} defaultChecked={p.residentType === k} /> {v}
            </label>
          ))}
          <label className="check"><input type="radio" name="residentType" value="" defaultChecked={!p.residentType} /> I would rather not say</label>
          <p className="muted">Posting on the community board is for people who live in or near Fergie. We take your word for it. Visitors can read everything.</p>
        </fieldset>

        <label>
          Your neighbourhood (optional)
          <select name="neighbourhood" defaultValue={p.neighbourhood ?? ''}>
            <option value="">Not saying</option>
            {NEIGHBOURHOODS.map((n) => <option key={n} value={n}>{prettyPlace(n)}</option>)}
          </select>
        </label>

        <label>
          A line about you (optional)
          <textarea name="bio" rows={3} maxLength={300} defaultValue={p.bio ?? ''} />
        </label>
        <p className="muted">Your email, neighbourhood and this line are private. Businesses never see them, and no one else can read them.</p>

        <button disabled={busy}>Save my profile</button>
        <p role="status" aria-live="polite">{msg}</p>
      </form>

      <section aria-labelledby="mine-h">
        <h2 id="mine-h">My things</h2>
        <ul className="plain">
          <li><Link to="/my-business">My business and claims</Link>{mine ? ` (${mine.businesses.length} page${mine.businesses.length === 1 ? '' : 's'}, ${mine.claims.length} claim${mine.claims.length === 1 ? '' : 's'})` : ''}</li>
          <li><Link to="/board">The community board</Link></li>
        </ul>
      </section>
    </main>
  );
}
