import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError, Slot, track } from '@web-platform';
import { BusinessCommunity } from './Community';
import { DoorSign, LogoPlate, categoryLook, prettyDate, prettyPlace } from './components';
import { DealsDialog, FlyerFirst } from './Flyers';
import { ManageBusiness } from './ManageBusiness';
import { PublicActions } from './PublicActions';
import type { BusinessDetail, OpenStatus } from './types';

const DAYS: [string, string][] = [
  ['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'],
  ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday'],
];

function clock(t: string) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'a.m.' : 'p.m.'}`;
}

// Plain-language labels for the premises facts in the seed (OpenStreetMap-style keys).
const FACT_LABELS: Record<string, (v: unknown) => string | null> = {
  wheelchair: (v) => ({ yes: 'Wheelchair accessible', limited: 'Limited wheelchair access', no: 'Not wheelchair accessible' })[String(v)] ?? null,
  toilets_wheelchair: (v) => (v === 'yes' ? 'Accessible washroom' : null),
  parking: (v) => (v && v !== 'no' ? `Parking: ${String(v).replace(/_/g, ' ')}` : null),
  indoor_seating: (v) => (v === 'yes' ? 'Indoor seating' : null),
  outdoor_seating: (v) => (v && v !== 'no' ? `Outdoor seating: ${String(v)}` : null),
  takeaway: (v) => (v === 'yes' ? 'Takeaway' : null),
  delivery: (v) => (v === 'yes' ? 'Delivery' : null),
  reservation: (v) => (v && v !== 'no' ? `Reservations: ${String(v)}` : null),
  kid_friendly: (v) => (v === 'yes' ? 'Good for kids' : null),
  dog: (v) => (v === 'yes' ? 'Dogs welcome' : v === 'outside' ? 'Dogs welcome outside' : null),
  internet_access: (v) => (v && v !== 'no' ? 'Internet access' : null),
};

function sourceNote(b: BusinessDetail, field: string) {
  const hits = (b.sources ?? []).filter((s) => s.fields.includes(field)).sort((a, z) => z.as_of.localeCompare(a.as_of));
  const s = hits[0];
  return s ? `From ${s.source}, as of ${prettyDate(s.as_of)}.` : null;
}

export function BusinessPage() {
  const { id } = useParams();
  const [data, setData] = useState<{ business: BusinessDetail; now: OpenStatus; people: { name: string; role: string }[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mine, setMine] = useState<{ canEdit: boolean; as: 'owner' | 'admin' | null; myClaim: 'pending' | 'rejected' | null; takedownRequested?: boolean }>({ canEdit: false, as: null, myClaim: null });
  const canEdit = mine.canEdit;
  const loadMine = () =>
    api<typeof mine>(`/api/businesses/${id}/mine`).then(setMine).catch(() => setMine({ canEdit: false, as: null, myClaim: null }));

  const reload = () =>
    api<typeof data>(`/api/businesses/${id}`).then((d) => {
      if (d) setData(d);
    });

  useEffect(() => {
    let live = true;
    setData(null);
    setError(null);
    api<typeof data>(`/api/businesses/${id}`)
      .then((d) => {
        if (!live || !d) return;
        setData(d);
        document.title = `${d.business.name} | Fergie`;
        // A visit that began at a printed QR code is counted as coming from "qr" (shown to owners only as a group).
        const fromQr = new URLSearchParams(window.location.search).get('src') === 'qr';
        track({ eventType: 'page_view', entityType: 'business', entityId: d.business.id, meta: fromQr ? { referrer: 'qr' } : undefined });
      })
      .catch((e) => live && setError(e instanceof ApiError && e.status === 404 ? 'missing' : 'failed'));
    void loadMine();
    return () => {
      live = false;
    };
  }, [id]);

  // Arriving from "My business" lands on the edit tools.
  useEffect(() => {
    if (data && canEdit && window.location.hash === '#manage') document.getElementById('manage')?.scrollIntoView();
  }, [data, canEdit]);

  if (error === 'missing')
    return (
      <main>
        <h1>We couldn't find that business</h1>
        <p>It may have closed, or the link may be wrong. <Link to="/">Search the directory</Link>.</p>
      </main>
    );
  if (error) return <main><p role="alert" className="error">This page didn't load. Refresh to try again.</p></main>;
  if (!data) return <main aria-busy="true"><p>Loading...</p></main>;

  const { business: b, now, people } = data;
  const out = (action: string) => track({ eventType: 'click_out', entityType: 'business', entityId: b.id, meta: { action } });
  const facts = Object.entries(b.attributes ?? {}).flatMap(([k, v]) => {
    const label = FACT_LABELS[k]?.(v);
    return label ? [label] : [];
  });
  const today = new Date().toLocaleDateString('en-CA', { weekday: 'long', timeZone: 'America/Toronto' });
  const liveDeals = (b.deals ?? []).filter((d) => !d.ends || d.ends >= new Date().toISOString().slice(0, 10));

  return (
    <main className="business-page">
      <p><Link to="/">Back to all places</Link></p>
      {b.taken_down && <p role="status" className="help-box"><strong>This page is hidden from the public site.</strong> Only people who run it can see it. You can put it back from "Page settings" below.</p>}

      <header className="shopfront" style={categoryLook(b.category)}>
        <LogoPlate name={b.name} logo={b.logo?.url} size="lg" />
        <div>
          <h1>{b.name}</h1>
          <p className="business-kind">
            {b.subcategory}
            {b.address?.neighbourhood ? `, ${prettyPlace(b.address.neighbourhood)}` : ''}
          </p>
        </div>
        <DoorSign status={now} large />
      </header>

      <nav className="actions" aria-label={`Contact ${b.name}`}>
        {b.phone && <a className="button" href={`tel:${b.phone.replace(/[^+\d]/g, '')}`} onClick={() => out('call')}>Call {b.phone}</a>}
        {b.website && <a className="button" href={b.website} target="_blank" rel="noopener noreferrer" onClick={() => out('website')}>Visit their website</a>}
        {b.booking_url && <a className="button" href={b.booking_url} target="_blank" rel="noopener noreferrer" onClick={() => out('booking')}>Book online</a>}
        {!b.phone && !b.website && !b.booking_url && <p>This business hasn't listed a phone or website yet.</p>}
      </nav>

      {b.description && (
        <section>
          <p className="lead">{b.description}</p>
          <p className="source">{sourceNote(b, 'description') ?? sourceNote(b, 'name')}</p>
        </section>
      )}

      <FlyerFirst business={b} onOpen={() => out('deals')} />

      {b.owner_content?.text && (
        <section aria-labelledby="owner-heading" className="owner-note">
          <h2 id="owner-heading">From the owner</h2>
          <p>{b.owner_content.text}</p>
          {b.owner_content.edited && <p className="source">Written by the verified owner on {prettyDate(b.owner_content.edited)}.</p>}
        </section>
      )}

      {(b.gallery?.length ?? 0) > 0 && !canEdit && (
        <section aria-labelledby="photos-heading">
          <h2 id="photos-heading">Photos</h2>
          <ul className="gallery">
            {b.gallery!.map((p) => (
              <li key={p.id}><img src={p.url} alt={p.alt || `${b.name}`} loading="lazy" /></li>
            ))}
          </ul>
          <p className="source">{sourceNote(b, 'gallery')}</p>
        </section>
      )}

      {canEdit && <ManageBusiness business={b} as={mine.as} takedownRequested={!!mine.takedownRequested} onChanged={() => { void reload(); void loadMine(); }} />}

      {liveDeals.length > 0 && (
        <section aria-labelledby="deals-heading">
          <h2 id="deals-heading">Current offers</h2>
          <ul>
            {liveDeals.map((d, i) => (
              <li key={i}>
                {d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer" onClick={() => out('deal')}>{d.text}</a> : d.text}
                {d.ends && <span className="source"> Until {prettyDate(d.ends)}.</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="two-col">
        <section aria-labelledby="hours-heading">
          <h2 id="hours-heading">Hours</h2>
          {b.hours ? (
            <table className="hours">
              <tbody>
                {DAYS.map(([key, name]) => {
                  const spans = b.hours?.[key] ?? [];
                  return (
                    <tr key={key} aria-current={name === today ? 'date' : undefined}>
                      <th scope="row">{name}</th>
                      <td>{spans.length ? spans.map(([o, c]) => `${clock(o)} to ${clock(c)}`).join(', ') : 'Closed'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p>{b.hours_note ?? 'Hours are not listed. Call to check.'}</p>
          )}
          {b.hours && b.hours_note && <p>{b.hours_note}</p>}
          <p className="source">{sourceNote(b, 'hours')}</p>
        </section>

        <section aria-labelledby="where-heading">
          <h2 id="where-heading">Where and how to reach them</h2>
          <address>
            {b.address?.street}<br />
            {b.address?.town}, {b.address?.province}
          </address>
          <p className="source">{sourceNote(b, 'address')}</p>
          {Object.entries(b.social ?? {}).filter(([, url]) => url).length > 0 && (
            <ul className="plain">
              {Object.entries(b.social ?? {}).filter(([, url]) => url).map(([name, url]) => (
                <li key={name}><a href={url} target="_blank" rel="noopener noreferrer" onClick={() => out(name)}>{prettyPlace(name)}</a></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {(facts.length > 0 || b.payment?.length || b.languages?.length || b.accepting_new_patients !== null) && (
        <section aria-labelledby="know-heading">
          <h2 id="know-heading">Good to know</h2>
          <ul className="plain facts">
            {facts.map((f) => <li key={f}>{f}</li>)}
            {b.payment?.length ? <li>Payment: {b.payment.join(', ')}</li> : null}
            {b.languages?.length ? <li>Languages: {b.languages.join(', ')}</li> : null}
            {b.accepting_new_patients === true && <li>Accepting new patients</li>}
            {b.accepting_new_patients === false && <li>Not accepting new patients</li>}
          </ul>
          <p className="source">{sourceNote(b, 'attributes')}</p>
        </section>
      )}

      {people.length > 0 && (
        <section aria-labelledby="people-heading">
          <h2 id="people-heading">People who chose to be listed</h2>
          <ul className="plain">{people.map((p, i) => <li key={i}>{p.name}, {p.role}</li>)}</ul>
        </section>
      )}

      {!canEdit && <PublicActions business={b} myClaim={mine.myClaim} onChanged={() => { void reload(); void loadMine(); }} />}

      <BusinessCommunity businessId={b.id} />

      <Slot name="business-page-sidebar" businessId={b.id} />

      <footer className="freshness">
        <h2>Where this page comes from</h2>
        <p>
          {b.claimStatus === 'verified'
            ? 'The owner has claimed this page and an admin has verified them.'
            : b.claimStatus === 'pending'
              ? 'Someone has asked to claim this page. It has not been verified yet.'
              : 'Nobody has claimed this page yet, so these facts come from public records.'}
          {b.last_updated && ` Last updated ${prettyDate(b.last_updated)}.`}
        </p>
        {b.data_note && <p>{b.data_note}</p>}
        <ul className="plain">
          {(b.sources ?? []).map((s, i) => (
            <li key={i}>{s.fields.join(', ')}: {s.source}, {prettyDate(s.as_of)}</li>
          ))}
        </ul>
      </footer>
    </main>
  );
}
