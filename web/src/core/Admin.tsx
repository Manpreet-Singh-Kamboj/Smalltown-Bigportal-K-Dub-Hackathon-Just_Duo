import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, useSession, SignInLink, SkeletonLines } from '@web-platform';
import { prettyDateTime } from './components';
import { HomeLayoutEditor } from './HomeLayoutEditor';
import { ThemeEditor } from './ThemeEditor';
import { PrivacyEditor } from './PrivacyEditor';

interface QueueItem {
  id: string;
  type: string;
  label: string;
  canDecide: boolean;
  status: string;
  entityType: string;
  entityId: string;
  entityName: string | null;
  submittedBy: string;
  canBlock: boolean;
  submittedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  details: string | null;
  registrationId: string | null;
  postId: string | null;
  snapshot: string | null;
  reasons: Record<string, number> | null;
  image: { url: string; as?: string } | null;
  changes: { field: string; current: unknown; proposed: unknown }[] | null;
}

interface LogEntry {
  id: string;
  entityType: string;
  entityId: string;
  version: number;
  fieldsChanged: string[];
  actor: string;
  actorRole: string;
  source: string;
  reason: string | null;
  createdAt: string;
  isRollback: boolean;
  rolledBack: boolean;
  diff: { field: string; before: unknown; after: unknown }[];
}

const show = (v: unknown) => (v === null || v === undefined || v === '' ? 'nothing' : typeof v === 'string' ? v : JSON.stringify(v));
const SOURCES: Record<string, string> = {
  owner_edit: 'Owner edit',
  admin_edit: 'Admin edit',
  queue_approval: 'Approved from the queue',
  claim_submitted: 'Claim submitted',
  import: 'Seed import',
  rollback: 'Rollback',
  auto_block: 'Blocked automatically for spam',
  admin_post: 'Posted by an admin (no review needed)',
};

export function Admin() {
  const { user } = useSession();
  const [tab, setTab] = useState<'queue' | 'history' | 'layout' | 'design' | 'blocked' | 'privacy'>(() => { const t = new URLSearchParams(window.location.search).get('tab'); return t === 'layout' || t === 'history' || t === 'design' || t === 'blocked' || t === 'privacy' ? t : 'queue'; });

  useEffect(() => {
    document.title = 'Admin | Fergie';
  }, []);

  if (!user || user.role !== 'admin')
    return (
      <main>
        <h1>Admin</h1>
        <p>This page is for town admins. <SignInLink>Sign in</SignInLink> with an admin account.</p>
      </main>
    );

  return (
    <main className="wide-admin">
      <h1>Admin</h1>
      <div role="tablist" aria-label="Admin sections" className="tabs">
        <button role="tab" aria-selected={tab === 'queue'} className={tab === 'queue' ? '' : 'ghost'} onClick={() => setTab('queue')}>Review queue</button>
        <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? '' : 'ghost'} onClick={() => setTab('history')}>Change history</button>
        <button role="tab" aria-selected={tab === 'layout'} className={tab === 'layout' ? '' : 'ghost'} onClick={() => setTab('layout')}>Home page layout</button>
        <button role="tab" aria-selected={tab === 'design'} className={tab === 'design' ? '' : 'ghost'} onClick={() => setTab('design')}>Site design</button>
        <button role="tab" aria-selected={tab === 'blocked'} className={tab === 'blocked' ? '' : 'ghost'} onClick={() => setTab('blocked')}>Blocked accounts</button>
        <button role="tab" aria-selected={tab === 'privacy'} className={tab === 'privacy' ? '' : 'ghost'} onClick={() => setTab('privacy')}>Privacy policy</button>
      </div>
      {tab === 'queue' ? <Queue /> : tab === 'history' ? <History /> : tab === 'design' ? <ThemeEditor /> : tab === 'blocked' ? <Blocked /> : tab === 'privacy' ? <PrivacyEditor /> : <HomeLayoutEditor />}
    </main>
  );
}

/** A short title for a queue row. */
function titleOf(i: QueueItem) {
  if (i.entityType === 'business' && i.entityName) return i.entityName;
  if (i.type === 'board_post' && i.details) return i.details.split(':')[0];
  if (i.type === 'reported_reply') return 'A reported reply';
  return i.details?.slice(0, 60) || `${i.entityType} ${i.entityId}`;
}

