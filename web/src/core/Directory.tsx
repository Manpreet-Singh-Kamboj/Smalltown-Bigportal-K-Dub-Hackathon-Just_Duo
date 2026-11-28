import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MakersView } from './Community';
import { api, track } from '@web-platform';
import { BusinessCard } from './components';
import { LoadMore } from './LoadMore';
import type { BusinessSummary, Category } from './types';

const PAGE = 24;

/** Switch between the shops list and the makers and artists list. */
function ViewTabs({ view }: { view: string }) {
  const [, setParams] = useSearchParams();
  const pick = (v: string) => setParams(v === 'makers' ? { view: 'makers' } : {});
  return (
    <div className="wk-tabs" role="group" aria-label="What to browse">
      <button type="button" className={view === 'makers' ? 'ghost' : ''} aria-pressed={view !== 'makers'} onClick={() => pick('shops')}>Shops and services</button>
      <button type="button" className={view === 'makers' ? '' : 'ghost'} aria-pressed={view === 'makers'} onClick={() => pick('makers')}>Makers and artists</button>
    </div>
  );
}

export function Directory() {
  const [params] = useSearchParams();
  const view = params.get('view') === 'makers' ? 'makers' : 'shops';
  useEffect(() => { if (view === 'makers') document.title = 'Makers and artists | Fergie'; }, [view]);
  if (view === 'makers') {
    return (
      <main>
        <section className="page-head"><h1>Makers and artists</h1></section>
        <ViewTabs view={view} />
        <MakersView />
      </main>
    );
  }
  return <Shops tabs={<ViewTabs view={view} />} />;
}

function Shops({ tabs }: { tabs: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const openOnly = params.get('open') === '1';

  const [draft, setDraft] = useState(q);
  const [categories, setCategories] = useState<Category[]>([]);
  const [town, setTown] = useState<{ total: number; openNow: number } | null>(null);
  const [items, setItems] = useState<BusinessSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    document.title = 'Shops and services | Fergie';
    api<{ categories: Category[] }>('/api/categories').then((d) => setCategories(d.categories)).catch(() => {});
    api<{ total: number; openNow: number }>('/api/town/summary').then(setTown).catch(() => {});
  }, []);

  useEffect(() => setDraft(q), [q]);

  useEffect(() => {
    let live = true;
    setState('loading');
    const query = new URLSearchParams({ limit: String(PAGE) });
    if (q) query.set('q', q);
    if (category) query.set('category', category);
    if (openOnly) query.set('open', '1');
    api<{ total: number; businesses: BusinessSummary[] }>(`/api/businesses?${query}`)
      .then((d) => {
        if (!live) return;
        setItems(d.businesses);
        setTotal(d.total);
        setState('ready');
        if (q) track({ eventType: 'search', meta: { query: q, results: d.total, category: category || undefined } });
      })
      .catch((e) => {
        console.error('directory load failed', e);
        if (live) setState('error');
      });
    return () => {
      live = false;
    };
  }, [q, category, openOnly]);

  function update(next: Record<string, string | null>) {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) v ? p.set(k, v) : p.delete(k);
    setParams(p);
  }

  async function loadMore() {
    const query = new URLSearchParams({ limit: String(PAGE), offset: String(items.length) });
    if (q) query.set('q', q);
    if (category) query.set('category', category);
    if (openOnly) query.set('open', '1');
    const d = await api<{ businesses: BusinessSummary[] }>(`/api/businesses?${query}`);
    setItems((prev) => [...prev, ...d.businesses]);
  }

  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name;
  const filtering = q || category || openOnly;

  return (
    <main>
      <section className="page-head">
        <h1>Shops and services</h1>
        <p className="lead">
          {town ? `${town.openNow} of Fergie's ${town.total} places are open right now.` : 'Find what is open in Fergie.'}
        </p>
        <form
          role="search"
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: draft.trim() || null });
          }}
        >
          <label htmlFor="q">Search by name, or by what you need</label>
          <div className="search-row">
            <input id="q" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Bakery, plumber, vet, fiddle..." />
            <button>Search</button>
          </div>
        </form>
      </section>

      {tabs}

      <section aria-label="Filter">
        <div className="chips" role="group" aria-label="Browse by category">
          <button className="chip" aria-pressed={!category} onClick={() => update({ category: null })}>
            Everything
          </button>
          {categories.map((c) => (
            <button key={c.id} className="chip" aria-pressed={category === c.id} onClick={() => update({ category: c.id })}>
              {c.name} <span className="chip-count">{c.count}</span>
            </button>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" checked={openOnly} onChange={(e) => update({ open: e.target.checked ? '1' : null })} />
          Only show places open now
        </label>
      </section>

      <section aria-live="polite" aria-busy={state === 'loading'}>
        {state === 'error' && (
          <p role="alert" className="error">
            We couldn't load the directory. Check your connection and refresh the page.
          </p>
        )}
        {state === 'ready' && (
          <>
            <h2 className="result-count">
              {total === 0 ? 'Nothing matched' : `${total} ${total === 1 ? 'place' : 'places'}`}
              {filtering ? ' for your search' : ''}
            </h2>
            {total === 0 && (
              <p>
                Try fewer words, or <button className="link" onClick={() => setParams({})}>clear the filters</button>. If
                you can't find what you need, it may be something Fergie is missing.
              </p>
            )}
            <ul className="card-grid">
              {items.map((b) => (
                <BusinessCard key={b.id} b={b} categoryName={nameOf(b.category)} />
              ))}
            </ul>
            {items.length < total && <LoadMore onLoad={loadMore} label={`Show more (${total - items.length} left)`} />}
          </>
        )}
      </section>
    </main>
  );
}
