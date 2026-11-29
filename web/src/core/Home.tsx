import { Fragment, useEffect, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, Slot, useModules, useSession, SkeletonTiles } from '@web-platform';
import { prettyDate, prettyPlace } from './components';
import { Rail } from './Rail';

interface Place { id: string; name: string; kind: string; landmark: boolean; description: string; accessible?: string; capacity?: number | null; address?: { neighbourhood?: string } }
interface TownInfo {
  name: string; province: string; nickname: string; summary: string; population: number; founded: number;
  neighbourhoods: { id: string; name: string; streets: string[] }[];
  places: Place[];
  nearby_places: { name: string; kind: string; drive_minutes: number }[];
  annual_events: { name: string; month: number }[];
}
interface Photo { id: string; file: string; alt: string; caption: string; artist: string; license: string; license_url: string | null; source: { url: string } }
interface Notice { id: string; kind: string; issued: string; text: string; street?: string | null }
interface Story { id: string; headline: string; summary: string; url: string; outlet: string; published: string; section: string; fromBoard?: boolean }
interface BoardNews { id: string; title: string; body: string; created: string; author: string; storyUrl: string | null }

/**
 * A "Local news" post from the community board, shaped like a newspaper story for the news cards.
 * With a link to the full story, the card goes there ("Read full story"); without one, it opens the board post ("Read the post").
 */
const boardStory = (p: BoardNews): Story => ({
  id: `board-${p.id}`, headline: p.title, summary: p.body, url: p.storyUrl ?? `/board/${p.id}`, outlet: p.author, published: p.created, section: 'From the community board', fromBoard: !p.storyUrl,
});

// Used until the saved layout arrives. The server's list is the real one.
const DEFAULT_ORDER = ['hero', 'categories', 'about', 'modules', 'year', 'open', 'photos', 'news', 'paths', 'places', 'hoods'];

function HeroPrints({ photos }: { photos: Photo[] }) {
  const by = Object.fromEntries(photos.map((p) => [p.id, p]));
  const slots: [string, string][] = [['downtown', 'print-a'], ['bridge', 'print-b'], ['river', 'print-c']];
  if (!photos.length) return <div />;
  return (
    <div className="prints">
      {slots.filter(([id]) => by[id]).map(([id, cls], n) => (
        <figure key={id} className={`print ${cls}`}>
          <img src={`/${by[id].file.replace('.jpg', '-sm.jpg')}`} alt={by[id].alt} loading={n === 0 ? undefined : 'lazy'} decoding="async" />
          <figcaption>Stand-in photo: {by[id].artist.split(' from ')[0]}, {by[id].license}</figcaption>
        </figure>
      ))}
      <p className="print-note muted"><a href="#photos-h">Photo credits</a></p>
    </div>
  );
}

