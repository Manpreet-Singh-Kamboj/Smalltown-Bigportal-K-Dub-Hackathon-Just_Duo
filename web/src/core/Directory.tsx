import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MakersView } from './Community';
import { api, track, SkeletonCards } from '@web-platform';
import { BusinessCard } from './components';
import { Pagination, pageFrom } from './Pagination';
import type { BusinessSummary, Category } from './types';

const PAGE = 24;

/** Switch between the shops list and the makers and artists list. */
function ViewTabs({ view }: { view: string }) {
  const [, setParams] = useSearchParams();
  const pick = (v: string) => setParams(v === 'makers' ? { view: 'makers' } : {});
  return (
    <div className="wk-tabs view-tabs" role="group" aria-label="What to browse">
      <button type="button" className={view === 'makers' ? 'ghost' : ''} aria-pressed={view !== 'makers'} onClick={() => pick('shops')}>Shops and services</button>
      <button type="button" className={view === 'makers' ? '' : 'ghost'} aria-pressed={view === 'makers'} onClick={() => pick('makers')}>Makers and artists</button>
    </div>
  );
}

/** One page for both views, so the heading, search box and tabs stay put when you switch. */
export function Directory() {
  const [params] = useSearchParams();
  const view = params.get('view') === 'makers' ? 'makers' : 'shops';
  return <Shops view={view} tabs={<ViewTabs view={view} />} />;
}

function Shops({ tabs, view }: { tabs: ReactNode; view: string }) {
  const [params, setParams] = useSearchParams();
  const makers = view === 'makers';
  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const openOnly = params.get('open') === '1';
  const page = pageFrom(params);

  const [draft, setDraft] = useState(q);
  const [categories, setCategories] = useState<Category[]>([]);
  const [town, setTown] = useState<{ total: number; openNow: number } | null>(null);
  const [items, setItems] = useState<BusinessSummary[]>([]);
  const [total, setTotal] = useState(0);
  // How many results each category has for the current search and "open now" filter (null until loaded).
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    api<{ categories: Category[] }>('/api/categories').then((d) => setCategories(d.categories)).catch(() => {});
    api<{ total: number; openNow: number }>('/api/town/summary').then(setTown).catch(() => {});
  }, []);

  useEffect(() => { document.title = `${makers ? 'Makers and artists' : 'Shops and services'} | Fergie`; }, [makers]);
  useEffect(() => setDraft(q), [q]);

  // Search 200ms after the person stops typing. The Search button and Enter still work right away.
  useEffect(() => {
    const next = draft.trim();
    if (next === q) return;
    const t = setTimeout(() => {
      const p = new URLSearchParams(window.location.search);
      if (next) p.set('q', next); else p.delete('q');
      p.delete('page');
      setParams(p, { replace: true });
    }, 200);
    return () => clearTimeout(t);
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (makers) return;
    let live = true;
    setState('loading');
    const query = new URLSearchParams({ limit: String(PAGE), offset: String((page - 1) * PAGE) });
    if (q) query.set('q', q);
    if (category) query.set('category', category);
    if (openOnly) query.set('open', '1');
    api<{ total: number; businesses: BusinessSummary[]; categoryCounts: Record<string, number> }>(`/api/businesses?${query}`)
      .then((d) => {
        if (!live) return;
        setItems(d.businesses);
        setTotal(d.total);
        setCounts(d.categoryCounts);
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
  }, [q, category, openOnly, makers, page]);

  function update(next: Record<string, string | null>) {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) v ? p.set(k, v) : p.delete(k);
    if (!('page' in next)) p.delete('page'); // a new search or filter starts at page 1
    setParams(p);
  }

  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name;
  const filtering = q || category || openOnly;

  return (
    <main>
      <section className="page-head">
        <h1>{makers ? 'Makers and artists' : 'Shops and services'}</h1>
        <p className="lead">
          {makers ? 'Search the painters, potters, writers and musicians who work in Fergie.' : town ? `${town.openNow} of Fergie's ${town.total} places are open right now.` : 'Find what is open in Fergie.'}
        </p>
        <form
          role="search"
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: draft.trim() || null });
          }}
        >
          <label htmlFor="q">{makers ? 'Search by name, craft or medium' : 'Search by name, or by what you need'}</label>
          <div className="search-row">
            <input id="q" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={makers ? 'Painter, potter, fiddle, poet...' : 'Bakery, plumber, vet, fiddle...'} />
            <button>Search</button>
          </div>
        </form>
      </section>

      {tabs}

      {makers ? <MakersView q={q} /> : (<>
      <section aria-label="Filter">
        <div className="chips" role="group" aria-label="Browse by category">
          <button className="chip" aria-pressed={!category} onClick={() => update({ category: null })}>
            Everything
          </button>
          {categories.map((c) => (
            <button key={c.id} className="chip" aria-pressed={category === c.id} onClick={() => update({ category: c.id })}>
              {c.name} <span className="chip-count">{counts ? counts[c.id] ?? 0 : c.count}</span>
            </button>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" checked={openOnly} onChange={(e) => update({ open: e.target.checked ? '1' : null })} />
          Only show places open now
        </label>
      </section>

      <section aria-live="polite" aria-busy={state === 'loading'}>
        {state === 'loading' && <SkeletonCards count={6} />}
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
            <Pagination page={page} total={total} pageSize={PAGE} onPage={(n) => update({ page: n > 1 ? String(n) : null })} />
          </>
        )}
      </section>
      </>)}
    </main>
  );
}
