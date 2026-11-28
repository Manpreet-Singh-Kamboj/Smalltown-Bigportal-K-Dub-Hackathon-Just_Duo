import { useState } from 'react';
import { api, apiUpload, ApiError } from '@web-platform';
import { LogoPlate } from './components';
import type { BusinessDetail } from './types';

/** Logo and photo tools. Only shown to a verified owner or an admin; the server checks again. */
export function ManageBusiness({ business: b, onChanged }: { business: BusinessDetail; onChanged: () => void }) {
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
      await action();
      setMessage(done);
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
    <section className="manage" aria-labelledby="manage-h">
      <h2 id="manage-h">Manage your page</h2>
      <p>You can see this because you run this business. Changes show on the page straight away and are saved in its history.</p>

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
    </section>
  );
}
