// Modules may import ONLY from '@web-platform'.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError, Slot, track, useSession, type ModuleWeb, SignInLink, SkeletonEvents, SkeletonPage } from '@web-platform';
import './events.css';

const TZ = 'America/Toronto';
const TYPES: Record<string, string> = { meeting: 'Meetings', festival: 'Festivals', market: 'Markets', music: 'Music', sport: 'Sport', kids: 'Kids', class: 'Classes', fundraiser: 'Fundraisers', theatre: 'Theatre', tour: 'Tours' };

interface Ev {
  id: string;
  occurrence: string;
  title: string;
  type: string;
  startsAt: string;
  endsAt: string | null;
  where: string;
  summary: string;
  free: boolean | null;
  eventStatus: string;
  repeats: boolean;
  going: number;
  organizer?: string | null;
  link?: string;
  source?: string;
}

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, ...o }).format(new Date(iso));
const dayLabel = (iso: string) => fmt(iso, { weekday: 'long', month: 'long', day: 'numeric' });
const timeLabel = (iso: string) => fmt(iso, { hour: 'numeric', minute: '2-digit' });
const hrefFor = (e: Ev) => e.link ?? `/events/${e.id}${e.occurrence ? `?occurrence=${e.occurrence}` : ''}`;

function Badges({ e }: { e: Ev }) {
  return (
    <div className="wk-badges">
      {e.free ? <span className="wk-badge">Free</span> : null}
      {e.repeats ? <span className="wk-badge">Repeats</span> : null}
      {e.source === 'elder-connections' ? <span className="wk-badge elder">Community Connections</span> : null}
      {e.eventStatus !== 'scheduled' ? <span className="wk-badge warn">{e.eventStatus.replace('_', ' ')}</span> : null}
      {e.going >= 5 ? <span className="wk-badge">{e.going} going</span> : null}
    </div>
  );
}

function Card({ e, compact }: { e: Ev; compact?: boolean }) {
  const Title = compact ? 'h3' : 'h2';
  const inner = (
    <>
      <div className="wk-date" aria-hidden="true">
        {fmt(e.startsAt, { weekday: 'short' })}
        <b>{fmt(e.startsAt, { day: 'numeric' })}</b>
        {fmt(e.startsAt, { month: 'short' })}
      </div>
      <div>
        <Title><Link to={hrefFor(e)}>{e.title}</Link></Title>
        <p className="wk-meta">{dayLabel(e.startsAt)}, {timeLabel(e.startsAt)} · {e.where}</p>
        <Badges e={e} />
      </div>
    </>
  );
  return <article className="wk-card">{inner}</article>;
}

function List({ events, empty }: { events: Ev[]; empty: ReactNode }) {
  if (!events.length) return <p>{empty}</p>;
  return (
    <ul className="wk-list">
      {events.map((e) => (
        <li key={`${e.id}${e.occurrence}`}><Card e={e} /></li>
      ))}
    </ul>
  );
}

interface Suggestion { id: string; eventId: string; title: string; startsAt: string | null; where: string | null; status: string; note: string | null }

interface Listing { events: Ev[]; elsewhere: Ev[] }

