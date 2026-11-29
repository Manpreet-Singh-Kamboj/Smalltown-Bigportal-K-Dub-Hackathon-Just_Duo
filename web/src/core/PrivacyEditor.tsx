import { useEffect, useRef, useState } from 'react';
import { api, ApiError, SkeletonLines } from '@web-platform';
import { DEFAULT_PRIVACY_TEXT, POLICY_HELP, PolicyText } from './PolicyText';

/**
 * Admin, Privacy policy: a plain text box with three helper buttons and a live preview.
 * Saving goes through the change history, so an earlier version can be brought back from "Change history".
 */
export function PrivacyEditor() {
  const [text, setText] = useState<string | null>(null);
  const [saved, setSaved] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    api<{ text: string | null }>('/api/privacy').then((d) => {
      setText(d.text ?? DEFAULT_PRIVACY_TEXT);
      setSaved(d.text ?? DEFAULT_PRIVACY_TEXT);
    });
  }, []);

  /** Puts `prefix` at the start of the line the cursor is on (or of every selected line). */
  function prefixLines(prefix: string) {
    const el = box.current;
    if (!el || text === null) return;
    const start = text.lastIndexOf('\n', el.selectionStart - 1) + 1;
    const endAt = text.indexOf('\n', el.selectionEnd);
    const end = endAt === -1 ? text.length : endAt;
    const lines = text.slice(start, end).split('\n').map((l) => (l.startsWith(prefix) ? l : prefix + l.replace(/^(## |- )/, '')));
    const next = text.slice(0, start) + lines.join('\n') + text.slice(end);
    setText(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start, start + lines.join('\n').length); });
  }

  /** Wraps the selected words in ** so they show in bold. */
  function bold() {
    const el = box.current;
    if (!el || text === null) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const words = text.slice(a, b) || 'bold words';
    setText(text.slice(0, a) + `**${words}**` + text.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + 2, a + 2 + words.length); });
  }

  async function save() {
    if (text === null) return;
    setBusy(true);
    setMessage('');
    try {
      const r = await api<{ text: string | null }>('/api/admin/privacy', { method: 'PUT', body: { text } });
      setSaved(r.text ?? DEFAULT_PRIVACY_TEXT);
      setText(r.text ?? DEFAULT_PRIVACY_TEXT);
      setMessage('Saved. The privacy page shows the new text now. You can undo this from "Change history".');
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'That did not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (text === null) return <SkeletonLines count={6} />;
  const changed = text !== saved;

  return (
    <section aria-labelledby="privacy-ed-h" className="policy-editor">
      <h2 id="privacy-ed-h">Privacy policy</h2>
      <p>This is the text on the <a href="/privacy" target="_blank" rel="noopener">privacy policy page</a>. {POLICY_HELP}</p>

      <div className="row policy-tools" role="toolbar" aria-label="Formatting">
        <button type="button" className="small ghost" onClick={() => prefixLines('## ')}>Heading</button>
        <button type="button" className="small ghost" onClick={() => prefixLines('- ')}>Bullet point</button>
        <button type="button" className="small ghost" onClick={bold}>Bold</button>
      </div>

      <div className="policy-panes">
        <label className="policy-write">
          Text
          <textarea ref={box} value={text} onChange={(e) => setText(e.target.value)} rows={18} maxLength={20000} spellCheck />
        </label>
        <div className="policy-preview" aria-live="polite">
          <p className="muted">Preview</p>
          <div className="card"><PolicyText text={text.trim() ? text : DEFAULT_PRIVACY_TEXT} /></div>
        </div>
      </div>

      <div className="row">
        <button type="button" disabled={busy || !changed} onClick={() => void save()}>Save</button>
        <button type="button" className="ghost" disabled={busy || !changed} onClick={() => setText(saved)}>Undo my changes</button>
      </div>
      <p role="status" aria-live="polite">{message}</p>
    </section>
  );
}
