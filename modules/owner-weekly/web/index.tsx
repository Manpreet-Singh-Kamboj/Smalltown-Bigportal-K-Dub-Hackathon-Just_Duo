// Modules may import ONLY from '@web-platform'.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, useSession, type ModuleWeb, SignInLink } from '@web-platform';
import './week.css';

interface Group { label: string; count: number | null }
interface Week {
  business: { id: string; name: string };
  weekOf: string;
  checkin: { status: 'hours_ok' | 'hours_different'; note: string | null; confirmed_at: string } | null;
  streak: number;
  deals: { text: string; ends: string | null; index: number; live: boolean }[];
  traffic: {
    from: string;
    to: string;
    minGroup: number;
    visitors: { thisWeek: number | null; lastWeek: number | null };
    contacts: Group[];
    found: Group[];
    devices: Group[];
  };
}

const NICE: Record<string, string> = { call: 'Called', directions: 'Got directions', website: 'Visited your website', text_message: 'Texted', facebook: 'Facebook', booking: 'Booked', email: 'Emailed', copy_link: 'Copied link', direct: 'Typed the address', search_engine: 'Search engine', ai_assistant: 'AI assistant', social: 'Social media', qr: 'QR code', mobile: 'On a phone', desktop: 'On a computer' };
const day = (d: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', month: 'long', day: 'numeric' }).format(new Date(`${d}T12:00:00Z`));

function Bars({ groups, min }: { groups: Group[]; min: number }) {
  if (!groups.length) return <p className="muted">Nothing yet this week.</p>;
  const top = Math.max(1, ...groups.map((g) => g.count ?? 0));
  return (
    <ul className="ow-bars">
      {groups.map((g) => (
        <li key={g.label}>
          <span>{NICE[g.label] ?? g.label}</span>
          <span className="ow-bar" aria-hidden="true"><span style={{ width: `${((g.count ?? 0) / top) * 100}%` }} /></span>
          <span>{g.count ?? `<${min}`}</span>
        </li>
      ))}
    </ul>
  );
}

function Choose() {
  const { user } = useSession();
  const navigate = useNavigate();
  const [list, setList] = useState<{ id: string; name: string }[] | null>(null);
  useEffect(() => {
    document.title = 'My week | Fergie';
    if (user) api<{ businesses: { id: string; name: string }[] }>('/api/m/owner-weekly/mine').then((d) => {
      setList(d.businesses);
      if (d.businesses.length === 1) navigate(`/my-week/${d.businesses[0].id}`, { replace: true });
    });
  }, [user, navigate]);
  if (!user) return <main><h1>My week</h1><p><SignInLink>Sign in</SignInLink> as a business owner to see your week.</p></main>;
  if (!list) return <main><p>Loading...</p></main>;
  return (
    <main>
      <h1>My week</h1>
      {list.length ? <ul>{list.map((b) => <li key={b.id}><Link to={`/my-week/${b.id}`}>{b.name}</Link></li>)}</ul> : <p>This page is for verified business owners. Find your business in the <Link to="/directory">directory</Link> and claim it.</p>}
    </main>
  );
}

function MyWeek() {
  const { businessId } = useParams();
  const { user } = useSession();
  const [w, setW] = useState<Week | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [different, setDifferent] = useState(false);

  const load = useCallback(() => {
    api<Week>(`/api/m/owner-weekly/week/${businessId}`).then(setW).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load your week.'));
  }, [businessId]);
  useEffect(() => { document.title = 'My week | Fergie'; if (user) load(); }, [user, load]);

  async function act(run: () => Promise<unknown>, done: string) {
    setMsg('');
    try {
      await run();
      setMsg(done);
      load();
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : 'That did not work. Try again.');
    }
  }

  if (!user) return <main><h1>My week</h1><p><SignInLink>Sign in</SignInLink> as a business owner.</p></main>;
  if (error) return <main><h1>My week</h1><p role="alert">{error}</p></main>;
  if (!w) return <main><p>Loading...</p></main>;
  const t = w.traffic;
  const delta = t.visitors.thisWeek !== null && t.visitors.lastWeek !== null ? t.visitors.thisWeek - t.visitors.lastWeek : null;

  return (
    <main>
      <p><Link to={`/business/${w.business.id}`}>{w.business.name}</Link></p>
      <h1>Your five minutes this week</h1>

      <section className="ow-card" aria-labelledby="ow-hours">
        <h2 id="ow-hours">1. Are your hours right?</h2>
        {w.checkin ? (
          <p className="ow-done">
            {w.checkin.status === 'hours_ok' ? 'Done. Your hours are confirmed for this week.' : `Done. Shown on your page this week: "${w.checkin.note}"`}
            {w.streak > 1 ? ` That is ${w.streak} weeks in a row.` : ''}
          </p>
        ) : null}
        <div className="ow-actions">
          <button type="button" className="ow-big" onClick={() => act(() => api(`/api/m/owner-weekly/week/${w.business.id}/checkin`, { method: 'POST', body: { status: 'hours_ok' } }), 'Thank you. Your hours are confirmed.')}>
            {w.checkin?.status === 'hours_ok' ? 'Confirm again' : 'Yes, my hours are right'}
          </button>
          <button type="button" className="ghost ow-big" onClick={() => setDifferent((v) => !v)} aria-expanded={different}>Different this week</button>
        </div>
        {different ? (
          <form
            className="stack"
            onSubmit={(e: FormEvent<HTMLFormElement>) => {
              e.preventDefault();
              const note = String(new FormData(e.currentTarget).get('note'));
              void act(() => api(`/api/m/owner-weekly/week/${w.business.id}/checkin`, { method: 'POST', body: { status: 'hours_different', note } }), 'Saved. Visitors will see your note this week.').then(() => setDifferent(false));
            }}
          >
            <label>What is different? (a few words, for example: "Closed Thursday, open late Friday")<input name="note" required maxLength={160} /></label>
            <button type="submit">Show this on my page</button>
          </form>
        ) : null}
        <p className="muted">Your regular opening hours are not changed. To change them, use "Edit details and hours" on your page.</p>
      </section>

      <section className="ow-card" aria-labelledby="ow-deal">
        <h2 id="ow-deal">2. Anything to offer this week?</h2>
        {w.deals.filter((d) => d.live).length ? (
          <ul className="ow-deals">
            {w.deals.filter((d) => d.live).map((d) => (
              <li key={d.index}>
                <span>{d.text}{d.ends ? ` (until ${day(d.ends)})` : ''}</span>
                <button type="button" className="ghost" onClick={() => act(() => api(`/api/m/owner-weekly/week/${w.business.id}/deals/${d.index}?text=${encodeURIComponent(d.text)}`, { method: 'DELETE' }), 'Deal taken down.')}>Take down</button>
              </li>
            ))}
          </ul>
        ) : <p className="muted">No deals on your page right now.</p>}
        <form
          className="stack"
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            void act(() => api(`/api/m/owner-weekly/week/${w.business.id}/deals`, { method: 'POST', body: { text: f.get('text'), ends: f.get('ends') || '' } }), 'Posted. It shows on your page now.').then(() => form.reset());
          }}
        >
          <label>Your deal (for example: "Free coffee with any pastry on Saturday")<input name="text" required minLength={5} maxLength={140} /></label>
          <label>Last day (leave empty for one week)<input name="ends" type="date" /></label>
          <button type="submit">Post this deal</button>
        </form>
      </section>

      <section className="ow-card" aria-labelledby="ow-traffic">
        <h2 id="ow-traffic">3. How was your week?</h2>
        <p className="muted">{day(t.from)} to {day(t.to)}. We only show numbers of {t.minGroup} or more, so no single visitor can be picked out. You never see names.</p>
        {t.visitors.thisWeek === null ? (
          <p>Not enough visits to show a summary yet. More visits will appear here.</p>
        ) : (
          <ul className="ow-stats">
            <li><b>{t.visitors.thisWeek}</b>people looked at your page</li>
            {delta !== null ? <li><b>{delta > 0 ? `+${delta}` : delta}</b>compared with the week before</li> : null}
          </ul>
        )}
        <h3>What they did</h3>
        <Bars groups={t.contacts} min={t.minGroup} />
        <h3>How they found you</h3>
        <Bars groups={t.found} min={t.minGroup} />
        <h3>Phone or computer</h3>
        <Bars groups={t.devices} min={t.minGroup} />
      </section>

      {msg ? <p role="status" className="ow-badge">{msg}</p> : null}
    </main>
  );
}

