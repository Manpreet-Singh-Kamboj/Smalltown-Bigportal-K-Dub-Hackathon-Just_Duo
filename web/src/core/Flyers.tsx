import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '@web-platform';
import { prettyDate } from './components';
import type { BusinessDetail, Flyer, FlyerTemplate, FlyerTheme } from './types';

const THEMES: { id: FlyerTheme; label: string }[] = [
  { id: 'green', label: 'Pine green' },
  { id: 'gold', label: 'Harvest gold' },
  { id: 'plum', label: 'Heather plum' },
  { id: 'river', label: 'River blue' },
  { id: 'brick', label: 'Brick red' },
];

const TEMPLATES: { id: FlyerTemplate; label: string; help: string; itemHint: string; noteHint: string }[] = [
  { id: 'menu', label: 'Menu or price list', help: 'A list of items, each with a price or note.', itemHint: 'Item (for example, Butter tart)', noteHint: 'Price or note' },
  { id: 'offer', label: 'Special offer', help: 'One big offer line, with what is included.', itemHint: 'What is included', noteHint: 'Small print' },
  { id: 'notice', label: 'Notice or announcement', help: 'A short message with a few lines of detail.', itemHint: 'Line of detail', noteHint: 'More detail' },
];

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });
export const isLive = (f: Flyer) => (!f.starts || f.starts <= today()) && (!f.ends || f.ends >= today());

/** One flyer, drawn the same way in the preview, the pop-up and the print page. */
export function FlyerCard({ flyer, businessName }: { flyer: Pick<Flyer, 'template' | 'theme' | 'title' | 'subtitle' | 'items' | 'footer' | 'starts' | 'ends'>; businessName: string }) {
  const dates = flyer.ends ? `Until ${prettyDate(flyer.ends)}` : flyer.starts ? `From ${prettyDate(flyer.starts)}` : '';
  return (
    <article className={`flyer-card flyer-${flyer.theme} flyer-t-${flyer.template}`}>
      <p className="flyer-from">{businessName}</p>
      <p className="flyer-title">{flyer.title || 'Your title here'}</p>
      {flyer.subtitle && <p className="flyer-sub">{flyer.subtitle}</p>}
      {flyer.items.length > 0 && (
        <ul className="flyer-items">
          {flyer.items.map((it, i) => (
            <li key={i}>
              <span>{it.name}</span>
              {it.note && <span className="flyer-note">{it.note}</span>}
            </li>
          ))}
        </ul>
      )}
      {flyer.footer && <p className="flyer-foot">{flyer.footer}</p>}
      {dates && <p className="flyer-dates">{dates}</p>}
    </article>
  );
}

