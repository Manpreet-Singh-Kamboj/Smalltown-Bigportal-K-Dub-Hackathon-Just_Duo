// Modules may import ONLY from '@web-platform'.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError, track, useSession, type ModuleWeb, SignInLink, SkeletonPage, SkeletonExperiences } from '@web-platform';
import './elders.css';

const API = '/api/m/elder-connections';
const TZ = 'America/Toronto';
const when = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const shortWhen = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(iso));

interface Host { id: string; kind: string; name: string; about: string; neighbourhood: string | null; businessId: string | null }
interface ExpCard { id: string; title: string; category: string; summary: string; durationMinutes: number; free: boolean; minAge: number | null; host: Host; nextStarts: string; nextSpotsLeft: number }
interface Offer { id: string; name: string; neighbourhood: string | null; headline: string; topics: string[]; about: string; availability: string; meet: string; yearsInTown: string | null }
const KIND: Record<string, string> = { business: 'Local business', group: 'Community group', elder: 'Neighbour' };

function ExperienceCard({ e, labels }: { e: ExpCard; labels: Record<string, string> }) {
  return (
    <article className={`ec-card ec-cat-${e.category}`}>
      <div className="ec-band"><span>{labels[e.category] ?? e.category}</span><span>{shortWhen(e.nextStarts)}</span></div>
      <div className="ec-body">
        <h3><Link to={`/community-connections/experiences/${e.id}`}>{e.title}</Link></h3>
        <p className="ec-meta">{e.host.name}{e.host.neighbourhood ? ` · ${e.host.neighbourhood.replace('-', ' ')}` : ''}</p>
        <p>{e.summary}</p>
        <p className="ec-meta">{e.durationMinutes} min · Free{e.minAge ? ` · ages ${e.minAge}+` : ''}{e.nextSpotsLeft <= 3 ? ` · ${e.nextSpotsLeft ? `${e.nextSpotsLeft} places left` : 'full'}` : ''}</p>
      </div>
    </article>
  );
}

