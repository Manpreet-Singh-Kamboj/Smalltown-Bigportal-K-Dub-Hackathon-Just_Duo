import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError, track, useSession, SignInLink, SkeletonPage, SkeletonPosts } from '@web-platform';
import { Pagination, pageFrom } from './Pagination';
import { prettyDate, prettyDateTime, prettyPlace } from './components';

export const KINDS: Record<string, string> = {
  lost_found: 'Lost and found',
  road_closure: 'Road closure',
  looking_for: 'Looking for',
  help_offered: 'Help offered',
  event: 'Event',
  local_news: 'Local news',
  general: 'General',
};
const NEIGHBOURHOODS = ['downtown', 'mill-flats', 'north-ward', 'bardsley-corners', 'orchard-hill', 'rural'];
const REACTIONS: Record<string, string> = { thanks: 'Thanks', helpful: 'Helpful', me_too: 'Me too' };
const REASONS: Record<string, string> = { spam: 'Spam', off_topic: 'Off topic', unkind: 'Unkind', personal_info: 'Personal information', wrong_info: 'Wrong information' };

interface PostSummary {
  id: string;
  kind: string;
  title: string;
  body: string;
  neighbourhood: string | null;
  created: string;
  author: string;
  replies: number;
  reactions: Record<string, number>;
}

function Kind({ kind }: { kind: string }) {
  return <span className={`kind kind-${kind}`}>{KINDS[kind] ?? kind}</span>;
}

/** Anyone can read the board. Writing a post needs an account, so visitors are asked to sign in first. */
export function MembersOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useSession();
  if (loading) return <SkeletonPage />;
  if (!user) {
    return (
      <main>
        <h1>Write a post</h1>
        <p className="lead">Only signed-in residents can post to the community board. Everyone can read it. <Link to="/board">Back to the board</Link>.</p>
        <p><SignInLink className="button">Sign in</SignInLink></p>
      </main>
    );
  }
  return <>{children}</>;
}

const BOARD_PAGE = 20;

/** The community board: approved posts, newest first. */
export function Board() {
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const kind = params.get('kind') ?? '';
  const hood = params.get('neighbourhood') ?? '';
  const page = pageFrom(params);
  const [q, setQ] = useState(params.get('q') ?? '');
  const [posts, setPosts] = useState<PostSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [mine, setMine] = useState<{ id: string; title: string; status: string; rejectionReason: string | null }[]>([]);
  const [unchecked, setUnchecked] = useState<{ id: string; kind: string; title: string; body: string; neighbourhood: string | null; created: string; author: string }[]>([]);

  const load = useCallback(
    () => {
      const qs = new URLSearchParams({ limit: String(BOARD_PAGE), offset: String((page - 1) * BOARD_PAGE) });
      if (kind) qs.set('kind', kind);
      if (hood) qs.set('neighbourhood', hood);
      if (params.get('q')) qs.set('q', params.get('q')!);
      return api<{ total: number; posts: PostSummary[] }>(`/api/board?${qs}`).then((d) => {
        setTotal(d.total);
        setPosts(d.posts);
      });
    },
    [kind, hood, page, params],
  );

  useEffect(() => {
    document.title = 'Community board | Fergie';
    setPosts(null);
    load();
  }, [load]);

  useEffect(() => {
    if (user) api<{ posts: typeof mine }>('/api/board/mine').then((d) => setMine(d.posts.filter((p) => p.status !== 'approved'))).catch(() => setMine([]));
    else setMine([]);
    if (user) api<{ posts: typeof unchecked }>('/api/board/unchecked').then((d) => setUnchecked(d.posts)).catch(() => setUnchecked([]));
    else setUnchecked([]);
  }, [user]);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <main>
      <h1>Community board</h1>
      <p className="lead">Lost dogs, road closures, things you need and things you can offer. Posts are checked by an admin before they appear.</p>
      <p>
        {!user ? <><SignInLink>Sign in</SignInLink> to write a post or reply.</> : user.residentType === 'visitor' ? <>Your profile says you are visiting, so you can read the board but not post. <Link to="/profile">Change my profile</Link></> : <Link className="button" to="/board/new">Write a post</Link>}
      </p>

      {mine.length > 0 && (
        <section aria-labelledby="mine-h" className="help-box">
          <h2 id="mine-h">Your posts that are not on the board yet</h2>
          <ul>
            {mine.map((p) => (
              <li key={p.id}>
                <Link to={`/board/${p.id}`}>{p.title}</Link>: {p.status === 'pending' ? 'waiting for an admin to check it.' : `not approved${p.rejectionReason ? `. Reason: ${p.rejectionReason}` : '.'}`}
              </li>
            ))}
          </ul>
        </section>
      )}

      {unchecked.length > 0 && (
        <section aria-labelledby="unchecked-h" className="help-box">
          <h2 id="unchecked-h">New posts not checked yet</h2>
          <p className="muted">Only signed-in residents see these. An admin has not checked them, so take them with care. You cannot reply or react until they are approved.</p>
          <ul>
            {unchecked.map((p) => (
              <li key={p.id}><Kind kind={p.kind} /> <Link to={`/board/${p.id}`}>{p.title}</Link> <span className="muted">by {p.author}, {prettyDate(p.created)}{p.neighbourhood ? `, ${prettyPlace(p.neighbourhood)}` : ''}</span></li>
            ))}
          </ul>
        </section>
      )}

      <form className="filters" onSubmit={(e) => { e.preventDefault(); set('q', q.trim()); }} role="search">
        <label>Search the board<input type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} /></label>
        <label>
          Kind
          <select value={kind} onChange={(e) => set('kind', e.target.value)}>
            <option value="">Everything</option>
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>
          Neighbourhood
          <select value={hood} onChange={(e) => set('neighbourhood', e.target.value)}>
            <option value="">All of Fergie</option>
            {NEIGHBOURHOODS.map((n) => <option key={n} value={n}>{prettyPlace(n)}</option>)}
          </select>
        </label>
        <button type="submit" className="small">Search</button>
      </form>

      {!posts ? (
        <SkeletonPosts />
      ) : posts.length === 0 ? (
        <p>No posts match. Try a different filter.</p>
      ) : (
        <>
          <p className="muted">{total} post{total === 1 ? '' : 's'}</p>
          <ul className="board-list">
            {posts.map((p) => (
              <li key={p.id} className="card board-card">
                <p className="board-meta"><Kind kind={p.kind} /> {p.neighbourhood && <span>{prettyPlace(p.neighbourhood)}</span>}</p>
                <h2><Link to={`/board/${p.id}`} className="stretched">{p.title}</Link></h2>
                <p className="clamp">{p.body}</p>
                <p className="muted">
                  {p.author}, {prettyDate(p.created)}. {p.replies} repl{p.replies === 1 ? 'y' : 'ies'}
                  {Object.entries(p.reactions).map(([k, n]) => `, ${n} ${REACTIONS[k]?.toLowerCase() ?? k}`).join('')}
                </p>
              </li>
            ))}
          </ul>
          <Pagination page={page} total={total} pageSize={BOARD_PAGE} onPage={(n) => set('page', n > 1 ? String(n) : '')} />
        </>
      )}
    </main>
  );
}

