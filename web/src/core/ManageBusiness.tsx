import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, apiUpload, ApiError, Slot } from '@web-platform';
import { LogoPlate } from './components';
import { FlyerEditor } from './Flyers';
import type { BusinessDetail } from './types';

/** Logo and photo tools. Only shown to a verified owner or an admin; the server checks again. */
export function ManageBusiness({ business: b, as, takedownRequested, onChanged }: { business: BusinessDetail; as: 'owner' | 'admin' | null; takedownRequested: boolean; onChanged: () => void }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [alt, setAlt] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const photos = b.gallery ?? [];

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMessage('');
    try {
      const res = (await action()) as { queued?: boolean } | undefined;
      setMessage(res?.queued ? 'Sent to an admin for review.' : done);
      onChanged();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const saveOrder = (ids: string[]) => api(`/api/businesses/${b.id}/gallery`, { method: 'PUT', body: { order: ids } });

  function move(id: string, by: -1 | 1) {
    const ids = photos.map((p) => p.id);
    const from = ids.indexOf(id);
    const to = from + by;
    if (to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    void run(() => saveOrder(ids), 'Photos rearranged.');
  }

  function drop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const ids = photos.map((p) => p.id).filter((i) => i !== dragId);
    ids.splice(ids.indexOf(targetId), 0, dragId);
    setDragId(null);
    setOverId(null);
    void run(() => saveOrder(ids), 'Photos rearranged.');
  }

  return (
    <section className="manage" id="manage" aria-labelledby="manage-h">
      <h2 id="manage-h">{as === 'admin' ? 'Admin tools for this page' : 'Manage your page'}</h2>
      {as === 'admin' ? (
        <p><strong>You are editing as a town admin, not as the owner.</strong> Use this to fix mistakes or problems. Every change is logged with your name and can be undone from the <Link to="/admin">admin page</Link>.</p>
      ) : (
        <p>You can see this because you are the verified owner. Changes show on the page straight away and are saved in its history.</p>
      )}

      <Slot name="business-manage-top" businessId={b.id} />

      <EditDetails business={b} as={as} onChanged={onChanged} />

      <h3>Logo</h3>
      <div className="row">
        <LogoPlate name={b.name} logo={b.logo?.url} />
        <label>
          <span className="sr-only">Choose a logo image</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void run(() => apiUpload(`/api/businesses/${b.id}/logo`, file), 'Logo saved.');
            }}
          />
        </label>
        {b.logo && (
          <button type="button" className="quiet" disabled={busy} onClick={() => void run(() => api(`/api/businesses/${b.id}/logo`, { method: 'DELETE' }), 'Logo removed. Your name will show as a text logo.')}>
            Remove logo
          </button>
        )}
      </div>
      {!b.logo && <p className="muted">No logo yet, so your business name shows as a text logo.</p>}

      <h3>Photos</h3>
      <div className="row">
        <label>
          <span className="sr-only">Describe the photo, for people who cannot see it</span>
          <input type="text" value={alt} maxLength={200} placeholder="Short description of the photo" onChange={(e) => setAlt(e.target.value)} />
        </label>
        <label>
          <span className="sr-only">Choose a photo to add</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void run(() => apiUpload(`/api/businesses/${b.id}/images`, file, { alt }).then(() => setAlt('')), 'Photo added.');
            }}
          />
        </label>
      </div>
      <p className="muted">JPEG, PNG or WebP, up to 5 MB each, up to 12 photos. Drag a photo to a new spot, or use the arrow buttons.</p>

      {photos.length > 0 && (
        <ul className="gallery">
          {photos.map((p, i) => (
            <li
              key={p.id}
              draggable
              className={`${dragId === p.id ? 'dragging' : ''} ${overId === p.id ? 'over' : ''}`}
              onDragStart={() => setDragId(p.id)}
              onDragEnd={() => { setDragId(null); setOverId(null); }}
              onDragOver={(e) => { e.preventDefault(); setOverId(p.id); }}
              onDrop={(e) => { e.preventDefault(); drop(p.id); }}
            >
              <img src={p.url} alt={p.alt || ''} />
              <div className="tools">
                <button type="button" className="quiet" disabled={busy || i === 0} aria-label={`Move photo ${i + 1} earlier`} onClick={() => move(p.id, -1)}>Earlier</button>
                <button type="button" className="quiet" disabled={busy || i === photos.length - 1} aria-label={`Move photo ${i + 1} later`} onClick={() => move(p.id, 1)}>Later</button>
                <button type="button" className="danger" disabled={busy} aria-label={`Remove photo ${i + 1}`} onClick={() => void run(() => api(`/api/businesses/${b.id}/images/${p.id}`, { method: 'DELETE' }), 'Photo removed.')}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p role="status" aria-live="polite">{message}</p>

      <FlyerEditor business={b} onChanged={onChanged} />

      <section aria-labelledby="poster-h">
        <h3 id="poster-h">Window poster</h3>
        <p>Print a sign with a QR code for your shop window. Customers scan it to see your hours, deals and directions. Visits from the code show in your weekly summary as a group.</p>
        <p><Link className="button ghost" to={`/business/${b.id}/poster`}>Make my poster</Link></p>
      </section>

      <PageSettings business={b} as={as} requested={takedownRequested} onChanged={onChanged} />
    </section>
  );
}

/** Take the page off the site, or give it up. Each one asks first. */
function PageSettings({ business: b, as, requested, onChanged }: { business: BusinessDetail; as: 'owner' | 'admin' | null; requested: boolean; onChanged: () => void }) {
  const navigate = useNavigate();
  const [ask, setAsk] = useState<'' | 'takedown' | 'putback' | 'unclaim'>('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(path: string, body: unknown, done: () => void) {
    setBusy(true);
    setMessage('');
    try {
      const res = await api<{ queued?: boolean }>(`/api/businesses/${b.id}/${path}`, { method: 'POST', body });
      setAsk('');
      if (res?.queued) setMessage('Sent to an admin. Your page stays public until they approve it.');
      done();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page-settings" aria-labelledby="settings-h">
      <h3 id="settings-h">Page settings</h3>

      {b.taken_down ? (
        ask === 'putback' ? (
          <div className="help-box" role="alertdialog" aria-labelledby="putback-q">
            <p id="putback-q">Put <strong>{b.name}</strong> back on the site? It will show again in the directory, search and the home page, and the public can open it right away.</p>
            <div className="row">
              <button type="button" disabled={busy} onClick={() => void send('takedown', { takenDown: false }, onChanged)}>Yes, put it back</button>
              <button type="button" className="ghost" onClick={() => setAsk('')}>Cancel</button>
            </div>
          </div>
        ) : (
          <p>
            This page is hidden from the public site. Only people who run it can see it.{' '}
            <button type="button" onClick={() => setAsk('putback')}>Put the page back on the site</button>
          </p>
        )
      ) : as === 'admin' ? null : requested ? (
        <p><strong>You asked to take this page down.</strong> It stays public until an admin approves it.</p>
      ) : ask === 'takedown' ? (
        <div className="help-box">
          <p>
            Ask an admin to take <strong>{b.name}</strong> off the site? Your page stays public until an admin approves.
            {' '}Once it is down it disappears from the directory, search and the home page. Nothing is deleted, and you can put it back at any time.
          </p>
          <div className="row">
            <button type="button" className="danger" disabled={busy} onClick={() => void send('takedown', { takenDown: true }, onChanged)}>Yes, send the request</button>
            <button type="button" className="ghost" onClick={() => setAsk('')}>Cancel</button>
          </div>
        </div>
      ) : (
        <p><button type="button" className="ghost" onClick={() => setAsk('takedown')}>Ask to take this page down from the website</button></p>
      )}

      {as === 'owner' &&
        (ask === 'unclaim' ? (
          <div className="help-box">
            <p>Give up <strong>{b.name}</strong>? You will lose the edit tools and anyone can claim the page again. The page itself stays on the site.</p>
            <div className="row">
              <button type="button" className="danger" disabled={busy} onClick={() => void send('unclaim', {}, () => { onChanged(); window.dispatchEvent(new Event('business-roles-changed')); navigate('/my-business'); })}>Yes, give it up</button>
              <button type="button" className="ghost" onClick={() => setAsk('')}>Cancel</button>
            </div>
          </div>
        ) : (
          <p><button type="button" className="ghost" onClick={() => setAsk('unclaim')}>Give up ownership of this page (unclaim)</button></p>
        ))}
      <p role="status" aria-live="polite">{message}</p>
    </section>
  );
}

const DAYS: [string, string][] = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];

const spansToText = (spans?: [string, string][]) => (spans?.length ? spans.map(([o, c]) => `${o}-${c}`).join(', ') : 'closed');

/** "9:00-17:00, 18:00-20:00" or "closed" -> [["09:00","17:00"], ...]. Returns null if it can't be read. */
function textToSpans(text: string): [string, string][] | null {
  const t = text.trim().toLowerCase();
  if (t === '' || t === 'closed') return [];
  const out: [string, string][] = [];
  for (const part of t.split(',')) {
    const m = part.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    out.push([`${m[1].padStart(2, '0')}:${m[2]}`, `${m[3].padStart(2, '0')}:${m[4]}`]);
  }
  return out;
}

/** The facts an owner can change. Only what was changed is sent. */
function EditDetails({ business: b, as, onChanged }: { business: BusinessDetail; as: 'owner' | 'admin' | null; onChanged: () => void }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? '').trim();
    const fields: Record<string, unknown> = {};
    const same = (k: string, was: unknown) => get(k) !== String(was ?? '');
    if (same('description', b.description)) fields.description = get('description');
    if (same('phone', b.phone)) fields.phone = get('phone');
    if (same('website', b.website)) fields.website = get('website');
    if (same('booking_url', b.booking_url)) fields.booking_url = get('booking_url');
    if (same('hours_note', b.hours_note)) fields.hours_note = get('hours_note');
    if (same('owner_text', b.owner_content?.text)) fields.owner_text = get('owner_text');

    const hours: Record<string, [string, string][]> = {};
    for (const [day, name] of DAYS) {
      const text = get(`hours_${day}`);
      if (text === spansToText(b.hours?.[day])) continue;
      const spans = textToSpans(text);
      if (!spans) return setMessage(`${name}: write times like 09:00-17:00, or "closed".`);
      hours[day] = spans;
    }
    if (Object.keys(hours).length) fields.hours = hours;
    if (Object.keys(fields).length === 0) return setMessage('You have not changed anything yet.');

    setBusy(true);
    setMessage('');
    try {
      await api(`/api/businesses/${b.id}/edit`, { method: 'POST', body: { fields } });
      setMessage('Saved. The page is updated.');
      onChanged();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : 'That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details open={as === 'owner'}>
      <summary><strong>Edit details and hours</strong></summary>
      <form onSubmit={save} className="stack" key={b.last_updated ?? 'x'}>
        <label>Description<textarea name="description" rows={3} maxLength={600} defaultValue={b.description ?? ''} /></label>
        <label>Note from the owner<textarea name="owner_text" rows={3} maxLength={1000} defaultValue={b.owner_content?.text ?? ''} /></label>
        <label>Phone<input name="phone" type="text" maxLength={30} defaultValue={b.phone ?? ''} /></label>
        <label>Website<input name="website" type="url" maxLength={200} defaultValue={b.website ?? ''} placeholder="https://" /></label>
        <label>Booking link<input name="booking_url" type="url" maxLength={200} defaultValue={b.booking_url ?? ''} placeholder="https://" /></label>
        <label>Note about hours<input name="hours_note" type="text" maxLength={300} defaultValue={b.hours_note ?? ''} /></label>
        <fieldset>
          <legend>Opening hours</legend>
          <p className="muted">24-hour times like 09:00-17:00. Two parts of a day: 09:00-12:00, 13:00-17:00. Write closed for a closed day.</p>
          {DAYS.map(([day, name]) => (
            <label key={day}>{name}<input name={`hours_${day}`} type="text" defaultValue={spansToText(b.hours?.[day])} /></label>
          ))}
        </fieldset>
        <button type="submit" disabled={busy}>Save changes</button>
        <p role="status" aria-live="polite">{message}</p>
      </form>
    </details>
  );
}
