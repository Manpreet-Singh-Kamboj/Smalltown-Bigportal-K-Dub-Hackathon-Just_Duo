import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, useSession } from '@web-platform';
import { prettyDateTime } from './components';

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
  submittedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  details: string | null;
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
};

export function Admin() {
  const { user } = useSession();
  const [tab, setTab] = useState<'queue' | 'history'>('queue');

  useEffect(() => {
    document.title = 'Admin | Fergie';
  }, []);

  if (!user || user.role !== 'admin')
    return (
      <main>
        <h1>Admin</h1>
        <p>This page is for town admins. <Link to="/login">Sign in</Link> with an admin account.</p>
      </main>
    );

  return (
    <main className="wide-admin">
      <h1>Admin</h1>
      <div role="tablist" aria-label="Admin sections" className="tabs">
        <button role="tab" aria-selected={tab === 'queue'} className={tab === 'queue' ? '' : 'ghost'} onClick={() => setTab('queue')}>Review queue</button>
        <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? '' : 'ghost'} onClick={() => setTab('history')}>Change history</button>
      </div>
      {tab === 'queue' ? <Queue /> : <History />}
    </main>
  );
}

function Queue() {
  const [status, setStatus] = useState<'pending' | 'decided'>('pending');
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setItems(null);
    api<{ items: QueueItem[] }>(`/api/admin/queue?status=${status}`).then((d) => setItems([...d.items].sort((a, b) => Number(b.canDecide) - Number(a.canDecide))));
  }, [status]);
  useEffect(load, [load]);

  async function decide(id: string, decision: 'approve' | 'reject') {
    setBusy(true);
    setMessage('');
    try {
      await api(`/api/admin/queue/${id}/decide`, { method: 'POST', body: { decision, note: notes[id] || undefined } });
      setMessage(decision === 'approve' ? 'Approved.' : 'Rejected.');
      load();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="queue-h">
      <h2 id="queue-h">Waiting for review</h2>
      <p>Claims, suggested changes, reports and photos from people who are not a page's verified owner wait here until an admin decides.</p>
      <div className="row">
        <button type="button" className={status === 'pending' ? 'small' : 'small ghost'} onClick={() => setStatus('pending')}>Waiting</button>
        <button type="button" className={status === 'decided' ? 'small' : 'small ghost'} onClick={() => setStatus('decided')}>Decided</button>
      </div>
      <p role="status" aria-live="polite">{message}</p>

      {!items ? (
        <p aria-busy="true">Loading...</p>
      ) : items.length === 0 ? (
        <p>Nothing here.</p>
      ) : (
        <ul className="queue">
          {items.map((i) => (
            <li key={i.id} className="card queue-item">
              <p className="muted">
                <strong>{i.label}</strong> from {i.submittedBy}, {prettyDateTime(i.submittedAt)}
              </p>
              <h3>
                {i.entityType === 'business' && i.entityName ? <Link to={`/business/${i.entityId}`}>{i.entityName}</Link> : i.postId ? <Link to={`/board/${i.postId}`}>{i.type === 'board_post' ? 'Read the post' : 'See the thread'}</Link> : `${i.entityType} ${i.entityId}`}
              </h3>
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
                  <div className="row">
                    <label>
                      <span className="sr-only">Note for this decision</span>
                      <input type="text" placeholder="Note (optional)" maxLength={500} value={notes[i.id] ?? ''} onChange={(e) => setNotes({ ...notes, [i.id]: e.target.value })} />
                    </label>
                    <button type="button" disabled={busy} onClick={() => void decide(i.id, 'approve')}>Approve</button>
                    <button type="button" className="ghost" disabled={busy} onClick={() => void decide(i.id, 'reject')}>Reject</button>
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
        <p aria-busy="true">Loading...</p>
      ) : (
        <ul className="queue">
          {entries.map((e) => (
            <li key={e.id} className="card queue-item">
              <p className="muted">
                {prettyDateTime(e.createdAt)}, version {e.version}, {SOURCES[e.source] ?? e.source}
              </p>
              <h3>
                <Link to={`/business/${e.entityId}`}>{e.entityId}</Link>: {e.fieldsChanged.filter((f) => f !== 'sources' && f !== 'last_updated').join(', ') || 'details'}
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