/** Write a new post. It goes to an admin before it appears. */
export function BoardNew() {
  const { user } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | { id: string; status: string }>(null);
  const [mineBiz, setMineBiz] = useState<{ id: string; name: string }[]>([]);
  // Opening the form from "Share local news" on the home page picks Local news for you.
  const [kind, setKind] = useState(() => {
    const k = new URLSearchParams(window.location.search).get('kind') ?? '';
    return KINDS[k] ? k : 'general';
  });

  useEffect(() => {
    document.title = 'Write a post | Fergie';
    if (user) api<{ businesses: { id: string; name: string }[] }>('/api/me/businesses').then((d) => setMineBiz(d.businesses)).catch(() => setMineBiz([]));
  }, [user]);

  if (!user)
    return (
      <main>
        <h1>Write a post</h1>
        <p><SignInLink>Sign in</SignInLink> to post on the community board.</p>
      </main>
    );


  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const r = await api<{ id: string; status: string }>('/api/board', {
        method: 'POST',
        body: {
          kind: f.get('kind'),
          title: f.get('title'),
          body: f.get('body'),
          neighbourhood: f.get('neighbourhood') || null,
          postAsBusiness: f.get('postAsBusiness') || null,
          storyUrl: f.get('storyUrl') || null,
        },
      });
      setDone(r);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <main>
        <h1>Thank you</h1>
        {done.status === 'approved' ? (
          <p>Your post is on the board now. Posts by admins don't wait for review.</p>
        ) : (
          <p>Your post is waiting for an admin to check it. Most posts are looked at within a day. You can see where it stands at the top of the board.</p>
        )}
        <p>
          {done.status === 'approved' && <><button type="button" onClick={() => navigate(`/board/${done.id}`)}>See your post</button>{' '}</>}
          <button type="button" className={done.status === 'approved' ? 'ghost' : ''} onClick={() => navigate('/board')}>Back to the board</button>
        </p>
      </main>
    );

  return (
    <main>
      <h1>Write a post</h1>
      <form onSubmit={submit} className="stack">
        <label>
          What kind of post is it?
          <select name="kind" required value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Title<input name="title" type="text" required minLength={3} maxLength={120} /></label>
        <label>Your post<textarea name="body" required minLength={3} maxLength={2000} rows={6} /></label>
        {kind === 'local_news' && (
          <label>
            Link to the full story (optional)
            <input name="storyUrl" type="url" inputMode="url" maxLength={500} placeholder="https://..." />
            <span className="muted">If the story is on a newspaper's or group's website, paste its address here.</span>
          </label>
        )}
        <label>
          Where in Fergie? (optional)
          <select name="neighbourhood" defaultValue="">
            <option value="">Not sure or all of Fergie</option>
            {NEIGHBOURHOODS.map((n) => <option key={n} value={n}>{prettyPlace(n)}</option>)}
          </select>
        </label>
        {mineBiz.length > 0 && (
          <label>
            Post as
            <select name="postAsBusiness" defaultValue="">
              <option value="">Myself</option>
              {mineBiz.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
        <p className="muted">Please do not post phone numbers, addresses or other private details about people.</p>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>{user.role === 'admin' ? 'Post now' : 'Send for review'}</button>
      </form>
    </main>
  );
}

interface Reply {
  id: string;
  parentReplyId: string | null;
  depth: number;
  created: string;
  author: string;
  text: string;
  status: string;
  mine: boolean;
  reactions: { counts: Record<string, number>; mine: string[] };
}
interface PostDetail {
  post: {
    id: string; kind: string; title: string; body: string; neighbourhood: string | null; created: string; status: string; storyUrl: string | null;
    rejectionReason: string | null; author: string; mine: boolean; reactions: { counts: Record<string, number>; mine: string[] };
  };
  replies: Reply[];
}

function Reactions({ targetKind, targetId, kind, data, mine, onChanged }: { targetKind: 'post' | 'reply'; targetId: string; kind: string; data: { counts: Record<string, number>; mine: string[] }; mine: boolean; onChanged: () => void }) {
  const { user } = useSession();
  const [error, setError] = useState('');
  const options = targetKind === 'post' && kind === 'looking_for' ? ['thanks', 'helpful', 'me_too'] : ['thanks', 'helpful'];
  async function toggle(k: string) {
    setError('');
    try {
      await api('/api/board/react', { method: 'POST', body: { targetKind, targetId, kind: k } });
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'That did not work.');
    }
  }
  return (
    <div className="reactions">
      {options.map((k) => (
        <button
          key={k}
          type="button"
          className={`quiet small${data.mine.includes(k) ? ' on' : ''}`}
          aria-pressed={data.mine.includes(k)}
          disabled={!user || mine}
          title={!user ? 'Sign in to react' : mine ? 'You cannot react to your own words' : undefined}
          onClick={() => void toggle(k)}
        >
          {REACTIONS[k]} {data.counts[k] ? `(${data.counts[k]})` : ''}
        </button>
      ))}
      {error && <span role="alert" className="error"> {error}</span>}
    </div>
  );
}

function ReplyForm({ parent, onSubmit }: { parent: string | null; onSubmit: (e: FormEvent<HTMLFormElement>, parent: string | null) => Promise<void> }) {
  return (
    <form onSubmit={(e) => void onSubmit(e, parent)} className="stack">
      <label>
        {parent ? 'Your reply' : 'Add a reply'}
        <textarea name="text" required maxLength={1000} rows={3} />
      </label>
      <button type="submit" className="small">Post reply</button>
    </form>
  );
}

/** One post with its replies, reactions, sharing and reporting. */
export function BoardPost() {
  const { id } = useParams();
  const { user } = useSession();
  const [data, setData] = useState<PostDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    api<PostDetail>(`/api/board/${id}`)
      .then((d) => {
        setData(d);
        document.title = `${d.post.title} | Fergie community board`;
      })
      .catch(() => setMissing(true));
  }, [id]);
  useEffect(() => {
    setData(null);
    setMissing(false);
    load();
  }, [load]);

  if (missing)
    return (
      <main>
        <h1>We couldn't find that post</h1>
        <p>It may have been taken down, or it may still be waiting for review. <Link to="/board">Back to the board</Link>.</p>
      </main>
    );
  if (!data) return <SkeletonPage />;
  const { post, replies } = data;

  async function reply(e: FormEvent<HTMLFormElement>, parentReplyId: string | null) {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get('text') ?? '');
    setMessage('');
    try {
      await api(`/api/board/${post.id}/replies`, { method: 'POST', body: { text, parentReplyId } });
      form.reset();
      setReplyTo(null);
      load();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : 'That did not work.');
    }
  }

  async function report(replyId: string, reason: string) {
    setMessage('');
    try {
      await api(`/api/board/replies/${replyId}/report`, { method: 'POST', body: { reason } });
      setReporting(null);
      setMessage('Thank you. A moderator will take a look.');
      load();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : 'That did not work.');
    }
  }

  const url = window.location.href;
  const shared = (action: string) => track({ eventType: 'share', entityType: 'board_post', entityId: post.id, meta: { action } });
  async function share() {
    shared('share_sheet');
    if (navigator.share) await navigator.share({ title: post.title, url }).catch(() => undefined);
    else await copy();
  }
  async function copy() {
    shared('copy_link');
    await navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const top = replies.filter((r) => !r.parentReplyId);
  const kids = (parent: string) => replies.filter((r) => r.parentReplyId === parent);

  const renderReply = (r: Reply): JSX.Element => (
    <li key={r.id} className={`reply depth-${r.depth}`}>
      <p className="board-meta"><strong>{r.author}</strong>, {prettyDateTime(r.created)}</p>
      <p className={r.status === 'visible' ? '' : 'muted'}>{r.text}</p>
      {r.status === 'visible' && (
        <div className="reply-tools">
          <Reactions targetKind="reply" targetId={r.id} kind="reply" data={r.reactions} mine={r.mine} onChanged={load} />
          {user && r.depth === 1 && <button type="button" className="quiet small" onClick={() => setReplyTo(replyTo === r.id ? null : r.id)}>Reply</button>}
          {user && !r.mine && (
            reporting === r.id ? (
              <label>
                <span className="sr-only">Why are you reporting this?</span>
                <select defaultValue="" onChange={(e) => e.target.value && void report(r.id, e.target.value)}>
                  <option value="" disabled>Why?</option>
                  {Object.entries(REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
            ) : (
              <button type="button" className="quiet small" onClick={() => setReporting(r.id)}>Report</button>
            )
          )}
        </div>
      )}
      {replyTo === r.id && <ReplyForm parent={r.id} onSubmit={reply} />}
      {kids(r.id).length > 0 && <ul className="replies">{kids(r.id).map(renderReply)}</ul>}
    </li>
  );

  return (
    <main className="business-page">
      <p><Link to="/board">Back to the board</Link></p>
      {post.status !== 'approved' && (
        <p role="status" className="alert">
          {post.status === 'pending' ? (post.mine ? 'This post is waiting for an admin to check it. Only signed-in residents and admins can see it until it is approved.' : 'An admin has not checked this post yet. Only signed-in residents can see it. Take it with care.') : `This post was not approved${post.rejectionReason ? `: ${post.rejectionReason}` : ''}. Only you and the admins can see it.`}
        </p>
      )}
      <article>
        <p className="board-meta"><Kind kind={post.kind} /> {post.neighbourhood && <span>{prettyPlace(post.neighbourhood)}</span>}</p>
        <h1>{post.title}</h1>
        <p className="muted">{post.author}, {prettyDateTime(post.created)}</p>
        <p className="lead" style={{ whiteSpace: 'pre-wrap' }}>{post.body}</p>
        {post.storyUrl && (
          <p><a className="button ghost" href={post.storyUrl} target="_blank" rel="noopener noreferrer nofollow ugc">Read full story &rarr;</a></p>
        )}
        {post.status === 'approved' && (
          <>
            <Reactions targetKind="post" targetId={post.id} kind={post.kind} data={post.reactions} mine={post.mine} onChanged={load} />
            <p className="row">
              <button type="button" className="quiet" onClick={() => void share()}>Share this post</button>
              <Link className="button ghost small" to={`/board/${post.id}/flyer`}>Print a flyer with a QR code</Link>
              <button type="button" className="quiet" onClick={() => void copy()}>{copied ? 'Link copied' : 'Copy link'}</button>
            </p>
          </>
        )}
      </article>

      {post.status === 'approved' && (
        <section aria-labelledby="replies-h">
          <h2 id="replies-h">{replies.length} repl{replies.length === 1 ? 'y' : 'ies'}</h2>
          <p role="status" aria-live="polite">{message}</p>
          {top.length > 0 ? <ul className="replies">{top.map(renderReply)}</ul> : <p>No replies yet.</p>}
          {!user ? <p><SignInLink>Sign in</SignInLink> to reply.</p> : user.residentType === 'visitor' ? <p>Your profile says you are visiting, so you cannot reply. <Link to="/profile">Change my profile</Link></p> : <ReplyForm parent={null} onSubmit={reply} />}
        </section>
      )}
    </main>
  );
}