/** The "See deals" button and the pop-up it opens. Nothing shows if no flyer is running. */
export function DealsDialog({ business: b, onOpen, label = 'See deals' }: { business: BusinessDetail; onOpen?: () => void; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const live = (b.flyers ?? []).filter(isLive);
  if (live.length === 0) return null;
  return (
    <>
      <button type="button" onClick={() => { ref.current?.showModal(); onOpen?.(); }}>{label}</button>
      <dialog ref={ref} className="flyer-dialog" aria-labelledby="deals-dialog-h" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="flyer-dialog-head">
          <h2 id="deals-dialog-h">Deals at {b.name}</h2>
          <button type="button" className="ghost" onClick={() => ref.current?.close()}>Close</button>
        </div>
        <div className="flyer-stack">
          {live.map((f) => (
            <div key={f.id}>
              <FlyerCard flyer={f} businessName={b.name} />
              <p className="no-print"><Link to={`/business/${b.id}/flyers/${f.id}/print`}>Print this flyer</Link></p>
            </div>
          ))}
        </div>
      </dialog>
    </>
  );
}

/** The running flyer, shown first on the business page. If there is more than one, the rest open in the pop-up. */
export function FlyerFirst({ business: b, onOpen }: { business: BusinessDetail; onOpen?: () => void }) {
  const live = (b.flyers ?? []).filter(isLive);
  if (live.length === 0) return null;
  return (
    <section className="flyer-first" aria-label={`Deals at ${b.name}`}>
      <FlyerCard flyer={live[0]} businessName={b.name} />
      {live.length > 1 && <p><DealsDialog business={b} onOpen={onOpen} label={`See all ${live.length} deals`} /></p>}
    </section>
  );
}

type Draft = Omit<Flyer, 'id'> & { id?: string };
const blank = (): Draft => ({ template: 'menu', theme: 'green', title: '', subtitle: '', items: [{ name: '', note: '' }], footer: '', starts: null, ends: null });

/** The owner's builder: pick a template, fill it in, drag items into order, see it live, save. */
export function FlyerEditor({ business: b, onChanged }: { business: BusinessDetail; onChanged: () => void }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dragAt, setDragAt] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const flyers = b.flyers ?? [];
  const tpl = TEMPLATES.find((t) => t.id === draft?.template) ?? TEMPLATES[0];

  async function run(action: () => Promise<unknown>, done: string, after?: () => void) {
    setBusy(true); setMessage('');
    try { await action(); setMessage(done); after?.(); onChanged(); }
    catch (e) { setMessage(e instanceof ApiError ? e.message : 'That did not work. Try again.'); }
    finally { setBusy(false); }
  }

  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setItem = (i: number, patch: Partial<{ name: string; note: string }>) => set({ items: draft!.items.map((it, n) => (n === i ? { ...it, ...patch } : it)) });
  function moveItem(from: number, to: number) {
    if (!draft || to < 0 || to >= draft.items.length || from === to) return;
    const items = draft.items.slice();
    const [it] = items.splice(from, 1);
    items.splice(to, 0, it);
    set({ items });
  }

  function save() {
    if (!draft) return;
    const { id, ...body } = draft;
    const items = body.items.filter((it) => it.name.trim());
    const payload = { ...body, items, starts: body.starts || null, ends: body.ends || null };
    void run(
      () => (id ? api(`/api/businesses/${b.id}/flyers/${id}`, { method: 'PUT', body: payload }) : api(`/api/businesses/${b.id}/flyers`, { method: 'POST', body: payload })),
      'Flyer saved. Visitors can see it under "See deals" while it is running.',
      () => setDraft(null),
    );
  }

  return (
    <section aria-labelledby="flyers-h" className="flyer-editor">
      <h3 id="flyers-h">Deals and menu flyers</h3>
      <p>Make a menu, an offer or a notice. Visitors see running flyers when they press "See deals" on your page.</p>

      {!draft && (
        <>
          {flyers.length > 0 && (
            <ul className="plain flyer-list">
              {flyers.map((f) => (
                <li key={f.id}>
                  <strong>{f.title}</strong>{' '}
                  <span className="muted">{isLive(f) ? 'Showing now' : f.starts && f.starts > today() ? `Starts ${prettyDate(f.starts)}` : 'Ended'}</span>
                  <span className="row">
                    <button type="button" className="quiet" onClick={() => setDraft({ ...f })}>Edit</button>
                    <Link className="button ghost small" to={`/business/${b.id}/flyers/${f.id}/print`}>Print</Link>
                    <button type="button" className="danger" disabled={busy} onClick={() => { if (window.confirm(`Remove the flyer "${f.title}"? You can bring it back from the page history.`)) void run(() => api(`/api/businesses/${b.id}/flyers/${f.id}`, { method: 'DELETE' }), 'Flyer removed.'); }}>Remove</button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {flyers.length < 6 ? <p><button type="button" onClick={() => setDraft(blank())}>Make a new flyer</button></p> : <p className="muted">You have 6 flyers, the most a page can have. Remove one to make another.</p>}
        </>
      )}

      {draft && (
        <div className="flyer-build">
          <div className="flyer-form">
            <fieldset>
              <legend>Template</legend>
              {TEMPLATES.map((t) => (
                <label key={t.id} className="choice">
                  <input type="radio" name="flyer-template" checked={draft.template === t.id} onChange={() => set({ template: t.id })} />
                  <span><strong>{t.label}.</strong> {t.help}</span>
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend>Colour</legend>
              <div className="swatches">
                {THEMES.map((t) => (
                  <label key={t.id} className={`swatch flyer-${t.id}`}>
                    <input type="radio" name="flyer-theme" checked={draft.theme === t.id} onChange={() => set({ theme: t.id })} />
                    <span>{t.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label>Title<input value={draft.title} maxLength={60} onChange={(e) => set({ title: e.target.value })} placeholder="Saturday bake sale" /></label>
            <label>Short line under the title (optional)<input value={draft.subtitle} maxLength={120} onChange={(e) => set({ subtitle: e.target.value })} /></label>

            <fieldset>
              <legend>Items. Drag to reorder, or use the arrow buttons.</legend>
              <ul className="plain flyer-item-edit">
                {draft.items.map((it, i) => (
                  <li
                    key={i}
                    draggable
                    className={dragAt === i ? 'dragging' : ''}
                    onDragStart={() => setDragAt(i)}
                    onDragEnd={() => setDragAt(null)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); if (dragAt !== null) moveItem(dragAt, i); setDragAt(null); }}
                  >
                    <span className="grip" aria-hidden="true">⠿</span>
                    <input aria-label={`Item ${i + 1}`} value={it.name} maxLength={60} placeholder={tpl.itemHint} onChange={(e) => setItem(i, { name: e.target.value })} />
                    <input aria-label={`Item ${i + 1} note`} value={it.note} maxLength={60} placeholder={tpl.noteHint} onChange={(e) => setItem(i, { note: e.target.value })} />
                    <button type="button" className="quiet" aria-label={`Move item ${i + 1} up`} disabled={i === 0} onClick={() => moveItem(i, i - 1)}>Up</button>
                    <button type="button" className="quiet" aria-label={`Move item ${i + 1} down`} disabled={i === draft.items.length - 1} onClick={() => moveItem(i, i + 1)}>Down</button>
                    <button type="button" className="danger" aria-label={`Remove item ${i + 1}`} onClick={() => set({ items: draft.items.filter((_, n) => n !== i) })}>Remove</button>
                  </li>
                ))}
              </ul>
              {draft.items.length < 12 && <button type="button" className="quiet" onClick={() => set({ items: [...draft.items, { name: '', note: '' }] })}>Add an item</button>}
            </fieldset>

            <label>Small print at the bottom (optional)<input value={draft.footer} maxLength={160} onChange={(e) => set({ footer: e.target.value })} placeholder="While supplies last" /></label>
            <div className="row">
              <label>Starts (optional)<input type="date" value={draft.starts ?? ''} onChange={(e) => set({ starts: e.target.value || null })} /></label>
              <label>Ends (optional)<input type="date" value={draft.ends ?? ''} onChange={(e) => set({ ends: e.target.value || null })} /></label>
            </div>
            <p className="muted">The flyer disappears from your page after its end date. Leave the dates empty to keep it up until you remove it.</p>
            <div className="row">
              <button type="button" disabled={busy || !draft.title.trim()} onClick={save}>Save flyer</button>
              <button type="button" className="ghost" onClick={() => { setDraft(null); setMessage(''); }}>Cancel</button>
            </div>
          </div>
          <div className="flyer-preview" aria-label="Preview">
            <p className="muted">Preview</p>
            <FlyerCard flyer={{ ...draft, items: draft.items.filter((it) => it.name.trim()) }} businessName={b.name} />
          </div>
        </div>
      )}
      <p role="status" aria-live="polite">{message}</p>
    </section>
  );
}

/** Print page for one flyer, with a QR code to the business page. */
export function FlyerPrint() {
  const { id, flyerId } = useParams();
  const [data, setData] = useState<{ name: string; flyer: Flyer } | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    api<{ business: BusinessDetail }>(`/api/businesses/${id}`)
      .then((d) => {
        const flyer = (d.business.flyers ?? []).find((f) => f.id === flyerId);
        if (!flyer) setMissing(true); else { setData({ name: d.business.name, flyer }); document.title = `Flyer: ${flyer.title}`; }
      })
      .catch(() => setMissing(true));
  }, [id, flyerId]);
  if (missing) return <main><h1>This flyer is not available</h1><p>It may have ended, or been removed.</p><p><Link to={`/business/${id}`}>Back to the business page</Link></p></main>;
  if (!data) return <main aria-busy="true"><p>Loading...</p></main>;
  return (
    <main className="print-page flyer-print">
      <p className="no-print print-bar"><button type="button" onClick={() => window.print()}>Print this page</button> <Link to={`/business/${id}`}>Back</Link></p>
      <FlyerCard flyer={data.flyer} businessName={data.name} />
      <div className="print-foot">
        <img className="print-qr" src={`/api/qr.svg?path=${encodeURIComponent(`/business/${id}`)}`} alt={`QR code for the ${data.name} page`} width={160} height={160} />
        <p className="print-small">Scan for today's hours and more deals from {data.name} on the Fergie town portal.</p>
      </div>
    </main>
  );
}