function OfferCard({ o }: { o: Offer }) {
  return (
    <article className="ec-card">
      <div className="ec-band"><span>{o.name}</span><span>{o.neighbourhood ? o.neighbourhood.replace('-', ' ') : 'Fergie'}</span></div>
      <div className="ec-body">
        <h3><Link to={`/community-connections/offers/${o.id}`}>{o.headline}</Link></h3>
        <ul className="ec-topics">{o.topics.map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="ec-meta">{o.availability}</p>
      </div>
    </article>
  );
}

function Hub() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'experiences';
  const category = params.get('category') ?? '';
  const [exps, setExps] = useState<{ categories: Record<string, string>; experiences: ExpCard[] } | null>(null);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [hosts, setHosts] = useState<(Host & { experiences: number })[] | null>(null);

  useEffect(() => { document.title = 'Community Connections | Fergie'; }, []);
  useEffect(() => { api<typeof exps>(`${API}/experiences${category ? `?category=${category}` : ''}`).then(setExps); }, [category]);
  useEffect(() => {
    if (tab === 'mentors' && !offers) api<{ offers: Offer[] }>(`${API}/offers`).then((d) => setOffers(d.offers));
    if (tab === 'hosts' && !hosts) api<{ hosts: (Host & { experiences: number })[] }>(`${API}/hosts`).then((d) => setHosts(d.hosts));
  }, [tab, offers, hosts]);
  const setTab = (t: string) => setParams(t === 'experiences' ? {} : { tab: t }, { replace: true });

  return (
    <main>
      <section className="ec-hero">
        <h1>Community Connections</h1>
        <p>Farmers, makers and the people who remember Fergie open their doors. Visit a barn, learn to can tomatoes, hear a story, or ask someone with a lifetime of skill to show you how.</p>
        <p className="ec-actions">
          <Link className="button ghost" to="/community-connections/me">My page</Link>{' '}
          <Link className="button ghost" to="/community-connections/become-host">Become a host</Link>{' '}
          <Link className="button ghost" to="/community-connections/offer">Offer to mentor</Link>
        </p>
      </section>

      <div className="ec-tabs" role="group" aria-label="What to look at">
        <button type="button" className={tab === 'experiences' ? '' : 'ghost'} aria-pressed={tab === 'experiences'} onClick={() => setTab('experiences')}>Things to do</button>
        <button type="button" className={tab === 'mentors' ? '' : 'ghost'} aria-pressed={tab === 'mentors'} onClick={() => setTab('mentors')}>Someone to learn from</button>
        <button type="button" className={tab === 'hosts' ? '' : 'ghost'} aria-pressed={tab === 'hosts'} onClick={() => setTab('hosts')}>Hosts</button>
      </div>

      {tab === 'experiences' ? (
        <>
          {exps ? (
            <ul className="chips" aria-label="Kind of experience">
              <li><button type="button" className="chip" aria-pressed={!category} onClick={() => setParams({}, { replace: true })}>All</button></li>
              {Object.entries(exps.categories).map(([k, v]) => <li key={k}><button type="button" className="chip" aria-pressed={category === k} onClick={() => setParams({ category: k }, { replace: true })}>{v}</button></li>)}
            </ul>
          ) : null}
          {!exps ? <SkeletonExperiences count={3} /> : exps.experiences.length ? <ul className="ec-grid">{exps.experiences.map((e) => <li key={e.id}><ExperienceCard e={e} labels={exps.categories} /></li>)}</ul> : <p>Nothing coming up in that group yet.</p>}
        </>
      ) : null}

      {tab === 'mentors' ? (
        <>
          <p>These neighbours have said what they would like to pass on. Say hello, and they decide whether to reply. You never see anyone's phone or address.</p>
          {!offers ? <SkeletonExperiences count={3} /> : <ul className="ec-grid">{offers.map((o) => <li key={o.id}><OfferCard o={o} /></li>)}</ul>}
        </>
      ) : null}

      {tab === 'hosts' ? (
        !hosts ? <SkeletonExperiences count={3} /> : (
          <ul className="ec-grid">
            {hosts.map((h) => (
              <li key={h.id}>
                <article className="ec-card">
                  <div className="ec-band"><span>{KIND[h.kind] ?? h.kind}</span><span>{h.experiences} coming up</span></div>
                  <div className="ec-body"><h3><Link to={`/community-connections/hosts/${h.id}`}>{h.name}</Link></h3><p>{h.about}</p></div>
                </article>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </main>
  );
}

interface ExpDetail {
  experience: { id: string; title: string; category: string; summary: string; description: string; durationMinutes: number; capacity: number; accessibility: string; bring: string; minAge: number | null; free: boolean; sessions: { id: string; starts: string; spotsLeft: number; mine: number }[] };
  host: Host;
  meetNote: string;
}

function ExperiencePage() {
  const { id } = useParams();
  const { user } = useSession();
  const [d, setD] = useState<ExpDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [msg, setMsg] = useState('');
  const [party, setParty] = useState(1);

  const load = useCallback(() => { api<ExpDetail>(`${API}/experiences/${id}`).then(setD).catch(() => setMissing(true)); }, [id]);
  useEffect(load, [load]);
  useEffect(() => { if (d) { document.title = `${d.experience.title} | Community Connections`; track({ eventType: 'page_view', entityType: 'experience', entityId: d.experience.id }); } }, [d?.experience.id]);

  async function rsvp(sessionId: string, status: 'going' | 'cancelled') {
    setMsg('');
    try {
      await api(`${API}/rsvp`, { method: 'POST', body: { experienceId: id, sessionId, status, partySize: party } });
      setMsg(status === 'going' ? 'You are on the list. See you there.' : 'Your place was cancelled.');
      load();
    } catch (e) { setMsg(e instanceof ApiError ? e.message : 'That did not work. Try again.'); }
  }
  async function share() {
    track({ eventType: 'share', entityType: 'experience', entityId: id });
    if (navigator.share) await navigator.share({ title: d?.experience.title, url: location.href }).catch(() => undefined);
    else { try { await navigator.clipboard.writeText(location.href); setMsg('Link copied.'); } catch { setMsg('Copy the address from your browser bar to share it.'); } }
  }

  if (missing) return <main><h1>We could not find that</h1><p><Link to="/community-connections">Back to Community Connections</Link></p></main>;
  if (!d) return <SkeletonPage />;
  const e = d.experience;
  return (
    <main className="ec-detail">
      <p><Link to="/community-connections">Community Connections</Link></p>
      <h1>{e.title}</h1>
      <p>Hosted by <Link to={`/community-connections/hosts/${d.host.id}`}>{d.host.name}</Link>{d.host.businessId ? <> · <Link to={`/business/${d.host.businessId}`}>business page</Link></> : null}</p>
      <p>{e.description}</p>
      <dl>
        <dt>Time</dt><dd>About {e.durationMinutes} minutes</dd>
        <dt>Cost</dt><dd>Free</dd>
        <dt>Access</dt><dd>{e.accessibility}</dd>
        <dt>Bring</dt><dd>{e.bring}</dd>
        {e.minAge ? <><dt>Ages</dt><dd>{e.minAge} and over</dd></> : null}
        <dt>Group size</dt><dd>Up to {e.capacity}</dd>
      </dl>
      <p className="ec-note">{d.meetNote}</p>

      <h2>Pick a day</h2>
      {user ? <p><label>How many people are coming? <select value={party} onChange={(ev) => setParty(Number(ev.target.value))}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</select></label></p> : <p><SignInLink>Sign in</SignInLink> to reserve a place.</p>}
      <ul className="ec-sessions">
        {e.sessions.map((s) => (
          <li key={s.id} className="ec-session">
            <span><strong>{when(s.starts)}</strong><br /><span className="ec-meta">{s.mine ? `You have ${s.mine} ${s.mine === 1 ? 'place' : 'places'}` : s.spotsLeft ? `${s.spotsLeft} places left` : 'Full'}</span></span>
            {user ? (s.mine ? <button type="button" className="ghost" onClick={() => rsvp(s.id, 'cancelled')}>Cancel my place</button> : <button type="button" disabled={!s.spotsLeft} onClick={() => rsvp(s.id, 'going')}>{s.spotsLeft ? 'Reserve a place' : 'Full'}</button>) : null}
          </li>
        ))}
      </ul>
      {msg ? <p role="status">{msg}</p> : null}
      <p><button type="button" className="ghost" onClick={share}>Share this</button></p>
    </main>
  );
}

function HostPage() {
  const { id } = useParams();
  const [d, setD] = useState<{ host: Host; experiences: { id: string; title: string; summary: string; category: string; nextStarts: string }[] } | null>(null);
  useEffect(() => { api<typeof d>(`${API}/hosts/${id}`).then(setD).catch(() => setD(null)); }, [id]);
  if (!d) return <SkeletonPage />;
  return (
    <main>
      <p><Link to="/community-connections?tab=hosts">All hosts</Link></p>
      <h1>{d.host.name}</h1>
      <p className="ec-meta">{KIND[d.host.kind]}{d.host.businessId ? <> · <Link to={`/business/${d.host.businessId}`}>See their business page</Link></> : null}</p>
      <p>{d.host.about}</p>
      <h2>Coming up</h2>
      {d.experiences.length ? <ul className="ec-grid">{d.experiences.map((e) => <li key={e.id}><article className={`ec-card ec-cat-${e.category}`}><div className="ec-band"><span>{shortWhen(e.nextStarts)}</span></div><div className="ec-body"><h3><Link to={`/community-connections/experiences/${e.id}`}>{e.title}</Link></h3><p>{e.summary}</p></div></article></li>)}</ul> : <p>Nothing scheduled right now.</p>}
    </main>
  );
}

function OfferPage() {
  const { id } = useParams();
  const { user } = useSession();
  const [d, setD] = useState<{ offer: Offer; isMine: boolean; myIntro: string | null } | null>(null);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => { api<typeof d>(`${API}/offers/${id}`).then(setD).catch(() => setD(null)); }, [id]);
  useEffect(load, [load]);
  if (!d) return <SkeletonPage />;
  const o = d.offer;

  async function hello(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const message = String(new FormData(ev.currentTarget).get('message'));
    try { await api(`${API}/offers/${id}/intro`, { method: 'POST', body: { message } }); setMsg('Sent. They will reply here if they would like to talk.'); load(); }
    catch (e) { setMsg(e instanceof ApiError ? e.message : 'That did not work. Try again.'); }
  }
  return (
    <main className="ec-detail">
      <p><Link to="/community-connections?tab=mentors">Someone to learn from</Link></p>
      <h1>{o.name}: {o.headline}</h1>
      <ul className="ec-topics">{o.topics.map((t) => <li key={t}>{t}</li>)}</ul>
      <p>{o.about}</p>
      <dl><dt>When</dt><dd>{o.availability}</dd>{o.neighbourhood ? <><dt>Where</dt><dd>{o.neighbourhood.replace('-', ' ')}</dd></> : null}</dl>
      <p className="ec-note">{o.meet} We only show first names. Nobody sees your contact details unless you choose to share them in person.</p>
      {d.isMine ? <p>This is your profile.</p> : !user ? <p><SignInLink>Sign in</SignInLink> to say hello.</p> : d.myIntro ? <p role="status">You asked {o.name}: {d.myIntro === 'pending' ? 'waiting for a reply.' : d.myIntro === 'accepted' ? 'they would be glad to talk. Arrange a time in a public place.' : 'they are not able to this time. Thank you for asking.'}</p> : (
        <form onSubmit={hello} className="stack">
          <label>Say hello and what you would like to learn<textarea name="message" required minLength={10} maxLength={400} rows={4} /></label>
          <button type="submit">Send</button>
        </form>
      )}
      {msg ? <p role="status">{msg}</p> : null}
    </main>
  );
}

interface Mine {
  plans: { experienceId: string; title: string; starts: string; partySize: number }[];
  hosts: { id: string; name: string; status: string }[];
  offer: { id: string; headline: string; status: string } | null;
  incoming: { id: string; message: string; status: string }[];
  sent: { status: string; to: string }[];
}
interface Summary { minGroup: number; experiences: { id: string; title: string; status: string; sessions: { id: string; starts: string; capacity: number; going: number | null }[] }[] }

/** Plain words for a review status. */
const statusWords = (s: string) => (s === 'pending' ? 'waiting for an admin to check it' : s === 'approved' ? 'live' : s === 'rejected' ? 'not published' : s);

function Section({ title, children }: { title: string; children: ReactNode }) { return <section aria-label={title}><h2>{title}</h2>{children}</section>; }

function HostSummary({ hostId, onAdd }: { hostId: string; onAdd: () => void }) {
  const [s, setS] = useState<Summary | null>(null);
  useEffect(() => { api<Summary>(`${API}/hosts/${hostId}/summary`).then(setS).catch(() => undefined); }, [hostId]);
  if (!s) return null;
  return (
    <div>
      {s.experiences.map((e) => (
        <div key={e.id} className="ec-note">
          <strong>{e.title}</strong>{e.status !== 'approved' ? ` (${statusWords(e.status)})` : ' (live)'}
          <ul>{e.sessions.map((x) => <li key={x.id}>{shortWhen(x.starts)}: {x.going === null ? `fewer than ${s.minGroup} booked so far` : `${x.going} of ${x.capacity} places taken`}</li>)}</ul>
        </div>
      ))}
      <p className="ec-meta">We only show counts of {s.minGroup} or more. You never see who is coming.</p>
      <button type="button" className="ghost" onClick={onAdd}>Add an experience</button>
    </div>
  );
}

function AddExperience({ hostId, done }: { hostId: string; done: () => void }) {
  const [error, setError] = useState('');
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const dates = String(f.get('dates')).split(/\n/).map((x) => x.trim()).filter(Boolean);
    try {
      await api(`${API}/experiences`, {
        method: 'POST',
        body: {
          hostId, title: f.get('title'), category: f.get('category'), summary: f.get('summary'), description: f.get('description'),
          durationMinutes: Number(f.get('minutes')), capacity: Number(f.get('capacity')), accessibility: f.get('accessibility'), bring: f.get('bring') || 'Nothing needed',
          minAge: f.get('minAge') ? Number(f.get('minAge')) : null, sessions: dates.map((d) => new Date(d).toISOString()),
        },
      });
      done();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Check the form. Dates look like 2026-12-12 10:00'); }
  }
  return (
    <form onSubmit={submit} className="stack">
      <label>Title<input name="title" required minLength={5} maxLength={120} /></label>
      <label>Kind<select name="category"><option value="farm_visit">Farm visit</option><option value="food_skills">Food skills</option><option value="craft">Crafts</option><option value="stories">Stories</option><option value="garden">Garden</option><option value="music">Music</option><option value="history">History</option></select></label>
      <label>One line about it<input name="summary" required minLength={10} maxLength={200} /></label>
      <label>What happens<textarea name="description" required minLength={20} maxLength={1000} rows={4} /></label>
      <label>Minutes<input name="minutes" type="number" min={15} max={480} defaultValue={90} required /></label>
      <label>Most people you can take<input name="capacity" type="number" min={1} max={50} defaultValue={10} required /></label>
      <label>Access (steps, seating, ground)<input name="accessibility" required minLength={3} maxLength={200} /></label>
      <label>What to bring<input name="bring" maxLength={200} /></label>
      <label>Youngest age (leave empty for all ages)<input name="minAge" type="number" min={5} max={18} /></label>
      <label>Dates and start times, one per line, like 2026-12-12T10:00<textarea name="dates" required rows={3} placeholder="2026-12-12T10:00" /></label>
      {error ? <p role="alert" className="error">{error}</p> : null}
      <button type="submit">Send for review</button>
    </form>
  );
}

function MePage() {
  const { user } = useSession();
  const [m, setM] = useState<Mine | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => { api<Mine>(`${API}/mine`).then(setM); }, []);
  useEffect(() => { document.title = 'My Community Connections'; if (user) load(); }, [user, load]);
  if (!user) return <main><h1>My page</h1><p><SignInLink>Sign in</SignInLink> to see your plans.</p></main>;
  if (!m) return <SkeletonPage />;
  const decide = async (id: string, decision: 'accepted' | 'declined') => { await api(`${API}/intros/${id}/decide`, { method: 'POST', body: { decision } }); load(); };
  return (
    <main>
      <p><Link to="/community-connections">Community Connections</Link></p>
      <h1>My page</h1>
      <Section title="Places I have reserved">
        {m.plans.length ? <ul>{m.plans.map((p) => <li key={p.experienceId + p.starts}><Link to={`/community-connections/experiences/${p.experienceId}`}>{p.title}</Link>, {when(p.starts)} ({p.partySize})</li>)}</ul> : <p>Nothing reserved. <Link to="/community-connections">Find something to do</Link>.</p>}
      </Section>
      <Section title="My mentoring profile">
        {m.offer ? <p>{m.offer.headline} ({m.offer.status === 'approved' ? <Link to={`/community-connections/offers/${m.offer.id}`}>live</Link> : statusWords(m.offer.status)})</p> : <p>You have not offered anything yet. <Link to="/community-connections/offer">Write your profile</Link>.</p>}
        {m.incoming.length ? (
          <>
            <h3>People who would like to talk</h3>
            <ul>{m.incoming.map((i) => (
              <li key={i.id}>"{i.message}" {i.status === 'pending' ? <><button type="button" onClick={() => decide(i.id, 'accepted')}>Yes, glad to</button> <button type="button" className="ghost" onClick={() => decide(i.id, 'declined')}>Not this time</button></> : <em>({i.status === 'accepted' ? 'you said yes' : 'you said not this time'})</em>}</li>
            ))}</ul>
            <p className="ec-meta">You never see who asks until you say yes, and then only what they chose to say. Meet in a public place.</p>
          </>
        ) : null}
      </Section>
      <Section title="Places I host">
        {m.hosts.length ? m.hosts.map((h) => (
          <div key={h.id}>
            <h3>{h.name} ({statusWords(h.status)})</h3>
            {h.status === 'approved' ? (adding === h.id ? <AddExperience hostId={h.id} done={() => { setAdding(null); setMsg('Sent for review. An admin will check it before it shows.'); load(); }} /> : <HostSummary hostId={h.id} onAdd={() => setAdding(h.id)} />) : <p>{h.status === 'rejected' ? 'An admin did not publish this host. You can send a new application.' : 'Waiting for an admin to check this. It can take a little while, and you will see it change here.'}</p>}
          </div>
        )) : <p>You do not host anything yet. <Link to="/community-connections/become-host">Become a host</Link>.</p>}
        {msg ? <p role="status">{msg}</p> : null}
      </Section>
      {m.sent.length ? <Section title="People I asked"><ul>{m.sent.map((s, i) => <li key={i}>{s.to}: {s.status === 'pending' ? 'waiting for a reply' : s.status === 'accepted' ? 'they would be glad to talk' : 'not able this time'}</li>)}</ul></Section> : null}
    </main>
  );
}

function Simple({ title, children }: { title: string; children: ReactNode }) { return <main><p><Link to="/community-connections">Community Connections</Link></p><h1>{title}</h1>{children}</main>; }

function BecomeHost() {
  const { user } = useSession();
  const [kind, setKind] = useState<'business' | 'group' | 'elder'>('elder');
  const [mine, setMine] = useState<{ id: string; name: string }[]>([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { document.title = 'Become a host | Community Connections'; if (user) api<{ businesses: { id: string; name: string }[] }>('/api/me/businesses').then((d) => setMine(d.businesses)).catch(() => undefined); }, [user]);
  if (!user) return <Simple title="Become a host"><p><SignInLink>Sign in</SignInLink> to apply.</p></Simple>;
  if (done) return <Simple title="Thank you"><p>An admin will look at your application. Once approved you can add experiences from <Link to="/community-connections/me">your page</Link>.</p></Simple>;
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const body = kind === 'business' ? { kind, businessId: f.get('businessId'), about: f.get('about') } : kind === 'group' ? { kind, name: f.get('name'), about: f.get('about') } : { kind, about: f.get('about') };
    try { await api(`${API}/hosts`, { method: 'POST', body }); setDone(true); } catch (e) { setError(e instanceof ApiError ? e.message : 'Check the form and try again.'); }
  }
  return (
    <Simple title="Become a host">
      <p>Open your barn, your kitchen, your workshop or your memory to neighbours. An admin reviews every host first.</p>
      <form onSubmit={submit} className="stack">
        <label>Who is hosting?
          <select value={kind} onChange={(ev) => setKind(ev.target.value as typeof kind)}>
            <option value="elder">Me, as a neighbour</option>
            <option value="group">A community group</option>
            {mine.length ? <option value="business">One of my businesses</option> : null}
          </select>
        </label>
        {kind === 'business' ? <label>Which business?<select name="businessId">{mine.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label> : null}
        {kind === 'group' ? <label>Name of the group<input name="name" required minLength={3} maxLength={100} /></label> : null}
        <label>What would you like to share? <textarea name="about" required minLength={10} maxLength={500} rows={4} /></label>
        {error ? <p role="alert" className="error">{error}</p> : null}
        <button type="submit">Send for review</button>
      </form>
    </Simple>
  );
}

function OfferForm() {
  const { user } = useSession();
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { document.title = 'Offer to mentor | Community Connections'; }, []);
  if (!user) return <Simple title="Offer to mentor"><p><SignInLink>Sign in</SignInLink> to write your profile.</p></Simple>;
  if (done) return <Simple title="Thank you"><p>An admin will read your profile before it shows. Only your first name and last initial are public.</p></Simple>;
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    try {
      await api(`${API}/offers`, { method: 'POST', body: { headline: f.get('headline'), about: f.get('about'), topics: String(f.get('topics')).split(',').map((t) => t.trim()).filter(Boolean), availability: f.get('availability'), neighbourhood: f.get('neighbourhood') || null } });
      setDone(true);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Check the form and try again.'); }
  }
  return (
    <Simple title="Offer to mentor">
      <p>Tell younger neighbours what you could teach or talk about. Only your first name and last initial show. People can say hello, and you decide whether to reply.</p>
      <form onSubmit={submit} className="stack">
        <label>What you can offer, in a line<input name="headline" required minLength={10} maxLength={100} /></label>
        <label>A little more<textarea name="about" required minLength={20} maxLength={600} rows={4} /></label>
        <label>Topics, separated by commas<input name="topics" required placeholder="Gardening, Seeds, Canning" /></label>
        <label>When you are free<input name="availability" required maxLength={100} placeholder="Weekday afternoons" /></label>
        <label>Part of town (optional)<select name="neighbourhood" defaultValue=""><option value="">Prefer not to say</option><option value="downtown">Downtown</option><option value="mill-flats">Mill Flats</option><option value="north-ward">North Ward</option><option value="bardsley-corners">Bardsley Corners</option><option value="orchard-hill">Orchard Hill</option><option value="rural">Rural</option></select></label>
        {error ? <p role="alert" className="error">{error}</p> : null}
        <button type="submit">Send for review</button>
      </form>
    </Simple>
  );
}

/** Things to do page: the next few Community Connections experiences. */
function HomeStrip() {
  const [d, setD] = useState<{ categories: Record<string, string>; experiences: ExpCard[] } | null>(null);
  useEffect(() => { api<typeof d>(`${API}/experiences`).then(setD).catch(() => undefined); }, []);
  if (!d?.experiences.length) return null;
  return (
    <section aria-labelledby="home-elders">
      <h2 id="home-elders">Community Connections</h2>
      <p>Meet the people who make Fergie: barn visits, canning lessons and stories, hosted by farmers, makers and long-time neighbours.</p>
      <ul className="ec-strip">{d.experiences.slice(0, 6).map((e) => <li key={e.id}><ExperienceCard e={e} labels={d.categories} /></li>)}</ul>
      <p><Link to="/community-connections">See all Community Connections</Link></p>
    </section>
  );
}

/** Business page: if this business hosts visits, say so. */
function VisitHere({ businessId }: { businessId?: string }) {
  const [h, setH] = useState<(Host & { experiences: number }) | null>(null);
  useEffect(() => { if (businessId) api<{ hosts: (Host & { experiences: number })[] }>(`${API}/hosts`).then((d) => setH(d.hosts.find((x) => x.businessId === businessId) ?? null)).catch(() => undefined); }, [businessId]);
  if (!h?.experiences) return null;
  return (
    <section aria-labelledby="visit-here">
      <h2 id="visit-here">Visit and learn</h2>
      <p>{h.name} opens its doors to neighbours: {h.experiences} {h.experiences === 1 ? 'experience' : 'experiences'} coming up.</p>
      <p><Link className="button ghost" to={`/community-connections/hosts/${h.id}`}>See what is on</Link></p>
    </section>
  );
}

/** Old /elders links keep working: send them to the same page under the new name. */
function OldAddress() {
  const { pathname, search } = useLocation();
  return <Navigate to={pathname.replace('/elders', '/community-connections') + search} replace />;
}

const mod: ModuleWeb = {
  id: 'elder-connections',
  routes: [
    { path: '/elders/*', element: <OldAddress /> },
    { path: '/community-connections', element: <Hub /> },
    { path: '/community-connections/me', element: <MePage /> },
    { path: '/community-connections/become-host', element: <BecomeHost /> },
    { path: '/community-connections/offer', element: <OfferForm /> },
    { path: '/community-connections/experiences/:id', element: <ExperiencePage /> },
    { path: '/community-connections/hosts/:id', element: <HostPage /> },
    { path: '/community-connections/offers/:id', element: <OfferPage /> },
  ],
  nav: [{ label: 'Community Connections', to: '/community-connections' }],
  slots: {
    'things-to-do-bottom': () => <HomeStrip />,
    'business-page-sidebar': (props) => <VisitHere businessId={props.businessId as string | undefined} />,
  },
};

export default mod;