/** Shown in the manage panel of a business page: a nudge to do the weekly check-in. */
function Nudge({ businessId }: { businessId?: string }) {
  const [done, setDone] = useState<boolean | null>(null);
  useEffect(() => {
    if (businessId) api<{ confirmed: boolean }>(`/api/m/owner-weekly/public/${businessId}`).then((d) => setDone(d.confirmed)).catch(() => undefined);
  }, [businessId]);
  if (done === null) return null;
  return (
    <div className="ow-card">
      <h3>Your five minutes this week</h3>
      <p>{done ? 'You have confirmed your hours this week. Thank you.' : 'One tap to confirm your hours, post a deal, and see how your week went.'}</p>
      <p><Link className={done ? 'button ghost' : 'button'} to={`/my-week/${businessId}`}>{done ? 'See my week' : 'Do this week now'}</Link></p>
    </div>
  );
}

/** Public: shows visitors the owner looked at the page this week. */
function Confirmed({ businessId }: { businessId?: string }) {
  const [s, setS] = useState<{ confirmed: boolean; status: string | null; note: string | null } | null>(null);
  useEffect(() => {
    if (businessId) api<typeof s>(`/api/m/owner-weekly/public/${businessId}`).then(setS).catch(() => undefined);
  }, [businessId]);
  if (!s?.confirmed) return null;
  return (
    <section aria-label="This week">
      <p className="ow-badge">{s.status === 'hours_ok' ? 'The owner confirmed these hours this week' : `This week: ${s.note}`}</p>
    </section>
  );
}

const mod: ModuleWeb = {
  id: 'owner-weekly',
  routes: [
    { path: '/my-week', element: <Choose /> },
    { path: '/my-week/:businessId', element: <MyWeek /> },
  ],
  nav: [],
  slots: {
    'business-manage-top': (props) => <Nudge businessId={props.businessId as string | undefined} />,
    'business-page-sidebar': (props) => <Confirmed businessId={props.businessId as string | undefined} />,
  },
};

export default mod;