function Hub() {
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const scope = params.get('scope') === 'upcoming' ? 'upcoming' : 'weekend';
  const type = params.get('type') ?? '';
  const free = params.get('free') === '1';
  const [data, setData] = useState<Listing | null>(null);
  const [plans, setPlans] = useState<{ id: string; occurrence: string; title: string; startsAt: string; status: string }[]>([]);
  const [sent, setSent] = useState<Suggestion[]>([]);

  useEffect(() => {
    document.title = 'Things to do | Fergie';
  }, []);
  useEffect(() => {
    const qs = new URLSearchParams({ scope });
    if (type) qs.set('type', type);
    if (free) qs.set('free', '1');
    setData(null);
    api<Listing>(`/api/m/weekend-events/events?${qs}`).then(setData);
  }, [scope, type, free]);
  useEffect(() => {
    if (!user) return;
    api<{ plans: typeof plans }>('/api/m/weekend-events/mine').then((d) => setPlans(d.plans)).catch(() => setPlans([]));
    api<{ suggestions: Suggestion[] }>('/api/m/weekend-events/my-suggestions').then((d) => setSent(d.suggestions)).catch(() => setSent([]));
  }, [user]);

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const all = data ? [...data.events, ...data.elsewhere].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) : null;

  return (
    <main>
      <div className="page-head">
        <h1>Something to do</h1>
        <p>What is on in Fergie, from the farmers' market to the summer theatre.</p>
      </div>
      <div className="wk-tabs" role="group" aria-label="When">
        <button type="button" className={scope === 'weekend' ? '' : 'ghost'} aria-pressed={scope === 'weekend'} onClick={() => set('scope', '')}>This weekend</button>
        <button type="button" className={scope === 'upcoming' ? '' : 'ghost'} aria-pressed={scope === 'upcoming'} onClick={() => set('scope', 'upcoming')}>Coming up</button>
        <Link className="button ghost" to="/events/new">{user?.role === 'admin' ? 'Add an event' : 'Suggest an event'}</Link>
      </div>
      <ul className="chips" aria-label="Kind of event">
        <li><button type="button" className="chip" aria-pressed={!type} onClick={() => set('type', '')}>All</button></li>
        {Object.entries(TYPES).map(([k, v]) => (
          <li key={k}><button type="button" className="chip" aria-pressed={type === k} onClick={() => set('type', k)}>{v}</button></li>
        ))}
        <li><button type="button" className="chip" aria-pressed={free} onClick={() => set('free', free ? '' : '1')}>Free only</button></li>
      </ul>

      {user && plans.length ? (
        <section aria-labelledby="my-plans">
          <h2 id="my-plans">Your plans</h2>
          <ul className="notice-list">
            {plans.map((p) => (
              <li key={p.id + p.occurrence} className="card">
                <Link to={`/events/${p.id}${p.occurrence ? `?occurrence=${p.occurrence}` : ''}`}>{p.title}</Link>
                <p className="wk-meta">{dayLabel(p.startsAt)} · {p.status === 'going' ? 'You are going' : 'You are interested'}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {user && sent.length ? (
        <section aria-labelledby="my-sent">
          <h2 id="my-sent">Events you suggested</h2>
          <ul className="notice-list">
            {sent.map((x) => (
              <li key={x.id} className="card">
                {x.status === 'approved' ? <Link to={`/events/${x.eventId}`}>{x.title}</Link> : <strong>{x.title}</strong>}
                <p className="wk-meta">
                  {x.startsAt ? `${dayLabel(x.startsAt)} · ` : ''}
                  {x.status === 'pending' ? 'Waiting for an admin to check it' : x.status === 'approved' ? 'Published' : 'Not published'}
                </p>
                {x.note ? <p>Note from the admin: {x.note}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!all ? <SkeletonEvents /> : <List events={all} empty={scope === 'weekend' ? 'Nothing listed for this weekend with those filters. Try "Coming up".' : 'Nothing listed with those filters.'} />}

      {/* Below the list on purpose: the filters above apply to events, not to what other modules add here. */}
      <Slot name="things-to-do-bottom" />
    </main>
  );
}

interface Detail {
  event: Ev & { description: string; tickets: { name: string; price: number; currency: string; availability: string }[]; capacity: number | null; full: boolean; ageRange: string | null; attendanceMode: string; onlineUrl: string | null; rsvpUrl: string | null; performers: string[]; recurrenceText: string | null; venueBusinessId: string | null; organizerBusinessId: string | null; locationNote: string | null };
  dates: { date: string; startsAt: string }[];
  mine: { status: string; showMyName: boolean } | null;
}

function EventPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { user } = useSession();
  const [d, setD] = useState<Detail | null>(null);
  const [missing, setMissing] = useState(false);
  const [msg, setMsg] = useState('');
  const [showName, setShowName] = useState(false);
  const occurrence = params.get('occurrence') ?? '';

  function load() {
    api<Detail>(`/api/m/weekend-events/events/${id}${occurrence ? `?occurrence=${occurrence}` : ''}`)
      .then((x) => { setD(x); setShowName(x.mine?.showMyName ?? false); })
      .catch(() => setMissing(true));
  }
  useEffect(load, [id, occurrence]);
  useEffect(() => { if (d) { document.title = `${d.event.title} | Fergie`; track({ eventType: 'page_view', entityType: 'event', entityId: d.event.id }); } }, [d?.event.id]);

  async function rsvp(status: 'going' | 'interested' | 'cancelled') {
    setMsg('');
    try {
      await api('/api/m/weekend-events/rsvp', { method: 'POST', body: { eventId: id, occurrence: d?.event.occurrence ?? '', status, showMyName: showName } });
      setMsg(status === 'going' ? 'You are on the list.' : status === 'interested' ? 'Saved as interested.' : 'Removed from your plans.');
      load();
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : 'That did not work. Try again.');
    }
  }

  async function share() {
    const url = window.location.href;
    track({ eventType: 'share', entityType: 'event', entityId: id });
    if (navigator.share) await navigator.share({ title: d?.event.title, url }).catch(() => undefined);
    else { try { await navigator.clipboard.writeText(url); setMsg('Link copied.'); } catch { setMsg('Copy the address from your browser bar to share it.'); } }
  }

  if (missing) return <main><h1>We could not find that event</h1><p><Link to="/events">See what is on</Link></p></main>;
  if (!d) return <SkeletonPage />;
  const e = d.event;
  const my = d.mine?.status;

  return (
    <main className="wk-detail">
      <p><Link to="/events">All events</Link></p>
      <h1>{e.title}</h1>
      <Badges e={e} />
      {e.eventStatus === 'cancelled' ? <p role="alert"><strong>This event was cancelled.</strong></p> : null}
      <dl>
        <dt>When</dt><dd>{dayLabel(e.startsAt)}, {timeLabel(e.startsAt)}{e.endsAt ? ` to ${timeLabel(e.endsAt)}` : ''}{e.recurrenceText ? ` (${e.recurrenceText})` : ''}</dd>
        <dt>Where</dt><dd>{e.venueBusinessId ? <Link to={`/business/${e.venueBusinessId}`}>{e.where}</Link> : e.where}{e.locationNote && e.locationNote !== e.where ? `, ${e.locationNote}` : ''}</dd>
        {e.organizer ? <><dt>Hosted by</dt><dd>{e.organizerBusinessId ? <Link to={`/business/${e.organizerBusinessId}`}>{e.organizer}</Link> : e.organizer}</dd></> : null}
        {e.performers.length ? <><dt>With</dt><dd>{e.performers.join(', ')}</dd></> : null}
        {e.ageRange ? <><dt>Ages</dt><dd>{e.ageRange}</dd></> : null}
        <dt>Cost</dt><dd>{e.free ? 'Free' : e.tickets.length ? e.tickets.map((t) => `${t.name}: $${t.price}`).join(', ') : 'See organizer'}</dd>
        {e.onlineUrl ? <><dt>Online</dt><dd><a href={e.onlineUrl}>Join link</a></dd></> : null}
      </dl>
      <p>{e.description}</p>

      {d.dates.length > 1 ? (
        <p>
          <label>
            Pick a date{' '}
            <select value={e.occurrence} onChange={(ev) => setParams({ occurrence: ev.target.value })}>
              {d.dates.map((x) => <option key={x.date} value={x.date}>{dayLabel(x.startsAt)}</option>)}
            </select>
          </label>
        </p>
      ) : null}

      {e.eventStatus === 'cancelled' ? null : e.rsvpUrl ? (
        <p><a className="button" href={e.rsvpUrl}>Book on the organizer's site</a></p>
      ) : (
        <section className="wk-rsvp" aria-labelledby="rsvp-h">
          <h2 id="rsvp-h">Will you come?</h2>
          <p className="wk-meta">
            {e.going >= 5 ? `${e.going} people are going.` : 'Be one of the first to say you are going.'}
            {e.capacity ? ` Room for ${e.capacity}.` : ''}
          </p>
          {user ? (
            <>
              <p>
                <label>
                  <input type="checkbox" checked={showName} onChange={(ev) => setShowName(ev.target.checked)} /> Let the organizer see my first name
                </label>
              </p>
              <div className="wk-actions">
                <button type="button" onClick={() => rsvp('going')} disabled={e.full && my !== 'going'} aria-pressed={my === 'going'}>{my === 'going' ? 'You are going' : e.full ? 'Full' : "I'm going"}</button>
                <button type="button" className="ghost" onClick={() => rsvp('interested')} aria-pressed={my === 'interested'}>{my === 'interested' ? 'Interested' : 'Maybe'}</button>
                {my && my !== 'cancelled' ? <button type="button" className="ghost" onClick={() => rsvp('cancelled')}>Cancel my plan</button> : null}
              </div>
            </>
          ) : (
            <p><SignInLink>Sign in</SignInLink> to say you are going.</p>
          )}
          {msg ? <p role="status">{msg}</p> : null}
        </section>
      )}

      <div className="wk-actions">
        <button type="button" className="ghost" onClick={share}>Share this event</button>
        <a className="button ghost" href={`/api/m/weekend-events/events/${e.id}/calendar.ics${e.occurrence ? `?occurrence=${e.occurrence}` : ''}`}>Add to calendar</a>
      </div>
    </main>
  );
}

function Suggest() {
  const { user } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [done, setDone] = useState<null | { published?: boolean; id?: string }>(null);
  const isAdmin = user?.role === 'admin';
  useEffect(() => { document.title = `${user?.role === 'admin' ? 'Add an event' : 'Suggest an event'} | Fergie`; }, [user]);

  if (!user) return <main><h1>Suggest an event</h1><p><SignInLink>Sign in</SignInLink> to suggest an event.</p></main>;
  if (done)
    return (
      <main>
        <h1>Thank you</h1>
        {done.published ? (
          <p>The event is published now. Events added by admins don't wait for review.</p>
        ) : (
          <p>An admin will check your event before it appears. You can follow it under "Events you suggested" on the Things to do page.</p>
        )}
        <p>
          {done.published && done.id && <><button type="button" onClick={() => navigate(`/events/${done.id}`)}>See the event</button>{' '}</>}
          <button type="button" className={done.published ? 'ghost' : ''} onClick={() => navigate('/events')}>Back to events</button>
        </p>
      </main>
    );

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    setError('');
    try {
      const r = await api<{ ok: boolean; published?: boolean; id?: string }>('/api/m/weekend-events/events', {
        method: 'POST',
        body: { title: f.get('title'), type: f.get('type'), date: f.get('date'), startTime: f.get('startTime'), endTime: f.get('endTime') || '', locationText: f.get('locationText'), description: f.get('description'), isFree: f.get('isFree') === 'yes' },
      });
      setDone(r);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'That did not work. Check the form and try again.');
    }
  }

  return (
    <main>
      <h1>{isAdmin ? 'Add an event' : 'Suggest an event'}</h1>
      {isAdmin && <p>As an admin, your event is published as soon as you send it.</p>}
      <form onSubmit={submit} className="stack">
        <label>Name of the event<input name="title" required minLength={3} maxLength={120} /></label>
        <label>Kind of event
          <select name="type" defaultValue="meeting">{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <label>Date<input name="date" type="date" required min={new Date().toLocaleDateString('en-CA')} /></label>
        <label>Starts<input name="startTime" type="time" required /></label>
        <label>Ends (optional)<input name="endTime" type="time" /></label>
        <label>Where<input name="locationText" required minLength={2} maxLength={160} /></label>
        <label>What is it about?<textarea name="description" required minLength={5} maxLength={1000} rows={4} /></label>
        <label>Cost
          <select name="isFree" defaultValue="yes"><option value="yes">Free</option><option value="no">There is a cost</option></select>
        </label>
        {error ? <p role="alert" className="error">{error}</p> : null}
        <button type="submit">{isAdmin ? 'Publish event' : 'Send for review'}</button>
      </form>
    </main>
  );
}

/** Home page strip: the next few things this weekend. Empty if there is nothing. */
function ThisWeekend() {
  const [events, setEvents] = useState<Ev[]>([]);
  useEffect(() => {
    api<Listing>('/api/m/weekend-events/events?scope=weekend&limit=12').then((d) => setEvents([...d.events, ...d.elsewhere].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 8))).catch(() => undefined);
  }, []);
  if (!events.length) return null;
  return (
    <section aria-labelledby="home-weekend">
      <h2 id="home-weekend">This weekend in Fergie</h2>
      <ul className="wk-strip">
        {events.map((e) => <li key={e.id + e.occurrence}><Card e={e} compact /></li>)}
      </ul>
      <p><Link to="/events">See everything that is on</Link></p>
    </section>
  );
}

/** Business page: what is happening at, or run by, this business. */
function EventsHere({ businessId }: { businessId?: string }) {
  const [events, setEvents] = useState<Ev[]>([]);
  useEffect(() => {
    if (businessId) api<{ events: Ev[] }>(`/api/m/weekend-events/business/${businessId}`).then((d) => setEvents(d.events)).catch(() => undefined);
  }, [businessId]);
  if (!events.length) return null;
  return (
    <section aria-labelledby="events-here">
      <h2 id="events-here">What is on here</h2>
      <ul className="wk-list">{events.map((e) => <li key={e.id + e.occurrence}><Card e={e} compact /></li>)}</ul>
    </section>
  );
}

const mod: ModuleWeb = {
  id: 'weekend-events',
  routes: [
    { path: '/events', element: <Hub /> },
    { path: '/events/new', element: <Suggest /> },
    { path: '/events/:id', element: <EventPage /> },
  ],
  nav: [{ label: 'Things to do', to: '/events' }],
  slots: {
    'home-sections': () => <ThisWeekend />,
    'business-page-sidebar': (props) => <EventsHere businessId={props.businessId as string | undefined} />,
  },
};

export default mod;
