import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, SkeletonLines } from '@web-platform';

interface Row { id: string; visible: boolean }

/** Admin tab: drag the home page sections into order and choose which ones show. */
export function HomeLayoutEditor() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [saved, setSaved] = useState('');
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [dragAt, setDragAt] = useState<number | null>(null);
  const [overAt, setOverAt] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  async function load() {
    const d = await api<{ layout: { sections: Row[] }; sections: { id: string; label: string }[] }>('/api/home-layout');
    setRows(d.layout.sections);
    setSaved(JSON.stringify(d.layout.sections));
    setLabels(Object.fromEntries(d.sections.map((s) => [s.id, s.label])));
  }
  useEffect(() => { void load().catch(() => setMessage('Could not load the layout.')); }, []);

  if (!rows) return <SkeletonLines count={6} />;
  const changed = JSON.stringify(rows) !== saved;
  const visibleCount = rows.filter((r) => r.visible).length;

  function move(from: number, to: number) {
    if (to < 0 || to >= rows!.length || from === to) return;
    const next = rows!.slice();
    const [r] = next.splice(from, 1);
    next.splice(to, 0, r);
    setRows(next);
  }

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true); setMessage('');
    try { await action(); await load(); setMessage(done); }
    catch (e) { setMessage(e instanceof ApiError ? e.message : 'That did not work. Try again.'); }
    finally { setBusy(false); setConfirmReset(false); }
  }

  return (
    <section aria-labelledby="layout-h">
      <h2 id="layout-h">Home page layout</h2>
      <p>Drag a section to a new place, or use the Up and Down buttons. Untick "Show" to hide a section. The change is saved in the change history, and you can roll it back there.</p>
      <ul className="plain layout-list">
        {rows.map((r, i) => (
          <li
            key={r.id}
            draggable
            className={`${dragAt === i ? 'dragging' : ''} ${overAt === i ? 'over' : ''} ${r.visible ? '' : 'is-hidden'}`}
            onDragStart={() => setDragAt(i)}
            onDragEnd={() => { setDragAt(null); setOverAt(null); }}
            onDragOver={(e) => { e.preventDefault(); setOverAt(i); }}
            onDrop={(e) => { e.preventDefault(); if (dragAt !== null) move(dragAt, i); setDragAt(null); setOverAt(null); }}
          >
            <span className="grip" aria-hidden="true">⠿</span>
            <span className="layout-name">{labels[r.id] ?? r.id}</span>
            <label className="layout-show">
              <input type="checkbox" checked={r.visible} disabled={r.visible && visibleCount === 1} onChange={(e) => setRows(rows.map((x) => (x.id === r.id ? { ...x, visible: e.target.checked } : x)))} />
              Show
            </label>
            <button type="button" className="quiet" aria-label={`Move ${labels[r.id] ?? r.id} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>Up</button>
            <button type="button" className="quiet" aria-label={`Move ${labels[r.id] ?? r.id} down`} disabled={i === rows.length - 1} onClick={() => move(i, i + 1)}>Down</button>
          </li>
        ))}
      </ul>
      <div className="row">
        <button type="button" disabled={busy || !changed} onClick={() => void run(() => api('/api/admin/home-layout', { method: 'PUT', body: { sections: rows } }), 'Saved. The home page now uses this order.')}>Save layout</button>
        <button type="button" className="ghost" disabled={busy || !changed} onClick={() => setRows(JSON.parse(saved) as Row[])}>Undo my changes</button>
        <Link className="button ghost" to="/">View the home page</Link>
      </div>
      {confirmReset ? (
        <div className="help-box" role="alertdialog" aria-labelledby="reset-q">
          <p id="reset-q">Put every section back in its original place and show them all?</p>
          <div className="row">
            <button type="button" disabled={busy} onClick={() => void run(() => api('/api/admin/home-layout/reset', { method: 'POST' }), 'The layout is back to the default.')}>Yes, reset it</button>
            <button type="button" className="ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <p><button type="button" className="quiet" onClick={() => setConfirmReset(true)}>Reset to the default layout</button></p>
      )}
      <p role="status" aria-live="polite">{message}</p>
    </section>
  );
}