/** Everything an admin needs to decide one item. */
function Detail({ i, note, setNote, busy, decide, spam }: { i: QueueItem; note: string; setNote: (v: string) => void; busy: boolean; decide: (d: 'approve' | 'reject') => void; spam: () => void }) {
  return (
    <article className="card rq-detail" aria-labelledby="rq-title">
      <p className="muted"><strong>{i.label}</strong> from {i.submittedBy}, {prettyDateTime(i.submittedAt)}</p>
      <h3 id="rq-title">
        {i.entityType === 'business' && i.entityName ? <Link to={`/business/${i.entityId}`}>{i.entityName}</Link> : i.postId ? <Link to={`/board/${i.postId}`}>{i.type === 'board_post' ? 'Read the whole post' : 'See the thread'}</Link> : titleOf(i)}
      </h3>
      {i.type === 'claim' && <p className="rq-reg"><strong>Business registration ID:</strong> {i.registrationId ?? 'not given'}<br /><span className="muted">Check it against the town's business register before approving.</span></p>}
      {i.details && <p>&ldquo;{i.details}&rdquo;</p>}
      {i.snapshot && <p>Reported text: &ldquo;{i.snapshot}&rdquo;</p>}
      {i.reasons && <p className="muted">Reasons: {Object.entries(i.reasons).map(([k, n]) => `${k.replace(/_/g, ' ')} (${n})`).join(', ')}</p>}
      {i.image && <img className="queue-image" src={i.image.url} alt="The image that was offered" />}
      {i.changes && (
        <table className="data">
          <thead><tr><th scope="col">What</th><th scope="col">Now</th><th scope="col">Proposed</th></tr></thead>
          <tbody>
            {i.changes.map((c) => (
              <tr key={c.field}><th scope="row">{c.field}</th><td>{show(c.current)}</td><td>{show(c.proposed)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {i.status === 'pending' ? (
        i.canDecide ? (
          <div className="rq-decide">
            <label>
              Note (optional)
              <input type="text" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <div className="row">
              <button type="button" disabled={busy} onClick={() => decide('approve')}>Approve</button>
              <button type="button" className="ghost" disabled={busy} onClick={() => decide('reject')}>Reject</button>
              {i.canBlock && <button type="button" className="danger" disabled={busy} onClick={spam}>Spam: remove and block</button>}
            </div>
          </div>
        ) : (
          <p className="muted">This kind of item will be decidable once its part of the site is switched on.</p>
        )
      ) : (
        <p className="muted">
          {i.status === 'approved' ? 'Approved' : 'Rejected'}
          {i.decidedBy ? ` by ${i.decidedBy}` : ''}
          {i.decidedAt ? `, ${prettyDateTime(i.decidedAt)}` : ''}
          {i.decisionNote ? `: ${i.decisionNote}` : ''}
        </p>
      )}
    </article>
  );
}

/** A list on the left, the chosen item on the right. Deciding moves on to the next one. */
function Queue() {
  const [status, setStatus] = useState<'pending' | 'decided'>('pending');
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ items: QueueItem[] }>(`/api/admin/queue?status=${status}`).then((d) => setItems([...d.items].sort((a, b) => Number(b.canDecide) - Number(a.canDecide))));
  }, [status]);
  useEffect(() => {
    setItems(null);
    setType('');
    setOpenId(null);
    load();
  }, [load]);

  const kinds = new Map<string, { label: string; n: number }>();
  for (const i of items ?? []) kinds.set(i.type, { label: i.label, n: (kinds.get(i.type)?.n ?? 0) + 1 });
  const term = search.trim().toLowerCase();
  const shown = (items ?? []).filter((i) => (!type || i.type === type) && (!term || `${titleOf(i)} ${i.submittedBy} ${i.details ?? ''}`.toLowerCase().includes(term)));
  const current = shown.find((i) => i.id === openId) ?? shown[0] ?? null;

  async function decide(i: QueueItem, decision: 'approve' | 'reject') {
    setBusy(true);
    setMessage('');
    const at = shown.findIndex((x) => x.id === i.id);
    const next = shown[at + 1] ?? shown[at - 1] ?? null;
    try {
      await api(`/api/admin/queue/${i.id}/decide`, { method: 'POST', body: { decision, note: notes[i.id] || undefined } });
      setMessage(`${decision === 'approve' ? 'Approved' : 'Rejected'}: ${titleOf(i)}.`);
      setOpenId(next?.id ?? null);
      load();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  async function spam(i: QueueItem) {
    if (!window.confirm(`Block ${i.submittedBy}? All of their waiting requests will be removed, and they won't be able to send anything until an admin unblocks them.`)) return;
    setBusy(true);
    setMessage('');
    try {
      const r = await api<{ removed: number }>(`/api/admin/queue/${i.id}/spam`, { method: 'POST', body: { reason: notes[i.id] || undefined } });
      setMessage(`Blocked ${i.submittedBy} and removed ${r.removed} waiting request${r.removed === 1 ? '' : 's'}. You can undo this under "Blocked accounts".`);
      setOpenId(null);
      load();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="queue-h">
      <h2 id="queue-h">{status === 'pending' ? `Waiting for review${items ? ` (${items.length})` : ''}` : 'Decided'}</h2>
      <div className="row">
        <button type="button" className={status === 'pending' ? 'small' : 'small ghost'} aria-pressed={status === 'pending'} onClick={() => setStatus('pending')}>Waiting</button>
        <button type="button" className={status === 'decided' ? 'small' : 'small ghost'} aria-pressed={status === 'decided'} onClick={() => setStatus('decided')}>Decided</button>
      </div>
      <p role="status" aria-live="polite">{message}</p>

      {!items ? (
        <SkeletonLines count={6} />
      ) : items.length === 0 ? (
        <p>{status === 'pending' ? 'All caught up. Nothing is waiting.' : 'Nothing decided yet.'}</p>
      ) : (
        <>
          <ul className="chips" aria-label="Kind of item">
            <li><button type="button" className="chip" aria-pressed={!type} onClick={() => setType('')}>All <span className="chip-count">{items.length}</span></button></li>
            {[...kinds.entries()].map(([k, v]) => (
              <li key={k}><button type="button" className="chip" aria-pressed={type === k} onClick={() => setType(k)}>{v.label} <span className="chip-count">{v.n}</span></button></li>
            ))}
          </ul>
          <label className="rq-search">
            Search
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, person or words" />
          </label>

          {shown.length === 0 ? (
            <p>Nothing matches. Clear the filter or search.</p>
          ) : (
            <div className="rq">
              <ul className="rq-list" aria-label="Items">
                {shown.map((i) => (
                  <li key={i.id}>
                    <button type="button" className="rq-row" aria-current={current?.id === i.id ? 'true' : undefined} onClick={() => setOpenId(i.id)}>
                      <span className="rq-kind">{i.label}</span>
                      <strong>{titleOf(i)}</strong>
                      <small>{i.submittedBy}, {prettyDateTime(i.submittedAt)}</small>
                    </button>
                  </li>
                ))}
              </ul>
              {current && <Detail key={current.id} i={current} note={notes[current.id] ?? ''} setNote={(v) => setNotes({ ...notes, [current.id]: v })} busy={busy} decide={(d) => void decide(current, d)} spam={() => void spam(current)} />}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** People blocked for spam (automatically or by an admin), with a way to let them back in. */
function Blocked() {
  const [people, setPeople] = useState<{ id: string; name: string }[] | null>(null);
  const [message, setMessage] = useState('');
  const load = useCallback(() => {
    api<{ people: { id: string; name: string }[] }>('/api/admin/blocked').then((d) => setPeople(d.people));
  }, []);
  useEffect(load, [load]);

  async function unblock(p: { id: string; name: string }) {
    setMessage('');
    try {
      await api(`/api/admin/blocked/${p.id}/unblock`, { method: 'POST', body: {} });
      setMessage(`${p.name} can send requests again.`);
      load();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'That did not work.');
    }
  }

  return (
    <section aria-labelledby="blocked-h">
      <h2 id="blocked-h">Blocked accounts</h2>
      <p>These people can sign in and read the site, but can't send anything. Someone is blocked automatically after sending 10 review requests in an hour, or when an admin marks their request as spam.</p>
      <p role="status" aria-live="polite">{message}</p>
      {!people ? <SkeletonLines count={3} /> : people.length === 0 ? <p>Nobody is blocked.</p> : (
        <ul className="notice-list">
          {people.map((p) => (
            <li key={p.id} className="card row">
              <strong>{p.name}</strong>
              <button type="button" className="small ghost" onClick={() => void unblock(p)}>Unblock</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function History() {
  const [entries, setEntries] = useState<LogEntry[] | null>(null);
  const [filter, setFilter] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [warning, setWarning] = useState<{ id: string; text: string } | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    const q = filter.trim() ? `&entityId=${encodeURIComponent(filter.trim())}` : '';
    api<{ entries: LogEntry[] }>(`/api/admin/log?x=1${q}`).then((d) => setEntries(d.entries));
  }, [filter]);
  useEffect(load, [load]);

  async function undo(id: string, force = false) {
    setMessage('');
    setWarning(null);
    try {
      await api('/api/admin/rollback', { method: 'POST', body: { entryId: id, reason, force } });
      setMessage('Rolled back. The undo is its own entry, so it can be undone too.');
      setOpenId(null);
      setReason('');
      load();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && (e.body as { details?: unknown })?.details)
        setWarning({ id, text: 'This record changed after that entry. Rolling back will also undo those later changes.' });
      else setMessage(e instanceof ApiError ? e.message : 'That did not work.');
    }
  }

  return (
    <section aria-labelledby="history-h">
      <h2 id="history-h">Change history</h2>
      <p>Every change to a page, who made it and why. Nothing is ever deleted. Undoing a change adds a new entry.</p>
      <label>
        Show one page only (its id, for example bannock-bakehouse)
        <input type="text" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </label>
      <p role="status" aria-live="polite">{message}</p>

      {!entries ? (
        <SkeletonLines count={6} />
      ) : (
        <ul className="queue">
          {entries.map((e) => (
            <li key={e.id} className="card queue-item">
              <p className="muted">
                {prettyDateTime(e.createdAt)}, version {e.version}, {SOURCES[e.source] ?? e.source}
              </p>
              <h3>
                {e.entityType === 'business' ? <Link to={`/business/${e.entityId}`}>{e.entityId}</Link> : e.entityType === 'home_layout' ? <Link to="/">Home page layout</Link> : e.entityType === 'site_theme' ? 'Site design' : `${e.entityType} ${e.entityId}`}: {e.fieldsChanged.filter((f) => f !== 'sources' && f !== 'last_updated').join(', ') || 'details'}
              </h3>
              <p>
                By {e.actor} ({e.actorRole}).{e.reason ? ` Reason: ${e.reason}.` : ''}
                {e.rolledBack ? ' This change was rolled back.' : ''}
              </p>
              {e.diff.filter((d) => d.field !== 'sources' && d.field !== 'last_updated').length > 0 && (
                <table className="data">
                  <thead><tr><th scope="col">Field</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
                  <tbody>
                    {e.diff.filter((d) => d.field !== 'sources' && d.field !== 'last_updated').map((d) => (
                      <tr key={d.field}><th scope="row">{d.field}</th><td className="clip">{show(d.before)}</td><td className="clip">{show(d.after)}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}

              {!e.isRollback && !e.rolledBack && e.source !== 'import' && (
                openId === e.id ? (
                  <div className="row">
                    <label>
                      <span className="sr-only">Reason for rolling back</span>
                      <input type="text" placeholder="Why are you undoing this?" value={reason} onChange={(ev) => setReason(ev.target.value)} />
                    </label>
                    <button type="button" className="danger" disabled={reason.trim().length < 3} onClick={() => void undo(e.id, warning?.id === e.id)}>
                      {warning?.id === e.id ? 'Roll back anyway' : 'Roll back'}
                    </button>
                    <button type="button" className="ghost" onClick={() => { setOpenId(null); setWarning(null); }}>Cancel</button>
                    {warning?.id === e.id && <p role="alert" className="error">{warning.text}</p>}
                  </div>
                ) : (
                  <button type="button" className="quiet small" onClick={() => { setOpenId(e.id); setWarning(null); }}>Undo this change</button>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