// Which stand-in photo sits behind each neighbourhood tile, and how it is cropped.
const HOOD_PHOTOS: Record<string, [string, string]> = {
  downtown: ['downtown', 'center 30%'],
  'mill-flats': ['river', 'center 60%'],
  'north-ward': ['stoneblock', 'center 55%'],
  'bardsley-corners': ['bridge', 'center 60%'],
  'orchard-hill': ['autumn', 'center 40%'],
  rural: ['river', 'left 30%'],
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

/** Local news as a row of tilted cards: the one in the middle is sharp, its neighbours are soft. */
function NewsStage({ stories }: { stories: Story[] }) {
  const [at, setAt] = useState(0);
  const n = stories.length;
  const go = (to: number) => setAt(((to % n) + n) % n); // wraps round, so it never ends
  const half = Math.floor(n / 2);
  // Swipe left or right on the cards (finger, pen or mouse drag) to move one story. Up and down still scroll the page.
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    start.current = { x: e.clientX, y: e.clientY };
    swiped.current = false;
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    swiped.current = true; // so the click that can follow a mouse drag doesn't also open a card or link
    go(dx < 0 ? at + 1 : at - 1);
  };
  return (
    <div
      className="stage"
      role="group"
      aria-roledescription="carousel"
      aria-label="Local news"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(at + 1);
        if (e.key === 'ArrowLeft') go(at - 1);
      }}
    >
      <div
        className="stage-track"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { start.current = null; }}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => { if (swiped.current) { e.preventDefault(); e.stopPropagation(); swiped.current = false; } }}
      >
        {stories.map((s, i) => {
          const off = ((i - at + n + half) % n) - half; // shortest way round the circle
          if (Math.abs(off) > 2) return null;
          const active = off === 0;
          return (
            <article
              key={s.id}
              className={`stage-card${active ? ' active' : ''}`}
              style={{ ['--off' as string]: off }}
              aria-hidden={active ? undefined : true}
              onClick={active ? undefined : () => go(i)}
            >
              <header>
                <span className="stage-avatar" aria-hidden="true">{initials(s.outlet)}</span>
                <span><strong>{s.outlet}</strong><small>{prettyDate(s.published)}</small></span>
              </header>
              <p className="stage-tag">{s.section}</p>
              <h3>{s.headline}</h3>
              <p className="stage-sum">{s.summary}</p>
              {s.fromBoard ? (
                <Link className="stage-read" to={s.url} tabIndex={active ? 0 : -1}>Read the post &rarr;</Link>
              ) : (
                <a className="stage-read" href={s.url} target="_blank" rel="noopener noreferrer nofollow ugc" tabIndex={active ? 0 : -1}>Read full story &rarr;</a>
              )}
            </article>
          );
        })}
      </div>
      <div className="stage-controls">
        <button type="button" className="ghost" onClick={() => go(at - 1)} aria-label="Previous story">&larr;</button>
        <span aria-live="polite">{at + 1} of {n}</span>
        <button type="button" className="ghost" onClick={() => go(at + 1)} aria-label="Next story">&rarr;</button>
      </div>
    </div>
  );
}

