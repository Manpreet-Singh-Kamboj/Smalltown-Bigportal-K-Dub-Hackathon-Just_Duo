/** Page numbers under a list: Previous, 1 2 3 ... 9, Next. The page is kept in the address (?page=2) so Back and sharing work. */
export function pageFrom(params: URLSearchParams): number {
  const n = Number(params.get('page'));
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

function numbersFor(page: number, pages: number): (number | '...')[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => wanted.add(n));
  if (page >= pages - 2) [pages - 1, pages - 2, pages - 3].forEach((n) => wanted.add(n));
  const list = [...wanted].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: (number | '...')[] = [];
  list.forEach((n, i) => {
    if (i && n - list[i - 1] > 1) out.push('...');
    out.push(n);
  });
  return out;
}

export function Pagination({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (n: number) => void }) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  const go = (n: number) => {
    onPage(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return (
    <nav className="pagination" aria-label="Pages">
      <p className="muted">Showing {first} to {last} of {total}</p>
      <ul>
        <li><button type="button" className="ghost" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button></li>
        {numbersFor(page, pages).map((n, i) =>
          n === '...' ? (
            <li key={`gap${i}`} aria-hidden="true" className="gap">…</li>
          ) : (
            <li key={n}>
              <button type="button" className={n === page ? '' : 'ghost'} aria-current={n === page ? 'page' : undefined} aria-label={`Page ${n}`} onClick={() => go(n)}>{n}</button>
            </li>
          ),
        )}
        <li><button type="button" className="ghost" disabled={page >= pages} onClick={() => go(page + 1)}>Next</button></li>
      </ul>
    </nav>
  );
}
