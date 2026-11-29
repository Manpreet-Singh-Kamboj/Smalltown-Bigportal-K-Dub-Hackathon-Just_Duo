import { useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, setStyleTag, useModules, useTheme, type ThemeField, type ThemeSelection, type Tokens, SkeletonLines } from '@web-platform';

const QUICK = ['primary', 'onPrimary', 'primaryDeep', 'onDeep', 'link', 'accent', 'cream', 'paper', 'ink'];
type Problems = { where: string; problems: string[] }[];

function Swatches({ t }: { t: Tokens }) {
  return (
    <span className="theme-swatches" aria-hidden="true">
      {['primary', 'primaryDeep', 'accent', 'cream', 'ink'].map((k) => <i key={k} style={{ background: String(t[k]) }} />)}
    </span>
  );
}

function FieldInput({ f, value, fonts, onChange }: { f: ThemeField; value: string | number; fonts: { id: string; label: string }[]; onChange: (v: string | number) => void }) {
  const id = `tf-${f.id}`;
  return (
    <div className="theme-field">
      <label htmlFor={id}>{f.label}</label>
      {f.kind === 'color' && (
        <span className="theme-color">
          <input id={id} type="color" value={String(value)} onChange={(e) => onChange(e.target.value)} />
          <code>{String(value)}</code>
        </span>
      )}
      {f.kind === 'number' && <input id={id} type="number" min={f.min} max={f.max} step={f.step} value={value} onChange={(e) => e.target.value !== '' && onChange(Number(e.target.value))} />}
      {f.kind === 'font' && (
        <select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {fonts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      )}
      {f.kind === 'choice' && (
        <select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )}
      {f.help && <small className="muted">{f.help}</small>}
    </div>
  );
}

/** Admin tab: pick the site design, tweak colours, give a module its own look, or write a fully custom theme. */
export function ThemeEditor() {
  const { data, reload } = useTheme();
  const modules = useModules();
  const [sel, setSel] = useState<ThemeSelection | null>(null);
  const [saved, setSaved] = useState('');
  const [problems, setProblems] = useState<Problems>([]);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copyFrom, setCopyFrom] = useState('retro');
  const seq = useRef(0);

  useEffect(() => {
    if (data && !sel) { setSel(data.selection); setSaved(JSON.stringify(data.selection)); }
  }, [data, sel]);

  // Live preview: ask the server for the CSS and drop it into the page. Nothing is saved until "Save".
  useEffect(() => {
    if (!sel) return;
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const r = await api<{ css: string; problems: Problems }>('/api/admin/theme/preview', { method: 'POST', body: { selection: sel } });
        if (mine !== seq.current) return;
        setStyleTag('theme-preview', r.css);
        setProblems(r.problems);
      } catch { /* the preview just stays as it was */ }
    }, 250);
    return () => clearTimeout(t);
  }, [sel]);

  // Leaving this tab drops the preview.
  useEffect(() => () => { document.getElementById('theme-preview')?.remove(); }, []);

  const byId = useMemo(() => Object.fromEntries((data?.presets ?? []).map((p) => [p.id, p])), [data]);
  if (!data || !sel) return <SkeletonLines count={8} />;

  const changed = JSON.stringify(sel) !== saved;
  const presetTokens = (id: string) => byId[id].tokens;
  const siteBase = sel.base === 'custom' ? sel.custom : { ...presetTokens(sel.base), ...sel.overrides };
  const groups = [...new Set(data.fields.map((f) => f.group))];

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true); setMessage('');
    try { await action(); await reload(); setSel(null); setMessage(done); }
    catch (e) {
      if (e instanceof ApiError && (e.body as { problems?: Problems })?.problems) setProblems((e.body as { problems: Problems }).problems);
      setMessage(e instanceof ApiError ? e.message : 'That did not work. Try again.');
    } finally { setBusy(false); setConfirmReset(false); }
  }

  const save = () => run(() => api('/api/admin/theme', { method: 'PUT', body: { selection: sel, reason: reason || undefined } }), 'Saved. Everyone sees the new design now.');
  const reset = () => run(() => api('/api/admin/theme/reset', { method: 'POST' }), 'The site is back to the default look.');
  const setCustom = (id: string, v: string | number) => setSel({ ...sel, custom: { ...sel.custom, [id]: v } });
  const setOverride = (id: string, v: string) => setSel({ ...sel, overrides: { ...sel.overrides, [id]: v } });

  return (
    <section aria-labelledby="theme-h">
      <h2 id="theme-h">Site design</h2>
      <p>Pick a look for the whole site. You see a preview on this page right away. Nothing changes for anyone else until you press Save. Every save goes in the change history, so you can roll it back there.</p>

      <h3>1. The whole site</h3>
      <div className="theme-cards" role="radiogroup" aria-label="Site design">
        {data.presets.map((p) => (
          <label key={p.id} className={`theme-card ${sel.base === p.id ? 'on' : ''}`}>
            <input type="radio" name="base" checked={sel.base === p.id} onChange={() => setSel({ ...sel, base: p.id })} />
            <strong>{p.label}{p.id === 'retro' ? ' (default)' : ''}</strong>
            <Swatches t={p.tokens} />
            <small>{p.note}</small>
          </label>
        ))}
        <label className={`theme-card ${sel.base === 'custom' ? 'on' : ''}`}>
          <input type="radio" name="base" checked={sel.base === 'custom'} onChange={() => setSel({ ...sel, base: 'custom' })} />
          <strong>Your own custom theme</strong>
          <Swatches t={sel.custom} />
          <small>Set every detail yourself in step 4.</small>
        </label>
      </div>

      {sel.base !== 'custom' && (
        <>
          <h3>2. Change some colours</h3>
          <p className="muted">These sit on top of the design you picked. Fonts, sizes and shapes stay as they are.</p>
          <div className="theme-fields">
            {data.fields.filter((f) => QUICK.includes(f.id)).map((f) => (
              <FieldInput key={f.id} f={f} fonts={data.fonts} value={siteBase[f.id]} onChange={(v) => setOverride(f.id, String(v))} />
            ))}
          </div>
          {Object.keys(sel.overrides).length > 0 && <button type="button" className="ghost" onClick={() => setSel({ ...sel, overrides: {} })}>Clear my colour changes</button>}
        </>
      )}

      <h3>{sel.base === 'custom' ? '2' : '3'}. A different look for one module</h3>
      <p className="muted">Each switched-on module can wear its own design. “Same as the site” leaves it alone. The header, footer and home page always use the site design.</p>
      {modules.length === 0 ? <p>No modules are switched on.</p> : (
        <div className="theme-fields">
          {modules.map((m) => (
            <div className="theme-field" key={m.id}>
              <label htmlFor={`mod-${m.id}`}>{m.id}</label>
              <select
                id={`mod-${m.id}`}
                value={sel.modules[m.id] ?? ''}
                onChange={(e) => {
                  const next = { ...sel.modules };
                  if (e.target.value) next[m.id] = e.target.value; else delete next[m.id];
                  setSel({ ...sel, modules: next });
                }}
              >
                <option value="">Same as the site</option>
                {data.presets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                <option value="custom">Your own custom theme</option>
              </select>
            </div>
          ))}
        </div>
      )}

      <h3>4. Your own custom theme</h3>
      <p className="muted">Every detail is filled in with today's look. Change what you like. It is used for the whole site if you chose it in step 1, and for any module you pointed at it.</p>
      <div className="theme-copy">
        <label htmlFor="copy-from">Start again from</label>
        <select id="copy-from" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
          {data.presets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <button type="button" className="ghost" onClick={() => setSel({ ...sel, custom: { ...presetTokens(copyFrom) } })}>Copy its values here</button>
      </div>
      {groups.map((g) => (
        <fieldset key={g} className="theme-group">
          <legend>{g}</legend>
          <div className="theme-fields">
            {data.fields.filter((f) => f.group === g).map((f) => (
              <FieldInput key={f.id} f={f} fonts={data.fonts} value={sel.custom[f.id]} onChange={(v) => setCustom(f.id, v)} />
            ))}
          </div>
        </fieldset>
      ))}

      {problems.length > 0 && (
        <div className="alert bad" role="alert">
          <strong>Some text would be hard to read, so this can't be saved yet.</strong>
          {problems.map((p) => (
            <div key={p.where}>
              <p style={{ margin: '.5rem 0 .2rem' }}>{p.where}</p>
              <ul>{p.problems.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ))}
        </div>
      )}

      <div className="theme-save">
        <label htmlFor="theme-reason">Why are you changing it? (optional, shown in the history)</label>
        <input id="theme-reason" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="row">
          <button type="button" disabled={busy || !changed || problems.length > 0} onClick={save}>Save for everyone</button>
          <button type="button" className="ghost" disabled={busy || !changed} onClick={() => { setSel(JSON.parse(saved)); setProblems([]); }}>Undo my changes</button>
          {confirmReset ? (
            <>
              <button type="button" className="danger" disabled={busy} onClick={reset}>Yes, go back to the default look</button>
              <button type="button" className="ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
            </>
          ) : <button type="button" className="ghost" disabled={busy} onClick={() => setConfirmReset(true)}>Reset to the default look</button>}
        </div>
        <p role="status" aria-live="polite">{message}</p>
      </div>
    </section>
  );
}