export function Home() {
  const navigate = useNavigate();
  const modules = useModules();
  const [data, setData] = useState<{ town: TownInfo; notices: Notice[]; stories: Story[]; photos: Photo[] } | null>(null);
  const [boardNews, setBoardNews] = useState<Story[]>([]);
  const [summary, setSummary] = useState<{ total: number; openNow: number; openByCategory: { id: string; name: string; open: number }[] } | null>(null);
  const [cats, setCats] = useState<{ id: string; name: string; count: number }[]>([]);
  const [loaded, setLoaded] = useState({ cats: false, open: false });
  const [tab, setTab] = useState<'notices' | 'news'>('notices');
  const [q, setQ] = useState('');
  const [layout, setLayout] = useState<{ sections: { id: string; visible: boolean }[] }>({ sections: DEFAULT_ORDER.map((id) => ({ id, visible: true })) });
  const { user } = useSession();

  useEffect(() => {
    document.title = 'Fergie, the Stone Town on the Bannock';
    api<typeof data>('/api/town').then(setData).catch(() => {});
    // Approved "Local news" posts from the community board join the newspaper headlines.
    api<{ posts: BoardNews[] }>('/api/board?kind=local_news&limit=6').then((d) => setBoardNews(d.posts.map(boardStory))).catch(() => {});
    api<typeof summary>('/api/town/summary').then(setSummary).catch(() => {}).finally(() => setLoaded((l) => ({ ...l, open: true })));
    api<{ layout: typeof layout }>('/api/home-layout').then((d) => setLayout(d.layout)).catch(() => {});
    api<{ categories: { id: string; name: string; count: number }[] }>('/api/categories').then((d) => setCats(d.categories)).catch(() => {}).finally(() => setLoaded((l) => ({ ...l, cats: true })));
  }, []);

  function search(e: FormEvent) {
    e.preventDefault();
    navigate(q.trim() ? `/directory?q=${encodeURIComponent(q.trim())}` : '/directory');
  }

  const town = data?.town;
  // Newest first, whether from a newspaper or a neighbour. At most 8 cards.
  const stories = [...boardNews, ...(data?.stories ?? [])].sort((a, b) => b.published.localeCompare(a.published)).slice(0, 8);
  const photoById = Object.fromEntries((data?.photos ?? []).map((p) => [p.id, p]));
  const thisMonth = new Date().getMonth() + 1;

  const blocks: Record<string, ReactNode> = {
    hero: (
        <section className="hero">
          <div className="hero-inner">
            <div>
            <p className="hero-kicker">{town ? `${town.name}, ${town.province}` : 'Fergie, Ontario'}</p>
            <h1>{town?.nickname ?? 'The Stone Town on the Bannock'}</h1>
            <p className="hero-sub">Your town's own front door: find what's open, see what's on, and talk to your neighbours.</p>
            <form className="hero-search" role="search" onSubmit={search}>
              <label htmlFor="hero-q" className="sr-only">Search Fergie</label>
              <input id="hero-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a shop, a service, a name..." />
              <button>Search</button>
            </form>
            <nav className="hero-links" aria-label="Quick links">
              <Link className="button" to="/directory">Shops and services</Link>
              <Link className="button" to="/board">Community board</Link>
              {modules.flatMap((m) => m.nav).map((n) => <Link key={n.to} className="button" to={n.to}>{n.label}</Link>)}
            </nav>
            <ul className="hero-stats">
              {summary && <li><strong>{summary.openNow}</strong> places open right now</li>}
              {summary && <li><strong>{summary.total}</strong> local businesses</li>}
              {town && <li><strong>{town.population.toLocaleString('en-CA')}</strong> neighbours</li>}
              {town && <li>Since <strong>{town.founded}</strong></li>}
            </ul>
            </div>
            <HeroPrints photos={data?.photos ?? []} />
          </div>
        </section>
    ),
    categories: (
      <>
      {!loaded.cats && (
        <section className="cat-strip" aria-label="Categories">
          <SkeletonTiles />
        </section>
      )}
      {cats.length > 0 && (
        <section className="cat-strip" aria-labelledby="cats-h">
          <h2 id="cats-h" className="plain-h">Find what you need</h2>
          <Rail label="Categories" className="cats">
            {cats.map((c, i) => (
              <li key={c.id}><Link className={`cat-tile tone-${i % 4}`} to={`/directory?category=${c.id}`}><strong>{c.name}</strong><span>{c.count} places</span></Link></li>
            ))}
          </Rail>
        </section>
      )}
      </>
    ),
    about: (
      <>
      {town && (
        <section className="about" aria-labelledby="about-h">
          <div>
            <h2 id="about-h">About {town.name}</h2>
            <p className="lead">{town.summary}</p>
            <p>
              {town.name} sits on the Bannock River, about{' '}
              {town.nearby_places.map((n) => `${n.drive_minutes} minutes from ${n.name}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.
              This site is run for the town, not for a platform: every shop, event and neighbour here is local.
            </p>
          </div>
          <dl className="glance" aria-label="Fergie at a glance">
            <div><dt>Nickname</dt><dd>{town.nickname}</dd></div>
            <div><dt>Founded</dt><dd>{town.founded}</dd></div>
            <div><dt>People</dt><dd>about {town.population.toLocaleString('en-CA')}</dd></div>
            <div><dt>Neighbourhoods</dt><dd>{town.neighbourhoods.length}</dd></div>
            <div><dt>Nearby</dt><dd>{town.nearby_places.map((n) => n.name).join(', ')}</dd></div>
          </dl>
        </section>
      )}
      </>
    ),
    modules: (
      <>
      <Slot name="home-sections" />
      </>
    ),
    year: (
      <>
      {town && (
        <section aria-labelledby="year-h">
          <h2 id="year-h">Fergie's year</h2>
          <Rail label="Fergie's year, month by month" className="timeline">
            {[...town.annual_events].sort((a, b) => b.month - a.month).map((e) => (
              <li key={e.name} className={e.month === thisMonth ? 'now' : ''}>
                <span className="month">{MONTHS[e.month - 1]}</span>
                <span className="dot" aria-hidden="true" />
                <span className="what">{e.name}</span>
              </li>
            ))}
          </Rail>
        </section>
      )}
      </>
    ),
    open: (
      <>
      {!loaded.open && (
        <section aria-label="Open right now">
          <SkeletonTiles />
        </section>
      )}
      {summary && (
        <section aria-labelledby="open-h">
          <div className="section-head">
            <h2 id="open-h">Open right now</h2>
            <Link to="/directory?open=1">See everything that's open</Link>
          </div>
          {/* Categories, not businesses: every business is treated the same, so none is picked out here. */}
          {summary.openNow === 0 ? (
            <p>Nothing is open right now. <Link to="/directory">Browse every shop and service</Link> to see their hours.</p>
          ) : (
            <ul className="open-cats">
              {summary.openByCategory.filter((c) => c.open > 0).map((c, i) => (
                <li key={c.id}>
                  <Link className={`cat-tile tone-${i % 4}`} to={`/directory?category=${c.id}&open=1`}>
                    <strong>{c.name}</strong>
                    <span>{c.open} open now</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      </>
    ),
    photos: (
      <>
      {data && data.photos.length > 0 && (
        <section aria-labelledby="photos-h">
          <h2 id="photos-h">Fergie in pictures</h2>
          <p className="muted">Fergie is a fictional town, so these are real, openly licensed photos of the Ontario towns and rivers it is modelled on, used as stand-ins.</p>
          <div className="mosaic">
            {data.photos.map((p) => (
              <figure key={p.id} className={`tile tile-${p.id}`}>
                <img src={`/${p.file}`} alt={p.alt} loading="lazy" />
                <figcaption>
                  <span>{p.caption}</span>
                  <small>
                    Photo: {p.artist.split(' from ')[0]}, {p.license_url ? <a href={p.license_url} target="_blank" rel="noreferrer">{p.license}</a> : p.license},{' '}
                    <a href={p.source.url} target="_blank" rel="noreferrer">Wikimedia Commons</a>
                  </small>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      </>
    ),
    news: (
      <>
      {data && (data.notices.length > 0 || stories.length > 0) && (
        <section aria-labelledby="news-h">
          <div className="section-head">
            <h2 id="news-h">What's happening</h2>
            <Link to="/board">More from neighbours on the community board</Link>
          </div>
          <div className="tabs" role="tablist" aria-label="Town notices and local news">
            <button role="tab" id="tab-notices" aria-selected={tab === 'notices'} aria-controls="panel-notices" className={`chip${tab === 'notices' ? ' on' : ''}`} onClick={() => setTab('notices')}>From the town office</button>
            <button role="tab" id="tab-news" aria-selected={tab === 'news'} aria-controls="panel-news" className={`chip${tab === 'news' ? ' on' : ''}`} onClick={() => setTab('news')}>Local news</button>
          </div>
          {tab === 'notices' ? (
            <ul className="feed" role="tabpanel" id="panel-notices" aria-labelledby="tab-notices">
              {data.notices.map((n) => (
                <li key={n.id}>
                  <span className="tag">{n.kind.replace(/_/g, ' ')}</span>
                  <p>{n.text}</p>
                  <p className="muted">{prettyDate(n.issued)}{n.street ? `, ${n.street}` : ''}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div role="tabpanel" id="panel-news" aria-labelledby="tab-news">
              <p className="muted">Headlines from Fergie's own newspapers, and news neighbours share on the community board. <Link to="/board/new?kind=local_news">Share local news</Link></p>
              <NewsStage stories={stories} />
            </div>
          )}
        </section>
      )}
      </>
    ),
    paths: (
      <>
      <section className="paths" aria-label="Ways to use this site">
        <div>
          <h3>Visiting?</h3>
          <p>See what is open, what is on this weekend and where to park.</p>
          <Link to="/directory?open=1">What's open now</Link>
        </div>
        <div>
          <h3>Live here?</h3>
          <p>Post to the community board, flag a mistake or offer a hand to a neighbour.</p>
          <Link to="/board">Open the board</Link>
        </div>
        <div>
          <h3>Run a business?</h3>
          <p>Claim your page for free, keep your hours right and post a deal.</p>
          <Link to="/directory">Find your business</Link>
        </div>
      </section>
      </>
    ),
    places: (
      <>
      {town && (
        <section aria-labelledby="places-h">
          <h2 id="places-h">Landmarks and public places</h2>
          <p className="muted">Every public place on the town's list, landmarks first.</p>
          <Rail label="Landmarks and public places" className="places">
            {[...town.places].sort((x, y) => Number(y.landmark) - Number(x.landmark)).map((p) => (
              <li key={p.id} className={`place kind-${p.kind}`}>
                <span className="tag">{p.landmark && p.kind !== 'landmark' ? `landmark, ${p.kind}` : p.kind}</span>
                <h3>{p.name}</h3>
                <p>{p.description}</p>
                <p className="facts-line">
                  {p.address?.neighbourhood && <span>{prettyPlace(p.address.neighbourhood)}</span>}
                  {p.accessible === 'yes' && <span>Step-free access</span>}
                  {p.accessible === 'limited' && <span>Limited access</span>}
                  {p.capacity ? <span>Holds about {p.capacity.toLocaleString('en-CA')}</span> : null}
                </p>
              </li>
            ))}
          </Rail>
        </section>
      )}
      </>
    ),
    hoods: (
      <>
      {town && (
        <section aria-labelledby="hoods-h">
          <h2 id="hoods-h">Neighbourhoods</h2>
          <p className="muted">Pick one to see what is there. Backgrounds are the stand-in photos credited above.</p>
          <ul className="hood-grid">
            {town.neighbourhoods.map((n, i) => {
              const photo = photoById[HOOD_PHOTOS[n.id]?.[0] ?? ''];
              return (
              <li key={n.id}>
                <Link className={`hood hood-${i % 6}`} to={`/directory?q=${encodeURIComponent(n.name)}`}>
                  {photo && <img src={`/${photo.file}`} alt="" loading="lazy" style={{ objectPosition: HOOD_PHOTOS[n.id][1] }} />}
                  <strong>{n.name}</strong>
                  <span>{n.streets.slice(0, 3).join(', ')}{n.streets.length > 3 ? '...' : ''}</span>
                </Link>
              </li>
              );
            })}
          </ul>
        </section>
      )}
      </>
    ),
  };

  // Anything the admin hides is left out. Consecutive page sections share one wrapper, the banner stands alone.
  const shown = layout.sections.filter((s) => s.visible && blocks[s.id]);
  const rendered: ReactNode[] = [];
  let group: ReactNode[] = [];
  let groups = 0;
  const flush = () => {
    if (group.length === 0) return;
    rendered.push(groups === 0 ? <main key={`g${groups}`} className="wide">{group}</main> : <div key={`g${groups}`} className="wide wide-group">{group}</div>);
    groups += 1;
    group = [];
  };
  for (const s of shown) {
    if (s.id === 'hero') { flush(); rendered.push(<Fragment key="hero">{blocks.hero}</Fragment>); } else group.push(<Fragment key={s.id}>{blocks[s.id]}</Fragment>);
  }
  flush();

  return (
    <>
      {user?.role === 'admin' && (
        <p className="admin-bar">
          You are signed in as an admin. <Link to="/admin?tab=layout">Change the order of the home page sections</Link>
        </p>
      )}
      {rendered}
    </>
  );
}
